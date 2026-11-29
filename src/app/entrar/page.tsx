import type { Metadata } from "next";
import { connection } from "next/server";
import { Logo } from "@/components/logo";
import { Echoes, Scope } from "@/components/radar/scope";
import { ThemeToggle } from "@/components/theme-toggle";
import { supabaseEnv } from "@/lib/env";
import { LoginForm } from "./login-form";

export const metadata: Metadata = { title: "Entrar" };

export default async function LoginPage() {
  await connection(); // lê o ambiente a cada acesso, não só na compilação
  return (
    <main className="chart-panel relative flex min-h-dvh flex-col overflow-clip p-4 text-scope-text [--center-x:50%] [--center-y:30%] lg:[--center-x:30%] lg:[--center-y:50%]">
      <div className="mx-auto flex w-full max-w-5xl items-center justify-between">
        <Logo />
        <div className="text-ink">
          <ThemeToggle />
        </div>
      </div>
      <div className="mx-auto grid w-full max-w-5xl flex-1 content-center items-center gap-8 py-6 lg:grid-cols-[1fr_24rem] lg:gap-16">
        <div className="space-y-6 text-center">
          <Scope className="mx-auto w-56 sm:w-72 lg:w-full lg:max-w-md">
            <Echoes points={[[68, 28], [29, 62], [61, 74], [37, 25]]} />
          </Scope>
          <p className="font-display mx-auto max-w-md text-2xl leading-tight font-semibold text-balance sm:text-3xl">
            Ache quem ainda não tem site.
          </p>
        </div>
        <div className="card mx-auto w-full max-w-sm space-y-4 text-ink">
          <h1 className="text-3xl font-bold">Entrar</h1>
          {supabaseEnv() ? (
            <LoginForm />
          ) : (
            <div className="space-y-2 rounded-2xl bg-signal-soft p-3">
              <p className="font-semibold">Falta conectar o banco de dados.</p>
              <p>
                Copie <code>.env.example</code> para <code>.env.local</code>, preencha as chaves do
                Supabase e reinicie o sistema. O passo a passo está no README.
              </p>
            </div>
          )}
        </div>
      </div>
    </main>
  );
}
