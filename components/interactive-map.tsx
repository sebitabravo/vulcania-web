"use client";

import { useEffect, useRef, useState } from "react";
import { preconnect } from "react-dom";
import Image from "next/image";
import type * as Leaflet from "leaflet";
import { ExternalLink, MapPin, Navigation, ShieldCheck } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { APP_CONFIG } from "@/lib/app-config";
import { DEMO_PUNTOS_ENCUENTRO, DEMO_ZONAS_EXCLUSION } from "@/lib/demo-data";
import { useAlert } from "@/contexts/alert-context";
import { getAlertLevelConfig, isAlertLevel } from "@/lib/alert-levels";
import { formatLocalDateTime } from "@/lib/date-utils";
import { isSafeHttpUrl, traceabilityLabel } from "@/lib/official-sources";
import { supabase, type PuntoEncuentro } from "@/lib/supabase";

// Coordenadas de la ficha RNVV del Villarrica, independientes de las zonas de simulación.
const SUMMIT: [number, number] = [-39.4198, -71.9375];
const LOCATIONS = {
  Volcán: { center: SUMMIT, zoom: 10 },
  Pucón: { center: [-39.2833, -71.95] as [number, number], zoom: 12 },
  Villarrica: { center: [-39.2833, -72.2333] as [number, number], zoom: 11 },
  "Lican-Ray": { center: [-39.465, -72.218] as [number, number], zoom: 12 },
};

// Misma proyección Web Mercator y mismo redondeo que Leaflet. Solo se sirven
// las cuatro teselas que se ven incluso en la vista inicial de 320 px.
function SummitMap() {
  const { center: [lat, lng], zoom } = LOCATIONS.Volcán;
  const scale = 256 * 2 ** zoom;
  const x = Math.round(((lng + 180) / 360) * scale);
  const y = Math.round(((1 - Math.asinh(Math.tan(lat * Math.PI / 180)) / Math.PI) / 2) * scale);
  const col = Math.floor(x / 256);
  const row = Math.floor(y / 256);

  return (
    <div className="absolute inset-0 overflow-hidden bg-secondary" data-summit-map="">
      {[row - 1, row].flatMap((j) => [col - 1, col].map((i) => (
        <Image key={i + "-" + j} alt="" unoptimized width={256} height={256}
          src={`https://tile.openstreetmap.org/${zoom}/${i}/${j}.png`}
          loading="eager" fetchPriority={i === col && j === row ? "high" : "auto"}
          className="absolute left-1/2 top-1/2 max-w-none"
          style={{ transform: `translate(${i * 256 - x}px, ${j * 256 - y}px)` }} />
      )))}
      <a className="absolute bottom-0 right-0 bg-white px-1 text-xs text-black underline"
        href="https://www.openstreetmap.org/copyright">© OpenStreetMap contributors</a>
    </div>
  );
}

function navigationUrl(point: PuntoEncuentro): string {
  return `https://www.google.com/maps/dir/?api=1&destination=${point.latitud},${point.longitud}`;
}

export function streetViewUrl(point: PuntoEncuentro): string {
  const params = new URLSearchParams({
    api: "1",
    map_action: "pano",
    viewpoint: `${point.latitud},${point.longitud}`,
  });
  return `https://www.google.com/maps/@?${params.toString()}`;
}

function prefersReducedMotion(): boolean {
  return typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

function isValidCoordinate(latitud: number, longitud: number): boolean {
  return Number.isFinite(latitud) && Number.isFinite(longitud) && latitud >= -90 && latitud <= 90 && longitud >= -180 && longitud <= 180;
}

function tooltipText(text: string): HTMLElement {
  const element = document.createElement("span");
  element.textContent = text;
  return element;
}

export default function InteractiveMap({ publicView = false }: { publicView?: boolean }) {
  const { alerta } = useAlert();
  const mapElementRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<Leaflet.Map | null>(null);
  const layerRef = useRef<Leaflet.LayerGroup | null>(null);
  const [points, setPoints] = useState<PuntoEncuentro[]>(APP_CONFIG.demoMode && !publicView ? DEMO_PUNTOS_ENCUENTRO : []);
  const [selectedPoint, setSelectedPoint] = useState<string | null>(null);
  const [location, setLocation] = useState<keyof typeof LOCATIONS>(publicView ? "Volcán" : "Pucón");
  const [mapUnavailable, setMapUnavailable] = useState(false);
  const [tilesFailed, setTilesFailed] = useState(false);
  const [mapReady, setMapReady] = useState(false);
  const [loading, setLoading] = useState(!publicView && !APP_CONFIG.demoMode);
  const [error, setError] = useState("");
  if (publicView) preconnect("https://tile.openstreetmap.org");
  const activeLevel = !publicView && APP_CONFIG.demoMode && alerta && isAlertLevel(alerta.nivel_alerta) ? alerta.nivel_alerta : null;

  useEffect(() => {
    let mounted = true;
    const loadPoints = async () => {
      if (publicView || APP_CONFIG.demoMode) {
        if (mounted) setLoading(false);
        return;
      }
      if (!supabase) {
        if (mounted) {
          setError("Mapa demo disponible sin Supabase. Configura la base para puntos persistentes.");
          setLoading(false);
        }
        return;
      }
      const { data, error: queryError } = await supabase.from("puntos_encuentro").select("*").order("tiempo_aprox_pie");
      if (!mounted) return;
      if (queryError) setError("No pudimos cargar los puntos de encuentro.");
      else setPoints((data as PuntoEncuentro[]) || []);
      setLoading(false);
    };
    void loadPoints();

    if (publicView || APP_CONFIG.demoMode || !supabase) return () => { mounted = false; };
    const channel = supabase.channel("vulcania-meeting-points").on("postgres_changes", { event: "*", schema: "public", table: "puntos_encuentro" }, () => void loadPoints()).subscribe();
    return () => {
      mounted = false;
      void channel.unsubscribe();
    };
  }, [publicView]);

  // Los radios históricos de la demo no indican perímetros vigentes.
  const exclusionZone = activeLevel
    ? DEMO_ZONAS_EXCLUSION.find((zone) => zone.nivel_alerta === activeLevel) ?? null
    : null;

  useEffect(() => {
    let disposed = false;
    const element = mapElementRef.current;
    if (!element || mapRef.current) return;

    void import("leaflet").then((L) => {
      if (disposed || !mapElementRef.current) return;
      const initialView = publicView ? LOCATIONS.Volcán : LOCATIONS.Pucón;
      const map = L.map(mapElementRef.current, { ...initialView, scrollWheelZoom: !publicView, zoomControl: true, preferCanvas: true });
      mapRef.current = map;
      const tiles = L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
        attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
        maxZoom: 19,
        className: "map-streets",
      });
      tiles.on("loading", () => { if (!disposed) setTilesFailed(false); });
      tiles.on("tileerror", () => { if (!disposed) setTilesFailed(true); });
      tiles.addTo(map);
      const markerLayer = L.layerGroup().addTo(map);
      layerRef.current = markerLayer;
      map.whenReady(() => {
        if (!disposed) setMapReady(true);
      });

      const observer = new ResizeObserver(() => map.invalidateSize({ animate: false }));
      observer.observe(element);
      (map as Leaflet.Map & { __vulcaniaResizeObserver?: ResizeObserver }).__vulcaniaResizeObserver = observer;
    }).catch(() => {
      // Si falla el módulo ni siquiera se dispara tileerror. Mantener la salida textual.
      if (disposed) return;
      setMapReady(false);
      setMapUnavailable(true);
    });

    return () => {
      disposed = true;
      const map = mapRef.current as (Leaflet.Map & { __vulcaniaResizeObserver?: ResizeObserver }) | null;
      map?.__vulcaniaResizeObserver?.disconnect();
      map?.remove();
      mapRef.current = null;
      layerRef.current = null;
    };
    // El contenedor del mapa solo existe cuando loading=false; sin esta
    // dependencia el init corre con ref null y el mapa queda muerto.
  }, [loading, publicView, mapUnavailable]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    map.setView(LOCATIONS[location].center, LOCATIONS[location].zoom, { animate: false });
  }, [location, mapReady]);

  useEffect(() => {
    if (!mapReady || !layerRef.current) return;
    let cancelled = false;
    void import("leaflet").then((L) => {
      const layer = layerRef.current;
      if (cancelled || !layer || !mapRef.current) return;
      layer.clearLayers();

      const volcanoIcon = L.divIcon({
        className: "vulcania-marker vulcania-marker-volcano",
        html: '<span aria-hidden="true"></span>',
        iconSize: [44, 44],
        iconAnchor: [22, 22],
      });
      const zoneConfig = getAlertLevelConfig(activeLevel ?? "verde");
      if (exclusionZone && Number.isFinite(exclusionZone.radio_km) && exclusionZone.radio_km > 0) {
        L.circle(SUMMIT, {
          radius: exclusionZone.radio_km * 1_000,
          color: zoneConfig.accentColor,
          fillColor: zoneConfig.accentColor,
          fillOpacity: 0.08,
          weight: 2,
          dashArray: "6 6",
        }).addTo(layer).bindTooltip(tooltipText(`${traceabilityLabel(exclusionZone.trazabilidad)}: ${exclusionZone.radio_km} km`));
      }
      L.marker(SUMMIT, { icon: volcanoIcon, title: "Volcán Villarrica", alt: "Volcán Villarrica" }).addTo(layer).bindTooltip(tooltipText("Volcán Villarrica — monitoreo técnico"));

      points.forEach((point) => {
        if (!isValidCoordinate(point.latitud, point.longitud)) return;
        const markerIcon = L.divIcon({
          className: `vulcania-marker ${point.ocupado ? "vulcania-marker-full" : "vulcania-marker-point"}`,
          html: `<span aria-hidden="true"></span>`,
          iconSize: [44, 44],
          iconAnchor: [22, 22],
        });
        const marker = L.marker([point.latitud, point.longitud], { icon: markerIcon, title: point.nombre, alt: point.nombre });
        marker.addTo(layer);
        marker.bindTooltip(tooltipText(point.nombre));
        marker.on("click", () => setSelectedPoint(point.id));
      });
    });
    return () => { cancelled = true; };
  }, [activeLevel, exclusionZone, mapReady, points]);

  useEffect(() => {
    if (!selectedPoint || !mapRef.current) return;
    const point = points.find((item) => item.id === selectedPoint);
    if (point && isValidCoordinate(point.latitud, point.longitud)) {
      mapRef.current.setView([point.latitud, point.longitud], 14, { animate: !prefersReducedMotion() });
    }
  }, [points, selectedPoint]);

  if (loading) {
    return <div className="h-[28rem] animate-shimmer rounded-xl border border-border/70 bg-card/60" aria-label="Cargando mapa" />;
  }

  return (
    <section className="space-y-3" aria-labelledby="map-title">
      {!publicView && <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 id="map-title" className="mt-1 flex items-center gap-2 font-display text-2xl font-semibold tracking-tight">Puntos de encuentro</h2>
        </div>
        <Badge variant="outline" className="w-fit gap-1.5 border-border/80 bg-card/70 text-muted-foreground"><MapPin className="size-3.5" aria-hidden="true" /> {points.length} ubicaciones</Badge>
      </div>}

      {!publicView && APP_CONFIG.demoMode ? <p className="rounded-lg border border-primary/20 bg-primary/[0.06] p-3 text-xs leading-5 text-muted-foreground"><strong className="text-foreground">Simulación demo:</strong> los puntos son referenciales y no sustituyen el plan de evacuación local.</p> : null}
      {error ? <p role="status" className="rounded-lg border border-yellow-300/25 bg-yellow-300/[0.06] p-3 text-sm text-yellow-100">{error}</p> : null}
      {exclusionZone ? <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1 rounded-lg border border-border/70 bg-card/50 p-3 text-sm"><strong>Zona de exclusión referencial</strong><Badge variant="outline" className="border-primary/30 text-primary">{traceabilityLabel(exclusionZone.trazabilidad)}</Badge><span className="font-mono text-primary">{exclusionZone.radio_km} km</span><span className="text-muted-foreground">{exclusionZone.descripcion}</span><span className="text-xs text-muted-foreground">Fuente: {exclusionZone.fuente || "No declarada"}</span>{isSafeHttpUrl(exclusionZone.fuente_url) ? <a className="inline-flex items-center gap-1 text-xs text-primary hover:underline" href={exclusionZone.fuente_url} target="_blank" rel="noreferrer">Abrir fuente <ExternalLink className="size-3" aria-hidden="true" /></a> : null}{exclusionZone.documento ? <span className="text-xs text-muted-foreground">Documento: {exclusionZone.documento}</span> : null}{exclusionZone.fecha_fuente ? <span className="text-xs text-muted-foreground">Fecha: {formatLocalDateTime(exclusionZone.fecha_fuente)}</span> : null}</div> : null}

      {(mapUnavailable || tilesFailed) && (
        <p role="status" className="text-sm text-foreground">
          {mapUnavailable ? "No se pudo iniciar el mapa." : "Parte del mapa no se pudo cargar."}{" "}
          {publicView
            ? <a className="underline" href="https://www.openstreetmap.org/#map=10/-39.4198/-71.9375">Abrir OpenStreetMap</a>
            : <a className="underline" href="#lista-puntos">Ver lista de puntos</a>}
        </p>
      )}
      {publicView && <h2 id="map-title" className="sr-only">Mapa del volcán Villarrica</h2>}
      {!mapUnavailable && (
        <>
          <div className="flex flex-wrap gap-1.5" role="group" aria-label="Cambiar zona del mapa">
            {(Object.keys(LOCATIONS) as Array<keyof typeof LOCATIONS>).map((item) => (
              <Button key={item} type="button" size="sm" variant="secondary"
                className="h-10 grow px-2 text-xs font-semibold aria-pressed:bg-red-600 aria-pressed:text-white sm:grow-0 sm:px-5 sm:text-sm"
                aria-pressed={item === location} onClick={() => setLocation(item)}>
                {item}
              </Button>
            ))}
          </div>

          <Card className="overflow-hidden border-border bg-card">
            <div className="relative h-[clamp(18rem,46svh,31rem)] w-full bg-secondary">
              <div ref={mapElementRef} className="h-full w-full" role="application"
                aria-label={publicView ? "Mapa interactivo del volcán Villarrica y sus alrededores" : "Mapa interactivo de puntos de encuentro. Usa la lista textual para navegar con teclado."} />
              {publicView && !mapReady && <SummitMap />}
            </div>
            <CardContent className="flex flex-wrap items-center gap-x-4 gap-y-2 border-t border-border px-4 py-3 text-sm text-muted-foreground">
              <span className="inline-flex items-center gap-2"><i className="map-legend-dot map-legend-volcano" aria-hidden="true" /> Volcán monitoreado</span>
              {publicView ? <span>39,4198° S · 71,9375° O</span> : <>
              {exclusionZone && <span className="inline-flex items-center gap-2"><i className="map-legend-zone" aria-hidden="true" /> Zona de exclusión referencial</span>}
              <span className="inline-flex items-center gap-2"><i className="map-legend-dot map-legend-point" aria-hidden="true" /> Punto disponible</span>
              <span className="inline-flex items-center gap-2"><i className="map-legend-dot map-legend-full" aria-hidden="true" /> Punto lleno</span>
              <span className="ml-auto inline-flex items-center gap-1.5"><ShieldCheck className="size-3.5 text-primary" aria-hidden="true" /> Datos referenciales · verifica el estado en el encabezado</span>
              </>}
            </CardContent>
          </Card>
        </>
      )}

      {!publicView && <div>
        <div className="mb-3 flex items-center justify-between"><h3 id="lista-puntos" tabIndex={-1} className="font-display text-lg font-semibold">Lista de puntos</h3><span className="text-xs text-muted-foreground">Alternativa al mapa</span></div>
        {points.length === 0 ? <div className="rounded-xl border border-dashed border-border bg-card/40 p-10 text-center"><MapPin className="mx-auto size-8 text-muted-foreground" aria-hidden="true" /><p className="mt-3 font-display font-semibold">Sin puntos registrados</p><p className="mt-1 text-sm text-muted-foreground">Registra el primero desde el panel de operación.</p></div> : <div className="grid gap-3 md:grid-cols-2">{points.map((point) => <Card key={point.id} className={`border-border/80 bg-card/60 transition-colors ${selectedPoint === point.id ? "border-primary/60 ring-1 ring-primary/30" : ""}`}><CardContent className="p-4"><button type="button" onClick={() => setSelectedPoint(point.id)} className="w-full text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"><div className="flex items-start justify-between gap-3"><div><p className="font-semibold">{point.nombre}</p><p className="mt-1 text-sm text-muted-foreground">{point.direccion}</p></div><div className="flex flex-wrap justify-end gap-1"><Badge variant="outline" className={point.ocupado ? "border-red-300/40 bg-red-400/10 text-red-200" : "border-emerald-300/40 bg-emerald-400/10 text-emerald-200"}>{point.ocupado ? "Lleno" : "Disponible"}</Badge><Badge variant="outline" className="border-primary/30 text-primary">{traceabilityLabel(point.trazabilidad)}</Badge></div></div><div className="mt-4 grid grid-cols-3 gap-2 border-t border-border/60 pt-3 text-xs"><span><strong className="block font-mono text-foreground">{point.capacidad}</strong><span className="text-muted-foreground">capacidad</span></span><span><strong className="block font-mono text-foreground">{point.tiempo_aprox_pie} min</strong><span className="text-muted-foreground">a pie</span></span><span><strong className="block font-mono text-foreground">{point.seguridad_nivel}/5</strong><span className="text-muted-foreground">seguridad</span></span></div><div className="mt-3 border-t border-border/60 pt-3 text-xs text-muted-foreground"><p>Fuente: {point.fuente || "No declarada"}</p>{isSafeHttpUrl(point.fuente_url) ? <a className="mt-1 inline-flex items-center gap-1 text-primary hover:underline" href={point.fuente_url} target="_blank" rel="noreferrer">Abrir fuente <ExternalLink className="size-3" aria-hidden="true" /></a> : null}{point.documento ? <p className="mt-1">Documento: {point.documento}</p> : null}{point.fecha_fuente ? <p className="mt-1">Fecha: {formatLocalDateTime(point.fecha_fuente)}</p> : null}</div></button><div className="mt-3 flex flex-wrap gap-2"><Button asChild size="sm" variant="outline" className="min-h-10 flex-1" disabled={point.ocupado || !isValidCoordinate(point.latitud, point.longitud)}><a href={point.ocupado || !isValidCoordinate(point.latitud, point.longitud) ? undefined : navigationUrl(point)} target="_blank" rel="noreferrer" aria-disabled={point.ocupado || !isValidCoordinate(point.latitud, point.longitud) || undefined} tabIndex={point.ocupado || !isValidCoordinate(point.latitud, point.longitud) ? -1 : undefined}><Navigation aria-hidden="true" /> Navegar</a></Button><a href={isValidCoordinate(point.latitud, point.longitud) ? `https://www.google.com/maps/search/?api=1&query=${point.latitud},${point.longitud}` : undefined} target="_blank" rel="noreferrer" aria-disabled={!isValidCoordinate(point.latitud, point.longitud) || undefined} tabIndex={!isValidCoordinate(point.latitud, point.longitud) ? -1 : undefined} className="inline-flex min-h-10 items-center gap-1.5 rounded-md px-3 text-xs text-muted-foreground hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">Ver mapa <ExternalLink className="size-3" aria-hidden="true" /></a><a href={isValidCoordinate(point.latitud, point.longitud) ? streetViewUrl(point) : undefined} target="_blank" rel="noreferrer" aria-disabled={!isValidCoordinate(point.latitud, point.longitud) || undefined} tabIndex={!isValidCoordinate(point.latitud, point.longitud) ? -1 : undefined} aria-label={`Ver RA (Street View) de ${point.nombre}`} title="Street View" className="inline-flex min-h-10 items-center gap-1.5 rounded-md px-3 text-xs text-muted-foreground hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">Ver RA <ExternalLink className="size-3" aria-hidden="true" /></a></div></CardContent></Card>)}</div>}
      </div>}
    </section>
  );
}
