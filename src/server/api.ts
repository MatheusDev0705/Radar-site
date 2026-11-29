import "server-only";
import { z } from "zod";
import { supabaseEnv } from "@/lib/env";
import { isOwner, readLimited } from "@/lib/security";
import { createClient } from "./supabase/server";

export class ApiError extends Error {
  constructor(
    readonly status: number,
    message: string,
  ) {
    super(message);
  }
}

export type UserContext = {
  supabase: Awaited<ReturnType<typeof createClient>>;
  userId: string;
};

/** Executa uma rota de API para um usuário logado, com erros em JSON. */
export async function withUser(handler: (context: UserContext) => Promise<unknown>) {
  try {
    if (!supabaseEnv()) throw new ApiError(503, "Banco de dados não configurado.");
    const supabase = await createClient();
    const { data } = await supabase.auth.getClaims();
    if (!data?.claims) throw new ApiError(401, "Sua sessão acabou. Entre de novo.");
    if (!isOwner(data.claims.email)) throw new ApiError(403, "Esta conta não tem acesso.");
    const result = await handler({ supabase, userId: data.claims.sub });
    return result instanceof Response ? result : Response.json(result ?? { ok: true });
  } catch (error) {
    if (error instanceof ApiError) {
      return Response.json({ error: error.message }, { status: error.status });
    }
    console.error(error);
    return Response.json({ error: "Algo deu errado no servidor. Tente de novo." }, { status: 500 });
  }
}

/** Lê e valida o corpo. Exigir JSON também barra envios vindos de outros sites. */
export async function readBody<T>(
  request: Request,
  schema: z.ZodType<T>,
  maxBytes = 100_000,
): Promise<T> {
  if (!request.headers.get("content-type")?.startsWith("application/json")) {
    throw new ApiError(415, "Envie os dados em JSON.");
  }
  const bytes = await readLimited(request, maxBytes);
  if (!bytes) throw new ApiError(413, "Dados grandes demais.");
  let json: unknown;
  try {
    json = JSON.parse(new TextDecoder().decode(bytes));
  } catch {
    throw new ApiError(400, "JSON inválido.");
  }
  const result = schema.safeParse(json);
  if (!result.success) {
    throw new ApiError(400, result.error.issues[0]?.message ?? "Dados inválidos.");
  }
  return result.data;
}

export function parseId(value: string): string {
  const result = z.uuid().safeParse(value);
  if (!result.success) throw new ApiError(404, "Não encontrado.");
  return result.data;
}
