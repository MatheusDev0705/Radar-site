import { LogOut } from "lucide-react";
import Link from "next/link";
import { Logo } from "@/components/logo";
import { MainNav } from "@/components/main-nav";
import { requireUser } from "@/server/auth";
import { signOut } from "./actions";

export default async function AppLayout({ children }: LayoutProps<"/">) {
  await requireUser();
  return (
    <div className="flex min-h-dvh flex-col">
      <header className="border-b border-line bg-white">
        <div className="mx-auto flex min-h-16 w-full max-w-6xl items-center justify-between gap-4 px-4">
          <Link href="/">
            <Logo />
          </Link>
          <MainNav />
          <form action={signOut}>
            <button type="submit" className="btn-secondary !px-3" aria-label="Sair">
              <LogOut aria-hidden className="size-5" />
              <span className="hidden lg:inline">Sair</span>
            </button>
          </form>
        </div>
      </header>
      <main className="mx-auto w-full max-w-6xl flex-1 space-y-4 p-4 sm:space-y-6 sm:py-8">
        {children}
      </main>
      <footer className="mx-auto w-full max-w-6xl px-4 pb-24 text-sm text-muted md:pb-6">
        <Link href="/fontes-de-dados" className="inline-block py-2 underline">
          Fontes de dados
        </Link>
      </footer>
    </div>
  );
}
