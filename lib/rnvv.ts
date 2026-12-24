export const RNVV = {
  states: "https://rnvv.sernageomin.cl/eav",
  profile: "https://rnvv.sernageomin.cl/volcanes/villarrica",
  instruments: "https://rnvv.sernageomin.cl/datos?volcan=villarrica",
} as const;

export const MAX_READING_AGE = 15 * 60_000;

export type Reading = {
  eav: number;
  sourceDate: string;
  checkedAt: string;
};

// El portal muestra el día y la hora del último cambio, sin año. Conservar la
// etiqueta original impide confundirla con la hora en que leímos la página.
export function parseVillarrica(cards: string[], now = new Date()): Reading | null {
  if (cards.length !== 1) return null;
  const lines = cards[0].normalize("NFC").split("\n").map(line => line.trim().replace(/\s+/g, " ")).filter(Boolean);
  if (!lines.includes("Volcán Villarrica")) return null;
  const levels = lines.filter(line => /^EAV\b/i.test(line));
  const dates = lines.filter(line => /^Actualizado:/i.test(line));
  if (levels.length !== 1 || dates.length !== 1) return null;
  const level = /^EAV #([0-5])$/.exec(levels[0]);
  const date = /^Actualizado: ((?:0?[1-9]|[12]\d|3[01]) (?:ene|feb|mar|abr|may|jun|jul|ago|sep|sept|oct|nov|dic)\.? · (?:0?[1-9]|1[012]):[0-5]\d [ap]\. ?m\.)$/i.exec(dates[0]);
  if (!level || !date) return null;
  return { eav: Number(level[1]), sourceDate: date[1], checkedAt: now.toISOString() };
}

export function isCurrentReading(value: unknown, now = Date.now()): value is Reading {
  if (!value || typeof value !== "object") return false;
  const { eav, checkedAt, sourceDate } = value as Partial<Reading>;
  if (typeof eav !== "number" || !Number.isInteger(eav) || eav < 0 || eav > 5) return false;
  if (typeof checkedAt !== "string" || typeof sourceDate !== "string" || !sourceDate) return false;
  const age = now - Date.parse(checkedAt);
  return age >= -60_000 && age < MAX_READING_AGE;
}
