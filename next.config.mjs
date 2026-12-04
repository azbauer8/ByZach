// @ts-check

/** @type {import('next').NextConfig} */
export default {
  typescript: { ignoreBuildErrors: true },
  cacheComponents: true,
  images: {
    remotePatterns: [
      { protocol: "https", hostname: "image.tmdb.org" },
      { protocol: "https", hostname: "coverartarchive.org" },
      { protocol: "https", hostname: "archive.org" },
      { protocol: "https", hostname: "**.archive.org" },
      { protocol: "https", hostname: "**.mzstatic.com" },
    ],
  },
}
