import { afterEach, describe, expect, it, vi } from "vitest";
import { act, render, screen } from "@testing-library/react";
import RnvvStatus from "@/components/rnvv-status";
import { MAX_READING_AGE, RNVV } from "@/lib/rnvv";

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe("estado público antes de iniciar sesión", () => {
  it("muestra la fuente y separa la hora de lectura, retira una ficha vencida", async () => {
    vi.useFakeTimers();
    const get = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        eav: 0,
        sourceDate: "26 oct · 09:45 a. m.",
        checkedAt: new Date(Date.now() - MAX_READING_AGE + 8000).toISOString(),
      }),
    });
    vi.stubGlobal("fetch", get);
    await act(async () => { render(<RnvvStatus />); });
    expect(get).toHaveBeenCalledWith("/api/villarrica", expect.objectContaining({ signal: expect.anything() }));
    expect(screen.getByText(/EAV 0/)).toBeInTheDocument();
    expect(screen.getByText(/Fecha de la ficha · 26 oct/)).toBeInTheDocument();
    expect(screen.getByText(/Consulta ·/)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /SERNAGEOMIN/ })).toHaveAttribute("href", RNVV.states);
    await act(async () => { await vi.advanceTimersByTimeAsync(9000); });
    expect(screen.queryByText(/EAV 0/)).not.toBeInTheDocument();
    expect(screen.getByText(/sin confirmar/i)).toBeInTheDocument();
  });
  it("ante una falla conserva los enlaces oficiales sin asignar un estado", async () => {
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new Error("Sin red")));
    render(<RnvvStatus />);
    expect(await screen.findByText(/sin confirmar/i)).toBeInTheDocument();
    expect(screen.queryByText(/EAV [0-5]|Verde/)).not.toBeInTheDocument();
    expect(screen.getByRole("link", {name: /Cámaras/})).toHaveAttribute("href", RNVV.instruments);
  });
});
