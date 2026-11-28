import type { Metadata } from "next";
import { connection } from "next/server";
import { Logo } from "@/components/logo";
import { Scope } from "@/components/radar/scope";
import { ThemeToggle } from "@/components/theme-toggle";
import { supabaseEnv } from "@/lib/env";
import { LoginForm } from "./login-form";

export const metadata: Metadata = { title: "Entrar" };

export default async function LoginPage() {
  await connection(); // lê o ambiente a cada acesso, não só na compilação
  return (
    <main className="relative mx-auto flex min-h-dvh w-full max-w-sm flex-col justify-center gap-6 overflow-x-clip p-4">
      <div className="flex items-center justify-between">
        <Logo />
        <ThemeToggle />
      </div>
      <Scope className="mx-auto w-48">
        {[[66, 28], [30, 60], [60, 70]].map(([x, y], i) => (
          <span
            key={i}
            aria-hidden
            className="blip absolute size-3 rounded-full bg-signal"
            style={{ left: `${x}%`, top: `${y}%`, animationDelay: `${0.4 + i * 0.5}s` }}
          />
        ))}
      </Scope>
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
