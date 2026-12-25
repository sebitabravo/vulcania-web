"use client";

import type { FormEvent } from "react";
import { useState } from "react";
import { ArrowLeft, ArrowRight, Phone, ShieldCheck } from "lucide-react";
import Brand from "@/components/brand";
import ThemeToggle from "@/components/theme-toggle";
import InteractiveMap from "@/components/interactive-map";
import VolcanoStatusHeader from "@/components/volcano-status-header";
import VolcanoFacts from "@/components/volcano-facts";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { useAuth } from "@/contexts/auth-context";
import { APP_CONFIG } from "@/lib/app-config";
import { formatTelefonoInput, isValidChileanMobile } from "@/lib/phone-utils";
import LegalLinks from "@/components/legal-links";
import { TERMS_VERSION } from "@/lib/legal";

export default function LoginScreen({ restoringSession = false }: { restoringSession?: boolean }) {
  return (
    <div className="min-h-screen bg-background text-foreground">
      <header className="border-b border-border bg-card">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-1 px-4 py-3 sm:px-6 lg:px-8">
          <Brand />
          <div className="flex items-center gap-2">
            <ThemeToggle />
            <a href="#acceso" className="rounded-md border border-input px-3 py-2 text-sm font-medium hover:bg-muted lg:hidden">Ingresar</a>
          </div>
        </div>
      </header>
      <main>
        <VolcanoStatusHeader />
        <div className="mx-auto grid max-w-7xl items-start gap-6 px-4 py-5 sm:px-6 lg:grid-cols-[minmax(0,1fr)_24rem] lg:px-8 lg:py-7">
          <div className="min-w-0">
            <InteractiveMap publicView />
            <details className="mt-4">
              <summary className="cursor-pointer py-2 font-medium">Ficha geológica del Villarrica</summary>
              <VolcanoFacts />
            </details>
          </div>
          {restoringSession ? (
            <Card id="acceso" role="status" tabIndex={-1} className="scroll-mt-4 p-6">
              <p className="font-display text-lg font-semibold">Cargando Vulcania</p>
              <p className="mt-1 text-sm text-muted-foreground">Restaurando tu sesión…</p>
            </Card>
          ) : (
            <AccessCard />
          )}
        </div>
      </main>
      <footer className="mx-auto max-w-7xl border-t border-border px-4 py-4 text-sm text-muted-foreground sm:px-6 lg:px-8">
        Vulcania es un proyecto comunitario. Ante una emergencia, sigue las indicaciones de SENAPRED y del SAE.
      </footer>
    </div>
  );
}

function AccessCard() {
  const [telefono, setTelefono] = useState("+56 9 ");
  const [codigo, setCodigo] = useState("");
  const [stage, setStage] = useState<"phone" | "code">("phone");
  const [loading, setLoading] = useState(false);
  const [localError, setLocalError] = useState("");
  const [acceptedTerms, setAcceptedTerms] = useState(false);
  const [declaredAdult, setDeclaredAdult] = useState(false);
  const [communityNameConsent, setCommunityNameConsent] = useState(false);
  const [smsAlertsConsent, setSmsAlertsConsent] = useState(false);
  const { login, verifyOtp, pendingPhone, authError, clearPendingOtp } = useAuth();
  const isDemo = Boolean(APP_CONFIG.demoMode);

  const handlePhoneSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setLocalError("");
    const validation = isValidChileanMobile(telefono);
    if (!validation.valid) {
      setLocalError(validation.message ?? "Ingresa un número móvil chileno válido.");
      return;
    }

    if (!isDemo && (!acceptedTerms || !declaredAdult)) {
      setLocalError("Acepta los términos, la política de privacidad y declara que eres mayor de 18 años para continuar.");
      return;
    }

    setLoading(true);
    const success = isDemo
      ? await login(telefono)
      : await login(telefono, {
          auth: true,
          communityName: communityNameConsent,
          smsAlerts: smsAlertsConsent,
          adult: true,
          termsVersion: TERMS_VERSION,
        });
    if (success && !isDemo) setStage("code");
    setLoading(false);
  };

  const handleCodeSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setLocalError("");
    setLoading(true);
    await verifyOtp(codigo);
    setLoading(false);
  };

  const resetOtp = () => {
    clearPendingOtp();
    setCodigo("");
    setStage("phone");
  };

  const errorMessage = localError || authError;

  return (
    <Card id="acceso" tabIndex={-1} className="scroll-mt-4 border-border bg-card">
        <CardHeader className="p-5 pb-4 sm:p-6 sm:pb-4">
          <CardTitle className="text-xl font-bold">
            {stage === "code" ? "Verifica tu teléfono" : isDemo ? "Acceso de demostración" : "Acceso a la comunidad"}
          </CardTitle>
          <CardDescription className="leading-5">
            {stage === "code"
              ? `Enviamos un código de 6 dígitos a ${pendingPhone || telefono}.`
              : isDemo ? "Demostración local. Los datos son simulados y no se envían SMS."
              : "Recibe un código por SMS para participar en el chat y publicar reportes."}
          </CardDescription>
        </CardHeader>
        <CardContent className="p-5 pt-0 sm:p-6 sm:pt-0">
        {stage === "phone" ? (
          <form onSubmit={handlePhoneSubmit} className="space-y-4">
            <div className="space-y-2">
              <label htmlFor="telefono" className="text-sm font-medium text-foreground">Número móvil chileno</label>
              <div className="relative">
                <Phone className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
                <Input
                  id="telefono"
                  type="tel"
                  inputMode="tel"
                  placeholder="+56 9 1234 5678"
                  value={telefono}
                  onChange={(event) => {
                    setTelefono(formatTelefonoInput(event.target.value, telefono));
                    setLocalError("");
                  }}
                  className="h-12 bg-secondary pl-10 text-base"
                  disabled={loading}
                  required
                  autoComplete="tel"
                  aria-describedby="telefono-help"
                />
              </div>
              <p id="telefono-help" className="text-sm leading-5 text-muted-foreground">
                Escribe los ocho dígitos después del 9.
              </p>
            </div>

            {!isDemo ? (
              <fieldset className="space-y-3">
                <legend className="sr-only">Consentimiento de acceso</legend>
                <label className="flex items-start gap-3 text-sm leading-5 text-muted-foreground">
                  <input type="checkbox" checked={acceptedTerms} onChange={(event) => setAcceptedTerms(event.target.checked)} className="mt-1 size-4 accent-primary" />
                  <span>Acepto los <a href="/terminos" className="text-primary underline">Términos de uso</a> y la <a href="/privacidad" className="text-primary underline">Política de privacidad</a>.</span>
                </label>
                <label className="flex items-start gap-3 text-sm leading-5 text-muted-foreground">
                  <input type="checkbox" checked={declaredAdult} onChange={(event) => setDeclaredAdult(event.target.checked)} className="mt-1 size-4 accent-primary" />
                  <span>Declaro que tengo 18 años o más y que no registraré datos de menores.</span>
                </label>
                <label className="flex items-start gap-3 text-sm leading-5 text-muted-foreground">
                  <input type="checkbox" checked={communityNameConsent} onChange={(event) => setCommunityNameConsent(event.target.checked)} className="mt-1 size-4 accent-primary" />
                  <span>Mostrar mi nombre en las publicaciones (opcional y revocable).</span>
                </label>
                {APP_CONFIG.smsAlertsEnabled ? (
              <label className="flex items-start gap-3 text-sm leading-5 text-muted-foreground">
                  <input type="checkbox" checked={smsAlertsConsent} onChange={(event) => setSmsAlertsConsent(event.target.checked)} className="mt-1 size-4 accent-primary" />
                  <span>Recibir alertas por SMS (opcional, con baja disponible).</span>
                </label>
              ) : null}
              </fieldset>
            ) : null}

            {errorMessage ? <p role="alert" className="rounded-lg border border-red-400/30 bg-red-400/10 p-3 text-sm leading-6 text-red-700 dark:text-red-200">{errorMessage}</p> : null}

            <Button type="submit" disabled={loading} size="lg" className="h-12 w-full bg-red-600 text-base font-semibold text-white hover:bg-red-700">
              {loading ? "Validando…" : isDemo ? "Entrar al monitor demo" : "Enviar código por SMS"}
              {!loading ? <ArrowRight aria-hidden="true" /> : null}
            </Button>

            {isDemo ? (
              <div className="rounded-lg border border-primary/20 bg-primary/[0.06] p-3 text-sm leading-5 text-muted-foreground">
                Usa un número de prueba, por ejemplo +56 9 1234 5678. Los cambios duran hasta cerrar la pestaña.
              </div>
            ) : null}
          </form>
        ) : (
          <form onSubmit={handleCodeSubmit} className="space-y-4">
            <div className="space-y-2">
              <label htmlFor="codigo-otp" className="text-sm font-medium text-foreground">Código de verificación</label>
              <Input
                id="codigo-otp"
                type="text"
                inputMode="numeric"
                autoComplete="one-time-code"
                pattern="[0-9]{6}"
                maxLength={6}
                value={codigo}
                onChange={(event) => setCodigo(event.target.value.replace(/\D/g, "").slice(0, 6))}
                className="h-12 text-center font-mono text-xl tracking-[0.45em]"
                disabled={loading}
                required
                aria-describedby="codigo-help"
              />
              <p id="codigo-help" className="text-sm leading-5 text-muted-foreground">Ingresa el código que recibiste por SMS.</p>
            </div>
            {errorMessage ? <p role="alert" className="rounded-lg border border-red-400/30 bg-red-400/10 p-3 text-sm leading-6 text-red-700 dark:text-red-200">{errorMessage}</p> : null}
            <Button type="submit" disabled={loading || codigo.length !== 6} size="lg" className="h-12 w-full bg-red-600 text-base font-semibold text-white hover:bg-red-700">
              {loading ? "Verificando…" : "Verificar y entrar"}
              {!loading ? <ShieldCheck aria-hidden="true" /> : null}
            </Button>
            <Button type="button" variant="ghost" onClick={resetOtp} disabled={loading} className="w-full text-muted-foreground">
              <ArrowLeft aria-hidden="true" /> Cambiar número
            </Button>
          </form>
        )}

        <div className="mt-4 text-sm text-muted-foreground"><LegalLinks /></div>
      </CardContent>
    </Card>
  );
}
