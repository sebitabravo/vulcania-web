"use client";

import { useEffect, useState } from "react";
import { preload } from "react-dom";
import { ExternalLink } from "lucide-react";
import { formatLocalDateTime } from "@/lib/date-utils";
import { isCurrentReading, MAX_READING_AGE, RNVV, type Reading } from "@/lib/rnvv";
import { OFFICIAL_SOURCES } from "@/lib/official-sources";

const READING_URL = "/api/villarrica";

export default function RnvvStatus() {
  // La ficha puede tardar en responder. Iniciar la consulta en paralelo a la hidratación.
  preload(READING_URL, { as: "fetch", crossOrigin: "anonymous" });
  const [reading, setReading] = useState<Reading | null>();
  useEffect(() => {
    let disposed = false;
    let poll: ReturnType<typeof setTimeout>;
    let expire: ReturnType<typeof setTimeout>;
    let request: AbortController | undefined;

    async function update() {
      if (document.hidden || request) return;
      request = new AbortController();
      const timeout = setTimeout(() => request?.abort(), 40_000);
      try {
        const response = await fetch(READING_URL, { signal: request.signal });
        const value: unknown = response.ok ? await response.json() : null;
        if (disposed) return;
        clearTimeout(expire);
        if (isCurrentReading(value)) {
          setReading(value);
          expire = setTimeout(() => setReading(null), Date.parse(value.checkedAt) + MAX_READING_AGE - Date.now());
        } else setReading(null);
      } catch {
        if (!disposed) setReading(null);
      } finally {
        clearTimeout(timeout);
        request = undefined;
        if (!disposed) poll = setTimeout(update, 300_000);
      }
    }
    function onVisibility() {
      clearTimeout(poll);
      if (!document.hidden) {
        setReading(previous => isCurrentReading(previous) ? previous : null);
        void update();
      }
    }
    void update();
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      disposed = true;
      request?.abort();
      clearTimeout(expire);
      clearTimeout(poll);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, []);

  return (
    <section aria-labelledby="volcano-name" className="border-b border-border bg-background">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-5 sm:px-6 lg:px-8 lg:py-7">
        <div>
          <h1 id="volcano-name" className="text-3xl font-bold tracking-tight sm:text-4xl">
            Volcán <span className="text-red-700 dark:text-red-500">Villarrica</span>
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            <a href={RNVV.profile} className="hover:underline">La Araucanía · 2.847 m s. n. m.</a>
          </p>
        </div>
        <div aria-live="polite" aria-atomic="true" className="flex flex-wrap items-center gap-x-5 gap-y-1.5">
          {reading ? (
            <>
              <div>
                <p className="text-sm text-muted-foreground">Estado de actividad volcánica</p>
                <strong className="text-2xl tabular-nums">EAV {reading.eav} <span className="text-base font-normal text-muted-foreground">de 5</span></strong>
              </div>
              <div className="text-sm leading-6">
                <a href={RNVV.states} className="inline-flex items-center gap-1 text-primary underline underline-offset-4">
                  SERNAGEOMIN · RNVV <ExternalLink className="size-3.5" aria-hidden="true" />
                </a>
                <p>Fecha de la ficha · {reading.sourceDate}</p>
                <p className="text-xs text-muted-foreground">Consulta · <time dateTime={reading.checkedAt}>{formatLocalDateTime(reading.checkedAt)}</time> (Chile)</p>
              </div>
            </>
          ) : (
            <div className="text-sm leading-6">
              <p>{reading === undefined ? "Consultando el estado técnico…" : "Estado técnico sin confirmar."}</p>
              <a className="text-primary underline underline-offset-4" href={RNVV.states}>Consultar la ficha en SERNAGEOMIN</a>
            </div>
          )}
        </div>
      </div>
      <div className="border-t border-border bg-card">
        <div className="mx-auto flex max-w-7xl flex-wrap justify-between gap-x-6 gap-y-1 px-4 py-2.5 text-sm sm:px-6 lg:px-8">
          <span>El EAV describe la actividad del volcán. Las alertas territoriales las emite <a href={OFFICIAL_SOURCES.senapredVillarrica.url} className="underline underline-offset-2">SENAPRED</a>.</span>
          <a href={RNVV.instruments} className="inline-flex items-center gap-1 font-medium text-primary hover:underline">
            Cámaras y sismograma <ExternalLink className="size-3.5" aria-hidden="true" />
          </a>
        </div>
      </div>
    </section>
  );
}
