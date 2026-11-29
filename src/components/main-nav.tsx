"use client";

import { House, LayoutGrid, Search, Settings, Users } from "lucide-react";
import Link, { useLinkStatus } from "next/link";
import { usePathname } from "next/navigation";

const ITEMS = [
  { href: "/", label: "Início", icon: House },
  { href: "/buscar", label: "Buscar", icon: Search, also: ["/buscas", "/empresas"] },
  { href: "/leads", label: "Leads", icon: Users, also: ["/sites"] },
  { href: "/nichos", label: "Nichos", icon: LayoutGrid },
  { href: "/configuracoes", label: "Ajustes", icon: Settings },
];

/** Mostra que o toque foi recebido enquanto a tela seguinte não chega. */
function Pending() {
  const { pending } = useLinkStatus();
  return pending ? <span aria-hidden className="nav-pending" /> : null;
}

/** No celular é um painel flutuante embaixo; no computador fica no cabeçalho. */
export function MainNav() {
  const pathname = usePathname();
  const current = ITEMS.findIndex(({ href, also = [] }) =>
    href === "/" ? pathname === "/" : [href, ...also].some((prefix) => pathname.startsWith(prefix)),
  );

  return (
    <nav
      aria-label="Principal"
      // No computador sobe para o meio do cabeçalho.
      className="fixed inset-x-3 bottom-[max(0.5rem,env(safe-area-inset-bottom))] z-[1100] rounded-full bg-scope-deep p-1 text-scope-text shadow-[0_18px_40px_-14px_rgb(0_0_0/0.7)] ring-1 ring-scope-line md:inset-x-auto md:top-2.5 md:bottom-auto md:left-1/2 md:-translate-x-1/2 md:bg-transparent md:p-0 md:text-ink md:shadow-none md:ring-0"
    >
      <ul className="relative grid grid-cols-5 md:grid-cols-[repeat(5,6.75rem)]">
        {/* A marca desliza até a tela atual. */}
        {current >= 0 && (
          <li
            aria-hidden
            role="presentation"
            className="pointer-events-none absolute inset-y-0 left-0 w-1/5 rounded-full bg-signal transition-transform duration-500 ease-[cubic-bezier(0.3,1.3,0.5,1)] md:bg-brand-soft"
            style={{ transform: `translateX(${current * 100}%)` }}
          />
        )}
        {ITEMS.map(({ href, label, icon: Icon }, index) => {
          const active = index === current;
          return (
            <li key={href} className="relative">
              <Link
                href={href}
                aria-current={active ? "page" : undefined}
                className={`group flex min-h-13 flex-col items-center justify-center gap-0.5 rounded-full text-xs font-semibold transition-colors duration-300 md:min-h-11 md:flex-row md:gap-2 md:text-sm ${
                  active
                    ? "text-on-signal md:text-ink"
                    : "text-scope-text/80 hover:text-scope-text md:text-muted md:hover:text-ink"
                }`}
              >
                <span className="relative transition-transform duration-300 group-hover:-translate-y-px group-active:scale-75">
                  <Icon aria-hidden className="size-5" />
                  <Pending />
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
