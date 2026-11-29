import { z } from "../zod";
import { SITE_TEMPLATES } from "@data/niches/types";
import { FONT_KEYS, PALETTE_KEYS } from "./styles";

const text = (max: number) => z.string().trim().max(max, `Use até ${max} caracteres.`);
const phone = z.string().regex(/^(\d{10,11})?$/, "Telefone inválido.");
/** Caminho de uma imagem enviada: usuario/site/arquivo. */
export const assetPath = z.string().regex(/^[0-9a-f-]{36}\/[0-9a-f-]{36}\/[0-9a-f-]{36}\.(jpg|png|webp)$/);

export const siteContentSchema = z.object({
  template: z.enum(SITE_TEMPLATES),
  niche: text(60),
  nicheName: text(80),

  name: text(120),
  neighborhood: text(120),
  city: text(120),
  uf: z.string().regex(/^[A-Z]{2}$/),
  address: text(200),
  postcode: text(12),
  lat: z.number().min(-90).max(90).nullable(),
  lon: z.number().min(-180).max(180).nullable(),
  whatsapp: phone,
  phone,
  email: text(120),
  instagram: text(200),
  facebook: text(200),

  headline: text(120),
  subheadline: text(240),
  about: text(1200),
  form: z.object({
    title: text(80),
    help: text(200),
    options: z.array(text(60)).max(14),
    listLabel: text(60),
    fieldLabel: text(60),
    fieldPlaceholder: text(60),
    button: text(50),
  }),
  services: z.array(z.object({ name: text(80), description: text(240) })).max(20),
  steps: z.array(z.object({ title: text(60), text: text(200) })).max(6),
  hours: z.array(z.object({ days: text(60), time: text(60) })).max(7),

  sections: z.object({
    services: z.boolean(),
    steps: z.boolean(),
    about: z.boolean(),
    gallery: z.boolean(),
    visit: z.boolean(),
    map: z.boolean(),
  }),
  palette: z.enum(PALETTE_KEYS),
  customColor: z.string().regex(/^#[0-9a-fA-F]{6}$/),
  fonts: z.enum(FONT_KEYS),
  logo: assetPath.nullable(),
  photos: z.array(assetPath).max(8),
});

export type SiteContent = z.infer<typeof siteContentSchema>;

/** Endereços das imagens usadas no HTML (públicos, embutidos ou locais). */
export interface SiteAssets {
  logo: string | null;
  photos: string[];
}

export interface PreviewOptions {
  /** Seu nome, mostrado na faixa. */
  ownerName: string;
  /** Seu WhatsApp, para o botão "Quero esse site". */
  ownerWhatsapp: string;
  /** Endereço que recebe a contagem; ausente quando a visita é sua. */
  trackUrl?: string;
}

export interface RenderOptions {
  assets: SiteAssets;
  /** Só na prévia publicada. O arquivo baixado não tem faixa nem contador. */
  preview?: PreviewOptions;
  /** Endereço público da página, para as tags Open Graph. */
  url?: string;
}
