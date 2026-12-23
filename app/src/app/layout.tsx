import type { Metadata } from "next";
import { DM_Sans, Bricolage_Grotesque } from "next/font/google";
import "./globals.css";

import { ClerkProvider } from "@clerk/nextjs";
import { LenisScrolling } from "@/components/providers/LenisScrolling";

const dmSans = DM_Sans({
  variable: "--font-dm-sans",
  subsets: ["latin"],
  display: "swap",
  weight: ["400", "500", "600", "700"],
});

const bricolageGrotesque = Bricolage_Grotesque({
  variable: "--font-bricolage",
  subsets: ["latin"],
  display: "swap",
  weight: "variable",
  axes: ["opsz"],
});

export const metadata: Metadata = {
  title: {
    default: "Bizkaar — Your Business, Connected.",
    template: "%s | Bizkaar",
  },
  description:
    "Bizkaar is an intelligent business management platform that connects your operations, people, inventory, customers, and financial workflows.",
  icons: {
    icon: "/logo.webp",
    shortcut: "/logo.webp",
    apple: "/logo.webp",
  },
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      suppressHydrationWarning
      className={`${dmSans.variable} ${bricolageGrotesque.variable} h-full antialiased`}
    >
      <body className="flex min-h-full flex-col font-[family-name:var(--font-dm-sans)]">
        <ClerkProvider>
          <LenisScrolling />
          {children}
        </ClerkProvider>
      </body>
    </html>
  );
}