import { unstable_cache } from "next/cache";
import { readRNVV } from "@/lib/read-rnvv";
import { isCurrentReading } from "@/lib/rnvv";

export const runtime = "nodejs";
export const maxDuration = 45;
export const preferredRegion = "gru1";

const INTERVAL_SECONDS = 300;
let inFlight: ReturnType<typeof readRNVV> | undefined;

function readInterval(interval: number) {
  // Next.js puede devolver una entrada vencida mientras la revalida. Una clave
  // por intervalo obliga a esperar la primera lectura tras una pausa larga.
  // Solo el reloj del servidor determina la clave, nunca la URL del visitante.
  const shared = unstable_cache(readRNVV, ["rnvv-villarrica-v2", String(interval)], {
    revalidate: INTERVAL_SECONDS,
  });
  return shared().catch(() => null).finally(() => { inFlight = undefined; });
}

export async function GET() {
  const interval = Math.floor(Date.now() / (INTERVAL_SECONDS * 1000));
  const reading = await (inFlight ??= readInterval(interval));
  const available = isCurrentReading(reading);
  const remaining = (interval + 1) * INTERVAL_SECONDS - Math.floor(Date.now() / 1000);
  const ttl = Math.max(1, Math.min(available ? 120 : 60, remaining));
  return Response.json(available ? reading : { unavailable: true }, {
    status: available ? 200 : 503,
    headers: {
      "Cache-Control": "no-store",
      "Vercel-CDN-Cache-Control": `public, s-maxage=${ttl}`,
    },
  });
}
