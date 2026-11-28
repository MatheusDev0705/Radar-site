"use client";

import { House, LayoutGrid, Search, Settings, Users } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";

const ITEMS = [
  { href: "/", label: "Início", icon: House },
  { href: "/buscar", label: "Buscar", icon: Search, also: ["/buscas", "/empresas"] },
  { href: "/leads", label: "Leads", icon: Users, also: ["/sites"] },
  { href: "/nichos", label: "Nichos", icon: LayoutGrid },
  { href: "/configuracoes", label: "Ajustes", icon: Settings },
];

/** No celular fica fixo embaixo; no computador, no topo. */
export function MainNav() {
  const pathname = usePathname();
  return (
    <nav
      aria-label="Principal"
      // No computador sobe para o meio do cabeçalho.
      className="fixed inset-x-0 bottom-0 z-[1100] border-t border-line bg-surface pb-[env(safe-area-inset-bottom)] md:inset-x-auto md:top-2.5 md:bottom-auto md:left-1/2 md:-translate-x-1/2 md:border-0 md:bg-transparent md:pb-0"
    >
      <ul className="flex md:gap-1">
        {ITEMS.map(({ href, label, icon: Icon, also = [] }) => {
          const active =
            href === "/"
              ? pathname === "/"
              : [href, ...also].some((prefix) => pathname.startsWith(prefix));
          return (
            <li key={href} className="flex-1 md:flex-none">
              <Link
                href={href}
                aria-current={active ? "page" : undefined}
                className={`group flex min-h-14 flex-col items-center justify-center gap-0.5 text-xs font-semibold transition-colors md:min-h-11 md:flex-row md:gap-2 md:rounded-xl md:px-3 md:text-sm ${
                  active ? "text-brand md:bg-brand-soft" : "text-muted hover:text-ink"
                }`}
              >
                <span
                  className={`flex h-7 w-12 items-center justify-center rounded-full transition-all duration-300 group-active:scale-90 md:h-auto md:w-auto md:bg-transparent ${
                    active ? "bg-brand-soft" : ""
                  }`}
                >
                  <Icon aria-hidden className="size-5" />
                </span>
                {label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
