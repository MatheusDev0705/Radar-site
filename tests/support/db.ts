/**
 * Postgres em memória (PGlite) com o mínimo do Supabase: papéis, auth.users e
 * auth.uid(). Serve para testar as migrações e as regras de acesso (RLS).
 */
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { PGlite } from "@electric-sql/pglite";

const SUPABASE_STUB = `
  create role anon nologin;
  create role authenticated nologin;
  create role service_role nologin bypassrls;
  create schema auth;
  create table auth.users (id uuid primary key, email text);
  create function auth.uid() returns uuid language sql stable
    as $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
  grant usage on schema auth, public to anon, authenticated, service_role;
  -- Pior caso: projetos que concedem tudo automaticamente em tabelas novas.
  alter default privileges in schema public grant all on tables to anon, authenticated, service_role;
  alter default privileges in schema public grant all on sequences to anon, authenticated, service_role;
`;

export async function createTestDb() {
  const db = new PGlite();
  await db.exec(SUPABASE_STUB);

  const folder = join(process.cwd(), "supabase", "migrations");
  for (const file of readdirSync(folder).sort()) {
    await db.exec(readFileSync(join(folder, file), "utf8"));
  }

  /** Executa como um usuário logado (ou anônimo, com userId nulo). */
  async function as<T>(userId: string | null, sql: string, params: unknown[] = []) {
    return db.transaction(async (tx) => {
      await tx.query("select set_config('request.jwt.claim.sub', $1, true)", [userId ?? ""]);
      await tx.exec(`set local role ${userId ? "authenticated" : "anon"}`);
      return (await tx.query<T>(sql, params)).rows;
    });
  }

  async function createUser(id: string) {
    await db.query("insert into auth.users (id) values ($1)", [id]);
    return id;
  }

  return { db, as, createUser };
}
