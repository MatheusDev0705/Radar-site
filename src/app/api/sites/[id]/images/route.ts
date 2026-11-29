import { randomUUID } from "node:crypto";
import { readLimited } from "@/lib/security";
import { ApiError, parseId, withUser } from "@/server/api";
import { unwrap } from "@/server/data";
import { BUCKET } from "@/server/sites";

const MAX_BYTES = 2 * 1024 * 1024;

/** Confere o começo do arquivo: o tipo declarado não basta. */
function detect(bytes: Uint8Array): { type: string; extension: string } | null {
  const starts = (...values: number[]) => values.every((v, i) => bytes[i] === v);
  if (starts(0xff, 0xd8, 0xff)) return { type: "image/jpeg", extension: "jpg" };
  if (starts(0x89, 0x50, 0x4e, 0x47)) return { type: "image/png", extension: "png" };
  if (starts(0x52, 0x49, 0x46, 0x46) && Buffer.from(bytes.subarray(8, 12)).toString() === "WEBP") {
    return { type: "image/webp", extension: "webp" };
  }
  return null;
}

export async function POST(request: Request, ctx: RouteContext<"/api/sites/[id]/images">) {
  return withUser(async ({ supabase, userId }) => {
    const id = parseId((await ctx.params).id);
    // Exigir um tipo de imagem barra envios feitos por outros sites.
    if (!request.headers.get("content-type")?.startsWith("image/")) {
      throw new ApiError(415, "Envie uma imagem.");
    }
    const bytes = await readLimited(request, MAX_BYTES);
    if (!bytes) throw new ApiError(413, "A imagem precisa ter até 2 MB.");
    const kind = detect(bytes);
    if (!kind) throw new ApiError(415, "Use uma imagem JPG, PNG ou WebP.");

    const site = unwrap(await supabase.from("sites").select("id").eq("id", id).maybeSingle());
    if (!site) throw new ApiError(404, "Site não encontrado.");

    const path = `${userId}/${id}/${randomUUID()}.${kind.extension}`;
    const { error } = await supabase.storage
      .from(BUCKET)
      .upload(path, bytes.buffer, { contentType: kind.type });
    if (error) throw new Error(error.message);
    return { path };
  });
}
