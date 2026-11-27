/**
 * Acesso à pasta pública da Receita e leitura em fluxo dos arquivos zip.
 * Conferido em 27/11/2026: compartilhamento público (Nextcloud) com uma pasta
 * por mês (aaaa-mm), cada zip com um único arquivo.
 */
import { createReadStream, createWriteStream, existsSync, statSync } from "node:fs";
import { open, rename } from "node:fs/promises";
import { Readable } from "node:stream";
import { pipeline } from "node:stream/promises";
import { createInflateRaw } from "node:zlib";
import { splitLine } from "../../src/lib/cnpj/parse";

const SHARE = process.env.CNPJ_SHARE_URL ?? "https://arquivos.receitafederal.gov.br/public.php/dav/files/YggdBLfdninEJX9";

const HELP =
  "Confira o endereço atual em https://dados.gov.br (conjunto CNPJ) e defina CNPJ_SHARE_URL no .env.local.";

export interface RemoteFile {
  name: string;
  size: number;
}

async function list(path: string): Promise<{ href: string; size: number }[]> {
  const response = await fetch(`${SHARE}/${path}`, {
    method: "PROPFIND",
    headers: { depth: "1" },
    signal: AbortSignal.timeout(60_000),
  });
  if (!response.ok) throw new Error(`A Receita respondeu ${response.status}. ${HELP}`);
  const xml = await response.text();
  return xml
    .split("<d:response>")
    .slice(1)
    .map((block) => ({
      href: decodeURIComponent(block.match(/<d:href>([^<]+)</)?.[1] ?? ""),
      size: Number(block.match(/<d:getcontentlength>(\d+)</)?.[1] ?? 0),
    }));
}

export async function latestMonth(): Promise<string> {
  const months = (await list(""))
    .map((e) => e.href.match(/\/(\d{4}-\d{2})\/$/)?.[1])
    .filter((m): m is string => Boolean(m))
    .sort();
  const last = months.at(-1);
  if (!last) throw new Error(`Nenhuma pasta mensal encontrada. ${HELP}`);
  return last;
}

export async function monthFiles(month: string): Promise<RemoteFile[]> {
  return (await list(`${month}/`))
    .filter((e) => e.href.endsWith(".zip"))
    .map((e) => ({ name: e.href.split("/").pop()!, size: e.size }));
}

export const fileUrl = (month: string, name: string) => `${SHARE}/${month}/${name}`;

/** Baixa continuando de onde parou. */
export async function download(month: string, file: RemoteFile, target: string) {
  if (existsSync(target) && statSync(target).size === file.size) return;
  const partial = `${target}.parcial`;
  for (let attempt = 1; ; attempt++) {
    const have = existsSync(partial) ? statSync(partial).size : 0;
    if (have === file.size) break;
    try {
      const response = await fetch(fileUrl(month, file.name), {
        headers: have ? { range: `bytes=${have}-` } : {},
      });
      if (!response.ok || !response.body) throw new Error(`resposta ${response.status}`);
      const append = response.status === 206;
      let received = append ? have : 0;
      let shown = Date.now();
      const body = Readable.fromWeb(response.body as Parameters<typeof Readable.fromWeb>[0]);
      body.on("data", (chunk: Buffer) => {
        received += chunk.length;
        if (Date.now() - shown > 10_000) {
          shown = Date.now();
          console.log(`  ${file.name}: ${Math.round((received / file.size) * 100)}%`);
        }
      });
      await pipeline(body, createWriteStream(partial, { flags: append ? "a" : "w" }));
    } catch (error) {
      if (attempt >= 8) throw new Error(`Não deu para baixar ${file.name}: ${(error as Error).message}`);
      console.log(`  ${file.name}: conexão caiu, tentando de novo (${attempt})…`);
      await new Promise((resolve) => setTimeout(resolve, attempt * 5000));
    }
  }
  await rename(partial, target);
}

/** Lê um arquivo direto da internet, retomando se a conexão cair. */
export async function* remoteStream(url: string, size: number): AsyncGenerator<Buffer> {
  let received = 0;
  for (let attempt = 1; received < size; ) {
    try {
      const response = await fetch(url, {
        headers: received ? { range: `bytes=${received}-` } : {},
      });
      if (response.status !== (received ? 206 : 200) || !response.body) {
        throw new Error(`resposta ${response.status}`);
      }
      const body = Readable.fromWeb(response.body as Parameters<typeof Readable.fromWeb>[0]);
      for await (const chunk of body as AsyncIterable<Buffer>) {
        received += chunk.length;
        attempt = 1;
        yield chunk;
      }
    } catch (error) {
      if (++attempt > 8) throw error;
      await new Promise((resolve) => setTimeout(resolve, attempt * 5000));
    }
  }
}

/** Onde começam os dados comprimidos, a partir do cabeçalho local do zip. */
export function zipDataOffset(header: Buffer): number {
  if (header.length < 30 || header.readUInt32LE(0) !== 0x04034b50) {
    throw new Error("O arquivo não é um zip válido.");
  }
  if (header.readUInt16LE(8) !== 8) throw new Error("Compressão do zip não suportada.");
  return 30 + header.readUInt16LE(26) + header.readUInt16LE(28);
}

/** Registros do arquivo dentro do zip, sem descompactar no disco. */
export async function* records(
  source: AsyncIterable<Buffer>,
  fields: number,
): AsyncGenerator<string[]> {
  const inflate = createInflateRaw();
  const feed = (async function* () {
    let head: Buffer = Buffer.alloc(0);
    let started = false;
    for await (const chunk of source) {
      if (started) {
        yield chunk;
        continue;
      }
      head = Buffer.concat([head, chunk]);
      if (head.length < 30) continue;
      const offset = zipDataOffset(head);
      if (head.length < offset) continue;
      started = true;
      yield head.subarray(offset);
    }
  })();
  // O fim do fluxo comprimido encerra a leitura; o rodapé do zip é ignorado.
  const input = Readable.from(feed);
  input.on("error", (error) => inflate.destroy(error));
  input.pipe(inflate);

  let rest = "";
  let pending = "";
  for await (const chunk of inflate) {
    const lines = (rest + (chunk as Buffer).toString("latin1")).split("\n");
    rest = lines.pop()!;
    for (const line of lines) {
      // Um campo pode conter quebra de linha: junta até completar o registro.
      const joined = pending ? `${pending} ${line}` : line;
      const parsed = splitLine(joined, fields);
      if (parsed) {
        pending = "";
        yield parsed;
      } else {
        // Linha irrecuperável não pode engolir o resto do arquivo.
        pending = joined.length > 5000 ? "" : joined;
        const alone = pending ? splitLine(line, fields) : null;
        if (alone) {
          pending = "";
          yield alone;
        }
      }
    }
  }
  const last = splitLine(pending ? `${pending} ${rest}` : rest, fields);
  if (last) yield last;
}

export async function* fileRecords(path: string, fields: number) {
  const handle = await open(path);
  await handle.close();
  yield* records(createReadStream(path, { highWaterMark: 1 << 20 }), fields);
}
