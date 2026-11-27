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
      className="fixed inset-x-0 bottom-0 z-[1100] border-t border-line bg-white pb-[env(safe-area-inset-bottom)] md:static md:border-0 md:pb-0"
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
                className={`flex min-h-14 flex-col items-center justify-center gap-0.5 text-xs font-semibold md:min-h-11 md:flex-row md:gap-2 md:rounded-xl md:px-3 md:text-sm ${
                  active ? "text-brand md:bg-brand-soft" : "text-muted"
                }`}
              >
                <Icon aria-hidden className="size-5" />
                {label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
