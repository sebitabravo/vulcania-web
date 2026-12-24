import { unstable_cache } from "next/cache";
import { readRNVV } from "@/lib/read-rnvv";
import { isCurrentReading } from "@/lib/rnvv";

export const runtime = "nodejs";
export const maxDuration = 45;
export const preferredRegion = "gru1";

// Una sola clave compartida aunque cambie la URL de la petición entrante.
// El CDN sirve también las respuestas de error por un intervalo breve.
const cachedReading = unstable_cache(readRNVV, ["rnvv-villarrica-v1"], { revalidate: 300 });
let inFlight: ReturnType<typeof cachedReading> | undefined;

export async function GET() {
  const reading = await (inFlight ??= cachedReading()
    .catch(() => null)
    .finally(() => { inFlight = undefined; }));
  const available = isCurrentReading(reading);
  return Response.json(available ? reading : { unavailable: true }, {
    status: available ? 200 : 503,
    headers: {
      "Cache-Control": "no-store",
      "Vercel-CDN-Cache-Control": available ? "public, s-maxage=120" : "public, s-maxage=60",
    },
  });
}
