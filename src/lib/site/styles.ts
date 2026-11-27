export const PALETTE_KEYS = ["macacao", "graxa", "garagem", "vermelho", "eletrico", "custom"] as const;
export type PaletteKey = (typeof PALETTE_KEYS)[number];

export interface Colors {
  /** Cor da marca (fundos grandes). */
  primary: string;
  primaryDark: string;
  /** Texto sobre a cor da marca. */
  onPrimary: string;
  /** Destaque dos botões. */
  accent: string;
  onAccent: string;
  soft: string;
  ink: string;
}

const INK = "#15202b";

export const PALETTES: Record<Exclude<PaletteKey, "custom">, { name: string; primary: string; accent: string; soft: string }> = {
  macacao: { name: "Macacão", primary: "#1f3a5f", accent: "#f2b705", soft: "#e3e5e8" },
  graxa: { name: "Graxa", primary: "#232323", accent: "#ff6b35", soft: "#ece9e4" },
  garagem: { name: "Garagem verde", primary: "#14463a", accent: "#ffc53d", soft: "#e4ebe6" },
  vermelho: { name: "Vermelho", primary: "#8c1c13", accent: "#f4d35e", soft: "#f0e9e6" },
  eletrico: { name: "Elétrico", primary: "#232542", accent: "#4cc9f0", soft: "#e7e9f2" },
};

const channels = (hex: string) =>
  [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));

function luminance(hex: string) {
  const [r, g, b] = channels(hex).map((value) => {
    const c = value / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

export const contrast = (a: string, b: string) => {
  const [high, low] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (high + 0.05) / (low + 0.05);
};

/** Branco ou escuro, o que der mais leitura sobre a cor. */
export const readableOn = (hex: string) =>
  contrast(hex, "#ffffff") >= contrast(hex, INK) ? "#ffffff" : INK;

const shade = (hex: string, factor: number) =>
  `#${channels(hex).map((c) => Math.round(c * factor).toString(16).padStart(2, "0")).join("")}`;

export function colorsFor(palette: PaletteKey, custom: string): Colors {
  const base =
    palette === "custom"
      ? { primary: custom.toLowerCase(), accent: "#f2b705", soft: "#e9eaec" }
      : PALETTES[palette];
  // Com cor própria clara ou amarelada, o destaque vira escuro para não sumir.
  const accent = palette === "custom" && contrast(base.primary, base.accent) < 2 ? INK : base.accent;
  return {
    primary: base.primary,
    primaryDark: shade(base.primary, 0.75),
    onPrimary: readableOn(base.primary),
    accent,
    onAccent: readableOn(accent),
    soft: base.soft,
    ink: INK,
  };
}

export const FONT_KEYS = ["oficina", "moderna", "elegante", "amigavel", "classica"] as const;
export type FontKey = (typeof FONT_KEYS)[number];

export const FONTS: Record<FontKey, { name: string; display: string; body: string; query: string }> = {
  oficina: { name: "Oficina", display: "Barlow Condensed", body: "Barlow", query: "family=Barlow+Condensed:wght@600;800&family=Barlow:wght@400;500;600" },
  moderna: { name: "Moderna", display: "Space Grotesk", body: "Inter", query: "family=Space+Grotesk:wght@600;700&family=Inter:wght@400;500;600" },
  elegante: { name: "Elegante", display: "Playfair Display", body: "Source Sans 3", query: "family=Playfair+Display:wght@600;800&family=Source+Sans+3:wght@400;500;600" },
  amigavel: { name: "Amigável", display: "Poppins", body: "Nunito", query: "family=Poppins:wght@600;800&family=Nunito:wght@400;500;600" },
  classica: { name: "Clássica", display: "Merriweather", body: "Work Sans", query: "family=Merriweather:wght@700;900&family=Work+Sans:wght@400;500;600" },
};

export const fontsUrl = (key: FontKey) =>
  `https://fonts.googleapis.com/css2?${FONTS[key].query}&display=swap`;
