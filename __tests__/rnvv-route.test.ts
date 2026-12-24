import { beforeEach, describe, expect, it, vi } from "vitest";
import { GET } from "@/app/api/villarrica/route";
import { readRNVV } from "@/lib/read-rnvv";

vi.mock("@/lib/read-rnvv", () => ({ readRNVV: vi.fn() }));
vi.mock("next/cache", () => ({ unstable_cache: (fn: unknown) => fn }));

describe("consulta compartida del Villarrica", () => {
  beforeEach(() => vi.clearAllMocks());

  it("agrupa lecturas simultáneas y devuelve el EAV de la fuente", async () => {
    const input = { eav: 3, checkedAt: new Date().toISOString(), sourceDate: "26 oct · 09:45 a. m." };
    vi.mocked(readRNVV).mockResolvedValue(input);
    const [a, b] = await Promise.all([GET(), GET()]);
    expect(readRNVV).toHaveBeenCalledTimes(1);
    expect(a.status).toBe(200);
    expect(await b.json()).toEqual(input);
  });
  it("no sirve fallos ni lecturas antiguas como si fuesen actuales", async () => {
    vi.mocked(readRNVV).mockRejectedValueOnce(new Error("Desconexión")).mockResolvedValueOnce({
      eav: 1, checkedAt: new Date(0).toISOString(), sourceDate: "26 oct · 09:45 a. m.",
    });
    for (let i = 0; i < 2; i++) {
      const res = await GET();
      expect(res.status).toBe(503);
      expect(await res.json()).toEqual({unavailable:true});
    }
  });
});
