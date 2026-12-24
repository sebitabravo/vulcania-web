import { expect, it } from "vitest";
import Icon, { contentType, size } from "@/app/icon";

it("genera el icono de la pestaña en PNG con las dimensiones declaradas", async () => {
  const response = Icon();
  expect(response.headers.get("content-type")).toBe(contentType);
  const png = new DataView(await response.arrayBuffer());

  // La cabecera IHDR del PNG contiene el ancho y alto en estos dos campos.
  expect(png.getUint32(0)).toBe(0x89504e47);
  expect(png.getUint32(16)).toBe(size.width);
  expect(png.getUint32(20)).toBe(size.height);
});
