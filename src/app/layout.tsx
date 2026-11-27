import type { Metadata, Viewport } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "Radar", template: "%s · Radar" },
  description: "Ache comércios locais sem site.",
  robots: { index: false, follow: false },
};

export const viewport: Viewport = { themeColor: "#0f6e5c" };

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="pt-BR">
      <body className="min-h-dvh antialiased">{children}</body>
    </html>
  );
}
