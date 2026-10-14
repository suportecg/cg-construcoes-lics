import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import Header from "@/components/Header";
import { AppSidebar } from "@/components/navigation/AppSidebar";
import { ThemeProvider } from "@/components/ThemeProvider";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "LicenceControl - Gestão Corporativa Multisoftware",
  description: "Gerenciamento unificado de licenças, acessos, slots e workspaces para softwares corporativos.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="pt-BR"
      className={`${geistSans.variable} ${geistMono.variable} dark scheme-yaru h-full antialiased`}
      suppressHydrationWarning
    >
      <body className="min-h-full flex bg-[var(--background)] text-[var(--foreground)]">
        <ThemeProvider>
          <AppSidebar />
          <div className="flex-1 flex flex-col min-w-0 md:pl-16 transition-all duration-300">
            <Header />
            <main className="flex-1 flex flex-col">{children}</main>
          </div>
        </ThemeProvider>
      </body>
    </html>
  );
}
