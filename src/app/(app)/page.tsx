import { Check, Circle } from "lucide-react";
import Link from "next/link";
import { requireUser } from "@/server/auth";
import { getSettings, unwrap } from "@/server/data";

export default async function HomePage() {
  const { supabase } = await requireUser();
  const count = async (table: "municipalities" | "niches") => {
    const result = await supabase.from(table).select("*", { count: "exact", head: true });
    unwrap(result);
    return result.count ?? 0;
  };
  const [settings, cities, niches] = await Promise.all([
    getSettings(),
    count("municipalities"),
    count("niches"),
  ]);

  const steps = [
    {
      done: Boolean(settings.display_name && settings.whatsapp),
      title: "Seu nome e WhatsApp",
      detail: "Entram nas mensagens e nas prévias.",
      href: "/configuracoes",
    },
    {
      done: cities > 0,
      title: cities > 0 ? `${cities.toLocaleString("pt-BR")} municípios carregados` : "Carregar os municípios",
      detail: cities > 0 ? "Fonte: IBGE." : "Rode no computador: npm run carga:ibge",
    },
    {
      done: niches > 0,
      title: niches > 0 ? `${niches} nichos no catálogo` : "Carregar o catálogo de nichos",
      detail: niches > 0 ? "Revise as mensagens quando quiser." : "Rode no computador: npm run carga:nichos",
      href: niches > 0 ? "/nichos" : undefined,
    },
  ];

  return (
    <>
      <h1 className="text-2xl font-bold">
        Olá{settings.display_name ? `, ${settings.display_name}` : ""}!
      </h1>
      <Link href="/buscar" className="btn w-full sm:w-auto">
        Buscar empresas
      </Link>
      <section className="card space-y-4" aria-labelledby="preparo">
        <h2 id="preparo" className="text-lg font-bold">
          Preparação
        </h2>
        <ul className="divide-y divide-line">
          {steps.map((step) => (
            <li key={step.title} className="flex items-start gap-3 py-3">
              {step.done ? (
                <Check aria-label="Pronto" className="mt-0.5 size-5 shrink-0 text-brand" />
              ) : (
                <Circle aria-label="Pendente" className="mt-0.5 size-5 shrink-0 text-signal" />
              )}
              <div>
                {step.href ? (
                  <Link href={step.href} className="font-semibold underline">
                    {step.title}
                  </Link>
                ) : (
                  <p className="font-semibold">{step.title}</p>
                )}
                <p className="text-sm text-muted">{step.detail}</p>
              </div>
            </li>
          ))}
        </ul>
      </section>
    </>
  );
}
