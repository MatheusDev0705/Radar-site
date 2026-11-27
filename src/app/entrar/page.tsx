import type { Metadata } from "next";
import { connection } from "next/server";
import { Logo } from "@/components/logo";
import { supabaseEnv } from "@/lib/env";
import { LoginForm } from "./login-form";

export const metadata: Metadata = { title: "Entrar" };

export default async function LoginPage() {
  await connection(); // lê o ambiente a cada acesso, não só na compilação
  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-sm flex-col justify-center gap-6 p-4">
      <Logo />
      <div className="card space-y-4">
        <h1 className="text-2xl font-bold">Entrar</h1>
        {supabaseEnv() ? (
          <LoginForm />
        ) : (
          <div className="space-y-2 rounded-xl bg-signal-soft p-3">
            <p className="font-semibold">Falta conectar o banco de dados.</p>
            <p>
              Copie <code>.env.example</code> para <code>.env.local</code>, preencha as chaves do
              Supabase e reinicie o sistema. O passo a passo está no README.
            </p>
          </div>
        )}
      </div>
    </main>
  );
}
