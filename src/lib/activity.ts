import "server-only"

import { cacheLife } from "next/cache"

export type Activity = {
  kind: "listen" | "watch" | "rate"
  title: string
  detail?: string
  href: string
  image?: string
  shape: "square" | "poster"
  // unix ms
  time: number
  // how long after `time` the activity still counts as in progress, in ms
  liveFor?: number
  rating?: number
}

// listenbrainz blocks requests whose user agent doesn't name the app and a contact url
const userAgent = "byzach/1.0 ( https://byzach.dev )"
// longer than the cache can serve stale data, so live activity doesn't flicker
const liveFor = 10 * 60 * 1000

export async function getListening(): Promise<Activity | undefined> {
  "use cache"
  cacheLife("minutes")

  const base = "https://api.listenbrainz.org/1/user/zacharlatan"
  const headers: HeadersInit = {
    "User-Agent": userAgent,
    Accept: "application/json",
    ...(process.env.LISTENBRAINZ_TOKEN && {
      Authorization: `Token ${process.env.LISTENBRAINZ_TOKEN}`,
    }),
  }
  const [playingNow, listens] = await Promise.all([
    fetchJson<ListenBrainzData>(`${base}/playing-now`, { headers }),
    fetchJson<ListenBrainzData>(`${base}/listens?count=1`, { headers }),
  ])

  const nowPlaying = playingNow?.payload.listens[0]
  const listen = nowPlaying ?? listens?.payload.listens[0]
  if (!listen) return

  const { track_name, artist_name, mbid_mapping } = listen.track_metadata

  return {
    kind: "listen",
    title: track_name,
    detail: artist_name,
    href: `https://www.last.fm/music/${encodeLastFmPath(artist_name)}/_/${encodeLastFmPath(track_name)}`,
    image: mbid_mapping?.caa_release_mbid
      ? `https://coverartarchive.org/release/${mbid_mapping.caa_release_mbid}/front-250`
      : await getItunesArtwork(artist_name, track_name),
    shape: "square",
    time: nowPlaying ? Date.now() : (listen.listened_at ?? 0) * 1000,
    liveFor: nowPlaying ? liveFor : undefined,
  }
}

export async function getWatching(): Promise<Activity | undefined> {
  "use cache"
  cacheLife("minutes")

  const history = await fetchJson<TraktHistoryEntry[]>(
    "https://api.trakt.tv/users/zacharlatan/history?limit=1&extended=full",
    { headers: traktHeaders() }
  )
  const entry = history?.[0]
  if (!entry) return

  // trakt logs a watch when it starts, so it counts as live for a while
  const time = new Date(entry.watched_at).valueOf()

  if (entry.type === "episode" && entry.show && entry.episode) {
    const { show, episode } = entry
    return {
      kind: "watch",
      title: show.title,
      detail: `S${episode.season}E${episode.number}: ${episode.title}`,
      href: `https://trakt.tv/shows/${show.ids.slug}`,
      image: await getPoster(show.ids.tmdb, "tv"),
      shape: "poster",
      time,
      liveFor,
    }
  }

  if (!entry.movie) return
  return {
    kind: "watch",
    title: entry.movie.title,
    detail: entry.movie.tagline || String(entry.movie.year),
    href: `https://trakt.tv/movies/${entry.movie.ids.slug}`,
    image: await getPoster(entry.movie.ids.tmdb, "movie"),
    shape: "poster",
    time,
    liveFor,
  }
}

export async function getLatestRating(): Promise<Activity | undefined> {
  "use cache"
  cacheLife("minutes")

  const ratings = await fetchJson<TraktRatingEntry[]>(
    "https://api.trakt.tv/users/zacharlatan/ratings/movies?limit=1",
    { headers: traktHeaders() }
  )
  const entry = ratings?.[0]
  if (!entry) return

  return {
    kind: "rate",
    title: entry.movie.title,
    detail: String(entry.movie.year),
    href: `https://trakt.tv/movies/${entry.movie.ids.slug}`,
    image: await getPoster(entry.movie.ids.tmdb, "movie"),
    shape: "poster",
    time: new Date(entry.rated_at).valueOf(),
    rating: entry.rating,
  }
}

function traktHeaders() {
  return {
    "Content-Type": "application/json",
    "trakt-api-key": `${process.env.TRAKT_API}`,
    "trakt-api-version": "2",
    "User-Agent": userAgent,
  }
}

async function getPoster(tmdbId: number | undefined, type: "tv" | "movie") {
  if (!tmdbId) return
  const images = await fetchJson<TmdbImages>(
    `https://api.themoviedb.org/3/${type}/${tmdbId}/images`,
    {
      headers: {
        accept: "application/json",
        Authorization: `Bearer ${process.env.TMDB_API}`,
      },
    }
  )
  const path = images?.posters?.[0]?.file_path
  return path ? `https://image.tmdb.org/t/p/w342${path}` : undefined
}

async function getItunesArtwork(artist: string, track: string) {
  const params = new URLSearchParams({
    term: `${artist} ${track}`,
    entity: "song",
    limit: "10",
  })
  const data = await fetchJson<ItunesSearchData>(
    `https://itunes.apple.com/search?${params}`
  )

  // iTunes search is fuzzy, so only trust results from the same artist
  const match = data?.results.find((result) =>
    artist.toLowerCase().includes(result.artistName.toLowerCase())
  )
  return match?.artworkUrl100.replace("100x100bb", "300x300bb")
}

async function fetchJson<T>(url: string, init?: RequestInit) {
  try {
    const response = await fetch(url, init)
    if (!response.ok) return undefined
    return (await response.json()) as T
  } catch {
    return undefined
  }
}

function encodeLastFmPath(value: string) {
  return encodeURIComponent(value).replace(/%20/g, "+")
}

type ListenBrainzData = { payload: { listens: ListenBrainzListen[] } }

type ListenBrainzListen = {
  listened_at?: number
  track_metadata: {
    track_name: string
    artist_name: string
    mbid_mapping?: { caa_release_mbid?: string }
  }
}

type ItunesSearchData = {
  results: { artistName: string; artworkUrl100: string }[]
}

type TraktIds = { slug: string; tmdb?: number }

type TraktHistoryEntry = {
  watched_at: string
  type: "movie" | "episode"
  movie?: { title: string; tagline?: string; year: number; ids: TraktIds }
  show?: { title: string; ids: TraktIds }
  episode?: { title: string; season: number; number: number }
}

type TraktRatingEntry = {
  rated_at: string
  rating: number
  movie: { title: string; year: number; ids: TraktIds }
}

type TmdbImages = { posters?: { file_path: string }[] }
