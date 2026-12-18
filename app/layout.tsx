import type { Metadata } from "next";
import localFont from "next/font/local";
import "./globals.css";
import ConditionalHeader from "./ConditionalHeader";
import { UserProvider } from "./contexts/UserContext";
import LocalDbIndicator from "./components/LocalDbIndicator";
import MobileBottomNav from "./components/MobileBottomNav";
import WebGPUPolyfill from "./WebGPUPolyfill";
import { Analytics } from "@vercel/analytics/next";

// Fonts are self-hosted: next/font/google broke on Vercel (Turbopack) when Google's font URLs gained a second query param.
const geistSans = localFont({
  src: "./fonts/Geist-Variable.woff2",
  variable: "--font-geist-sans",
  weight: "100 900",
});

const geistMono = localFont({
  src: "./fonts/GeistMono-Variable.woff2",
  variable: "--font-geist-mono",
  weight: "100 900",
});

const ebGaramond = localFont({
  src: "./fonts/EBGaramond-Variable.woff2",
  variable: "--font-eb-garamond",
  weight: "400 800",
});

export const metadata: Metadata = {
  title: "Secular Solstice",
  icons: {
    icon: "/favicon.jpg",
  },
  // Points AI agents at their instructions
  alternates: { types: { 'text/plain': '/llms.txt' } },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    // Font variables on <html>, so globals.css can build --font-monospace from them at :root
    <html lang="en" className={`${geistSans.variable} ${geistMono.variable} ${ebGaramond.variable}`}>
      <body className="antialiased bg-[#11101b] text-gray-100">
        <WebGPUPolyfill />
        <UserProvider>
          <ConditionalHeader />
          {children}
          <MobileBottomNav />
          <LocalDbIndicator />
        </UserProvider>
        <Analytics />
      </body>
    </html>
  );
}
