import { describe, expect, it } from "vitest";
import { parseVillarrica, isCurrentReading, MAX_READING_AGE } from "@/lib/rnvv";

const checked = new Date("2026-12-24T13:00:00.000Z");
const card = "EAV #1\nVolcán Villarrica\nREGIÓN DE LA ARAUCANÍA\n2.847 msnm\nActualizado: 26 oct · 09:45 a. m.";

describe("estado técnico de la RNVV", () => {
  it.each([0, 1, 2, 3, 4, 5])("respeta el EAV %i sin convertirlo en alerta territorial", (eav) => {
    expect(parseVillarrica([card.replace("#1", "#" + eav)], checked)).toEqual({
      eav, checkedAt: checked.toISOString(), sourceDate: "26 oct · 09:45 a. m.",
    });
  });
  it.each([
    [], [card, card], [card.replace("#1", "#6")], [card.replace("#1", "#12")],
    [card.replace("Villarrica", "Láscar")], [card.replace("09:45", "09:67")],
    [card.replace("Actualizado:", "")], [card + "\nEAV #0"], ["Alerta Verde"],
  ].map(cards => ({ cards })))("rechaza fichas ausentes, ambiguas o inconsistentes", ({ cards }) => {
    expect(parseVillarrica(cards, checked)).toBeNull();
  });
  it("rechaza una lectura vencida, futura o sin trazabilidad", () => {
    const reading = parseVillarrica([card], checked);
    expect(isCurrentReading(reading, +checked + 1)).toBe(true);
    expect(isCurrentReading(reading, +checked + MAX_READING_AGE)).toBe(false);
    expect(isCurrentReading(reading, +checked - 120000)).toBe(false);
    expect(isCurrentReading({ ...reading, eav: 1.5 }, +checked)).toBe(false);
    expect(isCurrentReading({ ...reading, sourceDate: "" }, +checked)).toBe(false);
    expect(isCurrentReading(null, +checked)).toBe(false);
  });
});
