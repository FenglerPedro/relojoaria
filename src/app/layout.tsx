import type { Metadata, Viewport } from "next";
import { Alegreya_Sans, Federo } from "next/font/google";
import "./globals.css";

const display = Federo({ weight: "400", subsets: ["latin"], variable: "--f-display" });
const body = Alegreya_Sans({ weight: ["400", "500", "700"], subsets: ["latin"], variable: "--f-body" });

const base = process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : "http://localhost:3000";
const description = "Três relógios vienenses para a hora em que a luz vai embora. 144 peças de cada. Escolha o número da sua antes do lançamento, em 20 de março de 2027.";

export const metadata: Metadata = {
  metadataBase: new URL(base),
  title: "Aurach Wien | Nachtwerk, a nova linha",
  description,
  openGraph: { title: "Aurach Nachtwerk", description, locale: "pt_BR", type: "website", images: ["/og.jpg"] },
  twitter: { card: "summary_large_image" },
};
export const viewport: Viewport = { themeColor: "#0a0605", colorScheme: "dark" };

export default function Layout({ children }: { children: React.ReactNode }) {
  return <html lang="pt-BR" className={`${display.variable} ${body.variable}`}><body>{children}</body></html>;
}
