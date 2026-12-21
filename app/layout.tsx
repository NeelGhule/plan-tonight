import type { Metadata, Viewport } from "next";
import { Inter } from "next/font/google";
import Header from "@/components/Header";
import { PlanProvider } from "./state";
import "./globals.css";

const inter = Inter({ variable: "--font-inter", subsets: ["latin"], display: "swap" });

export const metadata: Metadata = {
  title: "Plan Tonight · a concept for Swiggy",
  description: "Cook it, order in, or go out: see the real cost of tonight's dinner side by side.",
};

export const viewport: Viewport = { width: "device-width", initialScale: 1, themeColor: "#fc8019" };

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body className={`${inter.variable} antialiased min-h-screen`}>
        <PlanProvider>
          <Header />
          <main className="mx-auto w-full max-w-md px-4 pb-16 pt-4 lg:max-w-5xl">{children}</main>
        </PlanProvider>
      </body>
    </html>
  );
}
