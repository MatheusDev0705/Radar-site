import type { Metadata, Viewport } from "next";
import { Bricolage_Grotesque, Figtree } from "next/font/google";
import { THEME_SCRIPT } from "@/lib/theme";
import "./globals.css";

const body = Figtree({ subsets: ["latin"], variable: "--font-body" });
// Com os eixos de largura e tamanho óptico, os títulos ficam condensados e firmes.
const title = Bricolage_Grotesque({
  subsets: ["latin"],
  variable: "--font-title",
  axes: ["opsz", "wdth"],
});

export const metadata: Metadata = {
  title: { default: "Radar", template: "%s · Radar" },
  description: "Ache comércios locais sem site.",
  robots: { index: false, follow: false },
};

export const viewport: Viewport = { themeColor: "#0b6e68" };

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    // O script define o tema antes de a tela aparecer.
    <html lang="pt-BR" className={`${body.variable} ${title.variable}`} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} />
      </head>
      <body className="min-h-dvh antialiased">{children}</body>
    </html>
  );
}
