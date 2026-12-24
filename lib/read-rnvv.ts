import puppeteer from "puppeteer-core";
import { parseVillarrica, RNVV } from "./rnvv";

// Solo se lee la ficha pública renderizada por la RNVV. No se extraen claves,
// se crean sesiones ni se depende del contrato de su API privada.
export async function readRNVV() {
  const localPath = process.env.CHROME_EXECUTABLE_PATH;
  const chromium = localPath ? null : (await import("@sparticuz/chromium")).default;
  const browser = await puppeteer.launch({
    executablePath: localPath ?? await chromium!.executablePath(),
    args: chromium?.args,
    headless: chromium ? "shell" : true,
    timeout: 12_000,
    protocolTimeout: 15_000,
    env: {
      HOME: process.env.HOME,
      PATH: process.env.PATH,
      LD_LIBRARY_PATH: process.env.LD_LIBRARY_PATH,
      FONTCONFIG_PATH: process.env.FONTCONFIG_PATH,
      TZ: "America/Santiago",
    },
  });
  try {
    const page = await browser.newPage();
    await page.emulateTimezone("America/Santiago");
    await page.setRequestInterception(true);
    page.on("request", request => {
      const url = new URL(request.url());
      const allowed = ["GET", "OPTIONS"].includes(request.method()) && (
        url.href === RNVV.states ||
        (url.origin === "https://rnvv.sernageomin.cl" && url.pathname.startsWith("/assets/") &&
          ["script", "stylesheet"].includes(request.resourceType())) ||
        (url.origin === "https://rnvv-backend.sernageomin.cl:8443" && url.pathname.startsWith("/api/") &&
          ["fetch", "xhr", "preflight", "other"].includes(request.resourceType()))
      );
      void (allowed ? request.continue() : request.abort()).catch(() => undefined);
    });
    const response = await page.goto(RNVV.states, { waitUntil: "domcontentloaded", timeout: 10_000 });
    if (!response?.ok() || page.url() !== RNVV.states) return null;
    const selector = 'a[href="/volcanes/villarrica"]';
    await page.waitForSelector(selector, { visible: true, timeout: 10_000 });
    const cards = await page.$$eval(selector, links => links.map(link => (link as HTMLElement).innerText));
    return parseVillarrica(cards);
  } finally {
    await browser.close();
  }
}
