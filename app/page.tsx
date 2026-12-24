"use client";

import { useState } from "react";
import dynamic from "next/dynamic";
import {
  LogOut,
  Map,
  MessageCircle,
  Mountain,
  Settings2,
  Users,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useAuth } from "@/contexts/auth-context";
import { useAdminPanel } from "@/hooks/use-admin-panel";
import Brand from "@/components/brand";
import LoginScreen from "@/components/login-screen";
import VolcanoStatusHeader from "@/components/volcano-status-header";
import ThemeToggle from "@/components/theme-toggle";
import NotificationToggle from "@/components/notification-toggle";
import VolcanoFacts from "@/components/volcano-facts";
import { APP_CONFIG } from "@/lib/app-config";
import LegalLinks from "@/components/legal-links";
import SmsAlertConsent from "@/components/sms-alert-consent";

const MapComponent = dynamic(() => import("@/components/map-component"), {
  ssr: false,
  loading: () => <PanelLoading label="Cargando cartografía…" />,
});
const CommunityPanel = dynamic(() => import("@/components/community-panel"), {
  ssr: false,
  loading: () => <PanelLoading label="Cargando reportes…" />,
});
const ChatComponent = dynamic(() => import("@/components/chat-component"), {
  ssr: false,
  loading: () => <PanelLoading label="Cargando coordinación…" />,
});
const AdminPanel = dynamic(() => import("@/components/admin-panel"), {
  ssr: false,
});

function PanelLoading({ label }: { label: string }) {
  return (
    <div className="flex min-h-28 items-center justify-center rounded-xl border border-border/70 bg-card/50 p-8 text-sm text-muted-foreground" role="status">
      {label}
    </div>
  );
}

export default function VulcaniaApp() {
  const { usuario, logout, loading } = useAuth();
  const [activeTab, setActiveTab] = useState("mapa");
  const canManage = Boolean(
    APP_CONFIG.enableAdminPanel &&
      usuario &&
      (APP_CONFIG.demoMode || usuario.rol === "operator" || usuario.rol === "admin")
  );
  const { showAdminPanel, openAdminPanel, closeAdminPanel } = useAdminPanel(canManage);

  if (loading) {
    return (
      <div className="min-h-screen bg-background text-foreground">
        <VolcanoStatusHeader />
        <main className="flex min-h-[calc(100vh-13rem)] items-center justify-center px-4">
          <div className="text-center">
            <div className="mx-auto flex size-12 items-center justify-center rounded-2xl border border-primary/30 bg-primary/10 text-primary">
              <Mountain className="size-6" aria-hidden="true" />
            </div>
            <p className="mt-4 font-display text-lg font-semibold">Cargando Vulcania</p>
            <p className="mt-1 text-sm text-muted-foreground">Restaurando tu sesión…</p>
          </div>
        </main>
      </div>
    );
  }

  if (!usuario) return <LoginScreen />;

  return (
    <div className="min-h-screen bg-background text-foreground">
      <header className="sticky top-0 z-30 border-b border-border/70 bg-card">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-1 px-4 py-3 sm:px-6 lg:px-8">
          <Brand />
          <h1 className="sr-only">Comunidad de Vulcania</h1>
          <div className="flex items-center gap-1 sm:gap-2">
            {canManage ? (
              <Button type="button" variant="outline" size="sm" onClick={openAdminPanel} className="inline-flex">
                <Settings2 aria-hidden="true" /> <span className="sr-only sm:not-sr-only">Operador</span>
              </Button>
            ) : null}
            <ThemeToggle />
            <NotificationToggle />
            <div className="hidden items-center gap-2 border-l border-border/70 pl-3 sm:flex">
              <span className="max-w-28 truncate text-sm text-muted-foreground">{usuario.nombre}</span>
            </div>
            <Button type="button" variant="ghost" size="icon" onClick={() => void logout()} aria-label="Cerrar sesión" className="text-muted-foreground hover:text-foreground">
              <LogOut aria-hidden="true" />
            </Button>
          </div>
        </div>
      </header>

      <VolcanoStatusHeader />
      <main className="mx-auto max-w-7xl px-4 py-4 sm:px-6 lg:px-8">
        <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
          <TabsList className="grid h-auto w-full grid-cols-3 gap-1 rounded-lg border border-border bg-card p-1">
            <TabsTrigger value="mapa" className="data-[state=active]:bg-red-600 min-h-11 min-w-0 gap-2 px-1 text-sm data-[state=active]:text-white sm:text-base">
              <Map aria-hidden="true" /> <span>Mapa</span>
            </TabsTrigger>
            <TabsTrigger value="comunidad" className="data-[state=active]:bg-blue-600 min-h-11 min-w-0 gap-2 px-1 text-sm data-[state=active]:text-white sm:text-base">
              <Users aria-hidden="true" className="hidden sm:block" /> <span>Comunidad</span>
            </TabsTrigger>
            <TabsTrigger value="chat" className="data-[state=active]:bg-green-700 min-h-11 min-w-0 gap-2 px-1 text-sm data-[state=active]:text-white sm:text-base">
              <MessageCircle aria-hidden="true" /> <span>Chat</span>
            </TabsTrigger>
          </TabsList>

          <div className="mt-6">
            <TabsContent value="mapa" className="mt-0"><MapComponent /></TabsContent>
            <TabsContent value="comunidad" className="mt-0"><CommunityPanel /></TabsContent>
            <TabsContent value="chat" className="mt-0"><ChatComponent /></TabsContent>
          </div>
        </Tabs>
        <div className="mt-5"><SmsAlertConsent /></div>
        <details className="mt-4">
          <summary className="cursor-pointer py-2">Ficha geológica del Villarrica</summary>
          <VolcanoFacts />
        </details>
      </main>

      <footer className="border-t border-border/70">
        <div className="mx-auto flex max-w-7xl flex-col gap-2 px-4 py-5 text-xs text-muted-foreground sm:flex-row sm:items-center sm:justify-between sm:px-6 lg:px-8">
          <span>{APP_CONFIG.demoMode ? "Vulcania · simulación comunitaria para portfolio" : "Vulcania · monitor comunitario"}</span>
          <div className="flex flex-wrap items-center gap-4"><span>Contrasta siempre con SERNAGEOMIN y SENAPRED.</span><LegalLinks /></div>
        </div>
      </footer>

      {showAdminPanel ? (
        <AdminPanel onClose={closeAdminPanel} />
      ) : null}
    </div>
  );
}
