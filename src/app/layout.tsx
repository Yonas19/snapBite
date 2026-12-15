import type { Metadata, Viewport } from "next";
import { Fredoka, Plus_Jakarta_Sans, Space_Mono } from "next/font/google";
import "./globals.css";

const fredoka = Fredoka({
  subsets: ["latin"],
  weight: ["500", "600", "700"],
  variable: "--font-display",
});

const jakarta = Plus_Jakarta_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700", "800"],
  variable: "--font-sans",
});

const spaceMono = Space_Mono({
  subsets: ["latin"],
  weight: ["400", "700"],
  variable: "--font-mono",
});

export const metadata: Metadata = {
  title: "GoodAgain | Fresh food. Cute prices. Less waste.",
  description: "Discover fresh, discounted food and groceries from local shops near you.",
  manifest: "/manifest.webmanifest",
  appleWebApp: { capable: true, statusBarStyle: "default", title: "GoodAgain" },
};

export const viewport: Viewport = {
  themeColor: "#16794c",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html
      lang="en"
      className={`${fredoka.variable} ${jakarta.variable} ${spaceMono.variable}`}
    >
      <body className="antialiased selection:bg-[#c8f568] selection:text-[#172b21]">
        {children}
      </body>
    </html>
  );
}
