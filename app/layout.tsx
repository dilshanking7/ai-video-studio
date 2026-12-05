import type { Metadata } from "next";
import type { ReactNode } from "react";
import { Inter, Space_Grotesk } from "next/font/google";
import "./globals.css";

const inter = Inter({ subsets: ["latin"], variable: "--font-sans" });
const display = Space_Grotesk({ subsets: ["latin"], variable: "--font-display" });

export const metadata: Metadata = {
  title: "AI Video Studio — make clips in your browser",
  description:
    "Prompt se video scenes, captions aur export tak — sab browser me, free, bina upload ke. AI storyboard + Remotion preview.",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" className={`${inter.variable} ${display.variable}`}>
      <body className="min-h-screen bg-obsidian font-sans antialiased">{children}</body>
    </html>
  );
}
