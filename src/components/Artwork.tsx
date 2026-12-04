"use client"

import { useState } from "react"
import Image from "next/image"

const sizes = {
  square: { width: 56, height: 56 },
  poster: { width: 56, height: 84 },
}

export default function Artwork({
  src,
  alt,
  shape,
}: {
  src?: string
  alt: string
  shape: keyof typeof sizes
}) {
  const [failed, setFailed] = useState(false)
  const { width, height } = sizes[shape]

  return (
    <div
      className="relative shrink-0 overflow-hidden rounded-md bg-subtle after:absolute after:inset-0 after:rounded-md after:ring-1 after:ring-foreground/10 after:ring-inset"
      style={{ width, height }}
    >
      {src && !failed && (
        <Image
          src={src}
          alt={alt}
          width={width}
          height={height}
          className="size-full object-cover"
          onError={() => setFailed(true)}
        />
      )}
    </div>
  )
}
