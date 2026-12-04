import { ImageResponse } from "next/og"

import { site } from "@/lib/site"

export const alt = `${site.name} | ${site.role}`
export const size = { width: 1200, height: 630 }
export const contentType = "image/png"

export default function Image() {
  return new ImageResponse(
    <div
      style={{
        display: "flex",
        flexDirection: "column",
        justifyContent: "space-between",
        width: "100%",
        height: "100%",
        padding: "96px",
        background: "#ffffff",
        color: "#171717",
      }}
    >
      <div style={{ display: "flex", flexDirection: "column" }}>
        <span style={{ fontSize: 72, fontWeight: 600 }}>{site.name}</span>
        <span style={{ fontSize: 40, color: "#737373" }}>{site.role}</span>
      </div>
      <span style={{ fontSize: 28, color: "#737373" }}>
        {site.url.replace("https://", "")}
      </span>
    </div>,
    size
  )
}
