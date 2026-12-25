import { Mountain } from "lucide-react";
import { ImageResponse } from "next/og";

export const size = { width: 64, height: 64 };
export const contentType = "image/png";

export default function Icon() {
  return new ImageResponse(
    <div
      style={{
        ...size,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        border: "3px solid white",
        borderRadius: "50%",
        backgroundColor: "black",
      }}
    >
      <Mountain size={40} strokeWidth={2.4} color="white" />
    </div>,
    size,
  );
}
