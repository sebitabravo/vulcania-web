import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { readRNVV } from "@/lib/read-rnvv";
import { RNVV } from "@/lib/rnvv";

const mocks = vi.hoisted(() => ({
  close: vi.fn(),
  visit: vi.fn(),
  url: vi.fn(),
  wait: vi.fn(),
  on: vi.fn(),
  evaluate: vi.fn(),
  timezone: vi.fn(),
}));

vi.mock("@sparticuz/chromium", () => ({
  default: { executablePath: async () => "/test/chromium", args: ["--test"] },
}));
vi.mock("puppeteer-core", () => ({
  default: {
    launch: async () => ({
      close: mocks.close,
      newPage: async () => ({
        setRequestInterception: vi.fn(),
        emulateTimezone: mocks.timezone,
        goto: mocks.visit,
        url: mocks.url,
        waitForSelector: mocks.wait,
        $$eval: mocks.evaluate,
        on: mocks.on,
      }),
    }),
  },
}));

describe("lector público", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    mocks.visit.mockResolvedValue({ ok: () => true });
    mocks.url.mockReturnValue(RNVV.states);
    mocks.evaluate.mockImplementation((_selector, extract) => extract([{
      innerText: "EAV #2\nVolcán Villarrica\nActualizado: 2 mar · 01:13 p. m.",
    }]));
  });
  afterEach(() => vi.unstubAllEnvs());

  it("lee únicamente la ficha de Villarrica en la zona horaria de Chile", async () => {
    await expect(readRNVV()).resolves.toMatchObject({eav: 2});
    expect(mocks.visit).toHaveBeenCalledWith(RNVV.states, expect.anything());
    expect(mocks.wait).toHaveBeenCalledWith('a[href="/volcanes/villarrica"]', expect.anything());
    expect(mocks.timezone).toHaveBeenCalledWith("America/Santiago");
    expect(mocks.close).toHaveBeenCalledTimes(1);
  });
  it("descarta redirecciones y cierra el navegador si el sitio falla", async () => {
    vi.stubEnv("CHROME_EXECUTABLE_PATH", "/test/local");
    mocks.url.mockReturnValueOnce(RNVV.profile);
    await expect(readRNVV()).resolves.toBeNull();
    mocks.wait.mockRejectedValue(new Error("Falta la ficha"));
    await expect(readRNVV()).rejects.toThrow("Falta la ficha");
    expect(mocks.close).toHaveBeenCalledTimes(2);
  });
  it.each([
    [RNVV.states, "GET", "document", true],
    ["https://rnvv.sernageomin.cl/assets/index.js", "GET", "script", true],
    ["https://rnvv-backend.sernageomin.cl:8443/api/volcanes", "OPTIONS", "preflight", true],
    ["https://rnvv-backend.sernageomin.cl:8443/api/volcanes", "GET", "xhr", true],
    ["https://otra.example/medicion.js", "GET", "script", false],
    [RNVV.states, "POST", "document", false],
  ])("restringe el origen y el método de %s", async (url, method, type, allowed) => {
    await readRNVV();
    const [, intercept] = mocks.on.mock.calls[0];
    const next = vi.fn().mockResolvedValue(undefined);
    const abort = vi.fn().mockResolvedValue(undefined);
    intercept({url: () => url, method: () => method, resourceType: () => type, continue: next, abort});
    expect(next).toHaveBeenCalledTimes(allowed ? 1 : 0);
    expect(abort).toHaveBeenCalledTimes(allowed ? 0 : 1);
  });
});
