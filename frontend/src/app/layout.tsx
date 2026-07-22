import type { Metadata } from "next";
import { Geist, Geist_Mono, JetBrains_Mono } from "next/font/google";
import Sidebar from "@/components/Sidebar";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

const dataMono = JetBrains_Mono({
  variable: "--font-data-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "J's AlphaLab",
  description: "Research. Backtest. Optimize.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${geistSans.variable} ${geistMono.variable} ${dataMono.variable} h-full antialiased`}
    >
      <body className="min-h-full flex bg-page text-text">
        <Sidebar />
        <main className="flex-1 min-w-0 p-8">{children}</main>
      </body>
    </html>
  );
}
