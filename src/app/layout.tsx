import type { Metadata, Viewport } from "next";
import Script from "next/script";
import "@fontsource/michroma/latin-400.css";
import "@fontsource/barlow/latin-400.css";
import "@fontsource/barlow/latin-500.css";
import "@fontsource/barlow/latin-600.css";
import "@fontsource/barlow/latin-700.css";
import "./globals.css";
import { Instalador } from "@/components/instalador";

export const metadata: Metadata = {
  title: "Osmos · Sistema de gestión empresarial",
  description: "CRM y ERP de Osmos Tecnología del Agua",
  robots: { index: false, follow: false },
  manifest: "/manifest.webmanifest",
  icons: { icon: "/icono-192.png", apple: "/icono-192.png" },
  appleWebApp: { capable: true, title: "Osmos", statusBarStyle: "black-translucent" },
};

export const viewport: Viewport = { width: "device-width", initialScale: 1, themeColor: "#00246A" };

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="es">
      <body className="min-h-screen antialiased">
        {/* Clave de Supabase, editable en Hostinger sin volver a publicar */}
        <Script src="/config.js" strategy="beforeInteractive" />
        {children}
        <Instalador />
      </body>
    </html>
  );
}
