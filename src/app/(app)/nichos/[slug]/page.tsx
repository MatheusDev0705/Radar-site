import { ChevronLeft } from "lucide-react";
import Link from "next/link";
import { notFound } from "next/navigation";
import cnaeSubclasses from "@data/cnae-subclasses.json";
import { NicheIcon } from "@/components/niche-icon";
import { getNiche, getSettings } from "@/server/data";
import { restoreNiche } from "./actions";
import { NicheForm } from "./niche-form";

const descriptions: Record<string, string> = cnaeSubclasses;
const formatCnae = (code: string) => `${code.slice(0, 4)}-${code[4]}/${code.slice(5)}`;
const quoted = (words?: string[]) => words?.map((w) => `“${w}”`).join(", ");

export default async function NichePage({ params }: PageProps<"/nichos/[slug]">) {
  const { slug } = await params;
  const [niche, settings] = await Promise.all([getNiche(slug), getSettings()]);
  if (!niche) notFound();

  return (
    <>
      <Link href="/nichos" className="inline-flex min-h-11 items-center gap-1 font-medium text-brand">
        <ChevronLeft aria-hidden className="size-5" /> Nichos
      </Link>
      <h1 className="flex items-center gap-3 text-3xl font-bold sm:text-4xl">
        <NicheIcon name={niche.icon} className="size-7 text-brand" />
        {niche.name}
      </h1>

      <NicheForm
        slug={niche.slug}
        messages={niche.message_templates}
        services={niche.services}
        sample={{
          empresa: "Nome da empresa",
          bairro: "Centro",
          cidade: "Sua cidade",
          meu_nome: settings.display_name || "Seu nome",
          assinatura: settings.signature,
        }}
      />

      {niche.customized && (
        <form action={restoreNiche.bind(null, niche.slug)}>
          <button type="submit" className="btn-secondary w-full sm:w-auto">
            Voltar ao texto padrão
          </button>
        </form>
      )}

      <details className="card">
        <summary className="cursor-pointer font-bold">Como este nicho é encontrado</summary>
        <h2 className="mt-4 font-semibold">OpenStreetMap</h2>
        <ul className="list-disc space-y-1 pl-5 text-sm">
          {niche.osm_selectors.map((selector, index) => (
            <li key={index} className="break-words">
              <code>
                {Object.entries(selector.tags).map(([k, v]) => `${k}=${v}`).join(" + ")}
              </code>
              {selector.nameKeywords && ` com ${quoted(selector.nameKeywords)} no nome`}
            </li>
          ))}
        </ul>
        <h2 className="mt-4 font-semibold">CNAE (usado na fonte CNPJ)</h2>
        <ul className="list-disc space-y-1 pl-5 text-sm">
          {niche.cnae_rules.map((rule) => (
            <li key={rule.code}>
              {formatCnae(rule.code)}: {descriptions[rule.code]?.toLocaleLowerCase("pt-BR")}
              {rule.nameKeywords && ` (só com ${quoted(rule.nameKeywords)} no nome)`}
            </li>
          ))}
        </ul>
      </details>
    </>
  );
}
