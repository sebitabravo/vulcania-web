"use client";

import { useEffect, useState } from "react";
import { AlertCircle, Clock3, Database, ExternalLink } from "lucide-react";
import { AlertLevelBadge } from "@/components/alert-level-badge";
import { Badge } from "@/components/ui/badge";
import RnvvStatus from "@/components/rnvv-status";
import { useAlert } from "@/contexts/alert-context";
import { APP_CONFIG } from "@/lib/app-config";
import { formatFreshness, formatLocalDateTime, isStale, isVerificationStale } from "@/lib/date-utils";
import { getAlertLevelConfig } from "@/lib/alert-levels";
import { OFFICIAL_DISCLAIMER, OFFICIAL_SOURCES, isSafeHttpUrl } from "@/lib/official-sources";

export default function VolcanoStatusHeader() {
  const { alerta, loading, hasError, realtimeStatus } = useAlert();
  const [, setClock] = useState(0);

  useEffect(() => {
    const freshnessTimer = window.setInterval(() => setClock((value) => value + 1), 60_000);
    return () => window.clearInterval(freshnessTimer);
  }, []);

  if (!APP_CONFIG.demoMode) {
    // Los registros de los operadores son independientes del EAV nacional.
    // Un registro de instalación antiguo nunca se promociona a estado actual.
    return (
      <>
        <RnvvStatus />
        {alerta && !isStale(alerta.ultima_actualizacion) ? (
          <aside aria-label="Aviso de la comunidad" className="mx-auto max-w-7xl space-y-1 px-4 py-3 text-sm sm:px-6 lg:px-8">
            <strong>{alerta.es_simulacion ? "Simulación de instalación" : "Aviso del operador local"}</strong>
            <p>{alerta.descripcion}</p>
            <p className="text-muted-foreground">{alerta.fuente} · {formatLocalDateTime(alerta.ultima_actualizacion)}</p>
            {hasError && <p>Última lectura disponible. La actualización local falló.</p>}
            {realtimeStatus && realtimeStatus !== "subscribed" && <p>Canal en tiempo real no confirmado. Nuevo intento cada 30 s.</p>}
          </aside>
        ) : null}
      </>
    );
  }

  if (loading) {
    return (
      <section className="border-y border-border/70 bg-card/70" aria-label="Cargando estado del volcán">
        <div className="mx-auto max-w-7xl px-4 py-5 sm:px-6 lg:px-8">
          <div className="h-36 animate-shimmer rounded-xl bg-muted/60" />
        </div>
      </section>
    );
  }

  if (!alerta) {
    return (
      <section className="border-y border-border/70 bg-card/70" aria-live="polite">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center gap-3 px-4 py-5 text-sm text-muted-foreground sm:px-6 lg:px-8">
          <AlertCircle className="size-5 text-yellow-300" aria-hidden="true" />
          <span>No pudimos actualizar el estado. Revisa los canales oficiales antes de actuar.</span>
          <span className="text-yellow-200">Sin datos oficiales disponibles.</span>
          <div className="flex flex-wrap gap-3 text-xs">
            <a className="inline-flex items-center gap-1 text-primary hover:underline" href={OFFICIAL_SOURCES.sernageominAlerts.url} target="_blank" rel="noreferrer">SERNAGEOMIN <ExternalLink className="size-3" aria-hidden="true" /></a>
            <a className="inline-flex items-center gap-1 text-primary hover:underline" href={OFFICIAL_SOURCES.senapredVillarrica.url} target="_blank" rel="noreferrer">SENAPRED / SAE <ExternalLink className="size-3" aria-hidden="true" /></a>
          </div>
        </div>
      </section>
    );
  }

  const config = getAlertLevelConfig(alerta.nivel_alerta);
  const LevelIcon = config.icon;
  const stale = isStale(alerta.ultima_actualizacion);
  const verificationDate = alerta.fecha_verificacion || alerta.ultima_actualizacion;
  const verificationStale = isVerificationStale(verificationDate);
  const volcanoName = alerta.informacion_volcan?.nombre || APP_CONFIG.defaultVolcanoName || "Villarrica";

  return (
    <section
      className={`border-y border-border/70 ${config.panelClass}`}
      aria-live="polite"
      aria-label={`Estado del ${volcanoName}: ${config.label}`}
    >
      <div className="mx-auto max-w-7xl px-4 py-4 sm:px-6 lg:px-8">
        <div className="flex flex-wrap items-center gap-3">
          <LevelIcon className={config.iconClass} aria-hidden="true" />
          <h2 className="text-xl font-bold">Volcán {volcanoName}</h2>
          <Badge variant="outline" className="text-foreground">Simulación demo</Badge>
          <AlertLevelBadge level={alerta.nivel_alerta} />
        </div>
        <p className="mt-2 text-sm">{alerta.descripcion || config.description}</p>
        <details className="mt-1 text-sm text-muted-foreground">
          <summary className="cursor-pointer py-1">Fuente y recomendaciones de la simulación</summary>
          <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground">
            <span className="inline-flex items-center gap-1.5">
              <Clock3 className="size-3.5" aria-hidden="true" />
              {formatFreshness(alerta.ultima_actualizacion)} · {formatLocalDateTime(alerta.ultima_actualizacion)} hora Chile
            </span>
            <span className="inline-flex items-center gap-1.5">
              <Database className="size-3.5" aria-hidden="true" />
              Fuente: {alerta.fuente || "Fuente no declarada"}
            </span>
            {alerta.referencia ? <span>Referencia: {alerta.referencia}</span> : null}
            <span>Verificación: {verificationDate ? formatLocalDateTime(verificationDate) : "no disponible"}</span>
            {isSafeHttpUrl(alerta.fuente_url) ? <a className="inline-flex items-center gap-1 text-primary hover:underline" href={alerta.fuente_url} target="_blank" rel="noreferrer">Abrir fuente <ExternalLink className="size-3" aria-hidden="true" /></a> : null}
            {stale ? <span className="text-yellow-200">Información posiblemente desactualizada</span> : null}
            {verificationStale ? <span className="text-yellow-200">Estado no verificado en los últimos 7 días</span> : null}
            {hasError ? <span className="text-yellow-200">Última lectura disponible; no pudimos actualizar ahora.</span> : null}
          </div>
          <p className="my-3"><strong>Qué hacer ahora</strong> · {config.action}</p>
          <p>{OFFICIAL_DISCLAIMER}</p>
        </details>
      </div>
    </section>
  );
}
