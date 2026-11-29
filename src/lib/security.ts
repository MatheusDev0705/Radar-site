/** Regras de segurança puras (sem rede nem banco), testadas em tests/unit/. */

/**
 * O Radar é de uma pessoa só. Com OWNER_EMAIL definido, nenhuma outra conta usa o
 * sistema, mesmo que alguém consiga se cadastrar no Supabase. Sem ele, só o modo de
 * desenvolvimento libera: uma publicação com a variável esquecida não fica aberta.
 */
export function isOwner(
  email: string | null | undefined,
  owner = process.env.OWNER_EMAIL,
  production = process.env.NODE_ENV === "production",
): boolean {
  const allowed = owner?.trim().toLowerCase();
  if (!allowed) return !production;
  return email?.trim().toLowerCase() === allowed;
}

export interface CspOptions {
  /** Sorteado a cada acesso: só os scripts da própria página o conhecem. */
  nonce: string;
  /** Impressões (sha256) dos scripts fixos escritos direto na página. */
  hashes: string[];
  /** Endereço do Supabase, para mostrar e baixar as imagens dos sites. */
  supabaseOrigin: string;
  development: boolean;
}

/** Política de conteúdo das telas do sistema: diz ao navegador o que pode carregar. */
export function appCsp({ nonce, hashes, supabaseOrigin, development }: CspOptions): string {
  const scripts = [
    "'self'",
    `'nonce-${nonce}'`,
    "'strict-dynamic'",
    ...hashes.map((hash) => `'sha256-${hash}'`),
    // O React usa eval só no modo de desenvolvimento.
    ...(development ? ["'unsafe-eval'"] : []),
  ];
  return [
    "default-src 'self'",
    `script-src ${scripts.join(" ")}`,
    "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
    "font-src 'self' data: https://fonts.gstatic.com",
    `img-src 'self' data: blob: https: ${supabaseOrigin}`.trim(),
    // O navegador consulta a Overpass direto, no endereço escolhido em Ajustes, e baixa
    // as imagens do Supabase (em testes ele está em http).
    `connect-src 'self' https:${supabaseOrigin.startsWith("http://") ? ` ${supabaseOrigin}` : ""}${development ? " ws:" : ""}`,
    "frame-src 'self' https://www.openstreetmap.org",
    "worker-src 'self' blob:",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'none'",
  ].join("; ");
}

/**
 * Limite de tentativas por chave dentro de uma janela de tempo. Fica na memória do
 * servidor: zera quando ele reinicia e não é dividido entre várias instâncias.
 */
export function createLimiter(max: number, windowMs: number, maxKeys = 5000) {
  const hits = new Map<string, number[]>();
  const recent = (key: string, now: number) =>
    (hits.get(key) ?? []).filter((time) => now - time < windowMs);

  return {
    /** A chave já usou todo o limite? Não conta uma tentativa. */
    blocked: (key: string, now = Date.now()) => recent(key, now).length >= max,
    /** Conta uma tentativa e diz se ela cabia no limite. */
    take(key: string, now = Date.now()): boolean {
      const times = recent(key, now);
      if (times.length >= max) return false;
      // Não deixa a memória crescer sem fim com chaves inventadas: sai a mais antiga.
      if (!hits.has(key) && hits.size >= maxKeys) hits.delete(hits.keys().next().value!);
      hits.set(key, [...times, now]);
      return true;
    },
    clear: (key: string) => void hits.delete(key),
  };
}

/** Endereço de rede informado pelo servidor ou pela hospedagem. */
export function clientAddress(headers: Headers): string {
  return headers.get("x-forwarded-for")?.split(",")[0].trim() || headers.get("x-real-ip") || "?";
}

/** Cookies de sessão fora do alcance de scripts; só por https quando houver https. */
export function sessionCookie<T extends object>(options: T, protocol: string | null) {
  return { ...options, httpOnly: true, sameSite: "lax" as const, secure: protocol === "https" };
}

/**
 * Lê o corpo de um pedido até o limite. Devolve null se passar dele, sem carregar
 * o resto na memória.
 */
export async function readLimited(request: Request, maxBytes: number): Promise<Uint8Array<ArrayBuffer> | null> {
  if (Number(request.headers.get("content-length") ?? 0) > maxBytes) return null;
  if (!request.body) return new Uint8Array(0);
  const reader = request.body.getReader();
  const chunks: Uint8Array[] = [];
  let size = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > maxBytes) {
      await reader.cancel();
      return null;
    }
    chunks.push(value);
  }
  const all = new Uint8Array(size);
  let offset = 0;
  for (const chunk of chunks) {
    all.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return all;
}
