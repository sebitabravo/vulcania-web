import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { GET } from "@/app/api/villarrica/route";
import { readRNVV } from "@/lib/read-rnvv";
import type { Reading } from "@/lib/rnvv";

// El primer acceso a una clave ya usada puede recibir la versión anterior
// mientras Next.js la revalida. Se simula ese primer acceso después de una pausa.
const cache = vi.hoisted(() => new Map<string, Reading | null>());
vi.mock("@/lib/read-rnvv", () => ({ readRNVV: vi.fn() }));
vi.mock("next/cache", () => ({
  unstable_cache: (fn: typeof readRNVV, keys: string[]) => async () => {
    const key = JSON.stringify(keys);
    if (cache.has(key)) return cache.get(key);
    const value = await fn();
    cache.set(key, value);
    return value;
  },
}));

describe("consulta compartida del Villarrica", () => {
  beforeEach(() => {
    cache.clear();
    vi.resetAllMocks();
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-12-24T13:00:05Z"));
  });
  afterEach(() => vi.useRealTimers());

  const sample = (eav: number) => ({
    eav, checkedAt: new Date().toISOString(), sourceDate: "26 oct · 09:45 a. m.",
  });

  it("agrupa lecturas simultáneas y reutiliza una ficha durante el intervalo", async () => {
    const input = sample(3);
    vi.mocked(readRNVV).mockResolvedValue(input);
    const [a, b] = await Promise.all([GET(), GET()]);
    expect(a.status).toBe(200);
    expect(await b.json()).toEqual(input);
    vi.advanceTimersByTime(294_000);
    const last = await GET();
    expect(await last.json()).toEqual(input);
    expect(readRNVV).toHaveBeenCalledTimes(1);
    expect(last.headers.get("Vercel-CDN-Cache-Control")).toBe("public, s-maxage=1");
  });

  it("espera una ficha nueva en la primera visita después de media hora sin tráfico", async () => {
    vi.mocked(readRNVV).mockResolvedValueOnce(sample(1));
    expect((await GET()).status).toBe(200);
    vi.advanceTimersByTime(1_800_000);
    const next = sample(2);
    vi.mocked(readRNVV).mockResolvedValueOnce(next);
    const response = await GET();
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual(next);
    expect(readRNVV).toHaveBeenCalledTimes(2);
  });

  it("no sirve fallos ni lecturas antiguas como si fuesen actuales", async () => {
    vi.mocked(readRNVV).mockRejectedValueOnce(new Error("Desconexión")).mockResolvedValueOnce({
      ...sample(1), checkedAt: new Date(0).toISOString(),
    });
    for (let i = 0; i < 2; i++) {
      const res = await GET();
      expect(res.status).toBe(503);
      expect(await res.json()).toEqual({unavailable:true});
    }
  });
});
