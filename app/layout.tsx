import type { Metadata, Viewport } from "next";
import { Jersey_10, Pixelify_Sans, Silkscreen } from "next/font/google";
import "./globals.css";

const body = Pixelify_Sans({ subsets: ["latin"], variable: "--font-body" });
const display = Jersey_10({ subsets: ["latin"], weight: "400", variable: "--font-display" });
const label = Silkscreen({ subsets: ["latin"], weight: ["400", "700"], variable: "--font-label" });

export const metadata: Metadata = {
  title: "slashtype — a typing roguelite",
  description: "Type the story. Swing the sword.",
};

export const viewport: Viewport = { themeColor: "#0b0a12" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${body.variable} ${display.variable} ${label.variable}`}>
      <body>{children}</body>
    </html>
  );
}
