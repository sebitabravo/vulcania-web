import type React from "react";
import type { Metadata } from "next";
import "leaflet/dist/leaflet.css";
import "./globals.css";
import { AuthProvider } from "@/contexts/auth-context";
import { AlertProvider } from "@/contexts/alert-context";
import EmergencyModal from "@/components/emergency-modal";

export const metadata: Metadata = {
  title: "Vulcania · Centro de monitoreo volcánico",
  description: "Estado volcánico, puntos de encuentro y coordinación comunitaria para Villarrica.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html className="dark" lang="es" suppressHydrationWarning>
      <body className="font-body">
        <AlertProvider>
          <AuthProvider>
            {children}
            <EmergencyModal />
          </AuthProvider>
        </AlertProvider>
      </body>
    </html>
  );
}
