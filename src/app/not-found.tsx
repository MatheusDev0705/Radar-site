import Link from "next/link";
import { connection } from "next/server";
import { Scope } from "@/components/radar/scope";

export default async function NotFound() {
  // Desenhada a cada acesso, para os scripts receberem a marca da política de conteúdo.
  await connection();
  return (
    <main className="mx-auto flex min-h-dvh max-w-sm flex-col items-center justify-center gap-6 p-4 text-center">
      <Scope className="w-40" />
      <h1 className="text-3xl font-bold">Página não encontrada</h1>
      <Link href="/" className="btn">
        Voltar ao início
      </Link>
    </main>
  );
}
