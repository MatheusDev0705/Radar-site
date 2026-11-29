/** Empresa digitada por você (achada no Maps, na rua ou por indicação). */
import { z } from "./zod";
import type { Candidate } from "./osm-candidate";
import { normalizePhone } from "./phone";
import { toUrl } from "./site-class";

const text = (max: number) => z.string().trim().max(max, `Use até ${max} caracteres.`);

export const manualSchema = z
  .object({
    name: text(120).min(2, "Escreva o nome da empresa."),
    niche: z.string().regex(/^[a-z0-9-]{1,60}$/, "Escolha o nicho."),
    ibgeCode: z.coerce.number().int().min(1_000_000, "Escolha a cidade na lista."),
    neighborhood: text(120),
    street: text(120),
    houseNumber: text(20),
    phone: text(40).refine((v) => v === "" || normalizePhone(v) !== null, {
      message: "Digite o telefone com DDD, como (21) 98765-4321.",
    }),
    instagram: text(200),
    website: text(200).refine((v) => v === "" || toUrl(v) !== null, {
      message: "Endereço de site inválido.",
    }),
    note: text(2000),
  })
  .refine((v) => v.phone !== "" || v.instagram !== "", {
    path: ["phone"],
    message: "Informe o telefone ou o Instagram, para você ter como falar com a empresa.",
  });

export type ManualInput = z.output<typeof manualSchema>;

function instagramUrl(value: string): string | null {
  if (!value) return null;
  if (value.includes("instagram.com")) return toUrl(value)?.href ?? null;
  const user = value.replace(/^@/, "");
  return /^[\w.]{1,60}$/.test(user) ? `https://www.instagram.com/${user}` : null;
}

export function manualCandidate(input: ManualInput, externalId: string): Candidate {
  const phone = normalizePhone(input.phone);
  const instagram = instagramUrl(input.instagram);
  return {
    source: "manual",
    externalId,
    nicheSlugs: [input.niche],
    ibgeCode: input.ibgeCode,
    name: input.name,
    street: input.street || null,
    houseNumber: input.houseNumber || null,
    complement: null,
    neighborhood: input.neighborhood || null,
    postcode: null,
    lat: null,
    lon: null,
    email: null,
    website: input.website ? toUrl(input.website)!.href : null,
    links: instagram ? [instagram] : [],
    cnpj: null,
    openedOn: null,
    phones: phone ? [phone] : [],
    brand: null,
    raw: {},
  };
}
