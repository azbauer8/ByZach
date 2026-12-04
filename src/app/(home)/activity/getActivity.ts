import "server-only"

const listenBrainzUrl = "https://api.listenbrainz.org/1/user/zacharlatan"
const listenBrainzHeaders = { "User-Agent": "byzach/1.0" }

export async function getListenBrainz() {
  const [playingNowResponse, listensResponse] = await Promise.all([
    fetch(`${listenBrainzUrl}/playing-now`, { headers: listenBrainzHeaders }),
    fetch(`${listenBrainzUrl}/listens?count=1`, {
      headers: listenBrainzHeaders,
    }),
  ])
  if (!playingNowResponse.ok || !listensResponse.ok) {
    return undefined
  }
  const playingNow: ListenBrainzData = await playingNowResponse.json()
  const listens: ListenBrainzData = await listensResponse.json()

  const nowPlayingListen = playingNow.payload.listens[0]
  const latestListen = nowPlayingListen ?? listens.payload.listens[0]
  if (!latestListen) return

  const { track_name, artist_name, release_name, mbid_mapping } =
    latestListen.track_metadata
  const playingWhen =
    nowPlayingListen || !latestListen.listened_at
      ? "Now Playing"
      : getTimeDiff(new Date(latestListen.listened_at * 1000), "music")

  const latestTrack = {
    name: track_name,
    artist: artist_name,
    album: release_name ?? "",
    url: `https://www.last.fm/music/${encodeLastFmPath(artist_name)}/_/${encodeLastFmPath(track_name)}`,
    image: mbid_mapping?.caa_release_mbid
      ? `https://coverartarchive.org/release/${mbid_mapping.caa_release_mbid}/front-500`
      : await getItunesArtwork(artist_name, track_name),
  }

  return { latestTrack, playingWhen }
}

function encodeLastFmPath(value: string) {
  return encodeURIComponent(value).replace(/%20/g, "+")
}

async function getItunesArtwork(artist: string, track: string) {
  const params = new URLSearchParams({
    term: `${artist} ${track}`,
    entity: "song",
    limit: "10",
  })
  const data: ItunesSearchData | undefined = await fetch(
    `https://itunes.apple.com/search?${params}`
  )
    .then((res) => res.json())
    .catch(() => undefined)

  // iTunes search is fuzzy, so only trust results from the same artist
  const match = data?.results.find((result) =>
    artist.toLowerCase().includes(result.artistName.toLowerCase())
  )

  return match?.artworkUrl100.replace("100x100bb", "600x600bb") ?? ""
}

const traktHeaders = {
  "Content-Type": "application/json",
  "trakt-api-key": `${process.env.TRAKT_API}`,
  "trakt-api-version": "2",
  "User-Agent": "byzach/1.0",
}

export async function getTrakt() {
  const response = await fetch(
    "https://api.trakt.tv/users/zacharlatan/history?limit=1&extended=full",
    {
      headers: traktHeaders,
    }
  )
  if (!response.ok) {
    return undefined
  }
  const traktData: TraktEntry[] | undefined = await response.json()

  if (!traktData) return
  const latest = traktData[0]
  const latestData = {
    type: latest.type,
    title: latest.show
      ? latest.show.title
      : latest.movie
        ? latest.movie.title
        : "",
    url: latest.show
      ? `https://trakt.tv/shows/${latest.show.ids.slug}`
      : `https://trakt.tv/movies/${latest.movie?.ids.slug}`,

    playingWhen: latest.watched_at
      ? getTimeDiff(new Date(latest.watched_at), "trakt")
      : "Currently Watching",
    tagline: latest.movie?.tagline,
    episode: latest.episode?.title ?? undefined,
    season: latest.episode?.season ?? undefined,
    episodeNum: latest.episode?.number ?? undefined,
    tmdbId:
      latest?.type === "episode"
        ? latest.show?.ids.tmdb
        : latest.movie?.ids.tmdb,
  }
  const latestPoster = await getTraktPoster(latestData.tmdbId, latestData.type)

  const ratingResponse = await fetch(
    "https://api.trakt.tv/users/zacharlatan/ratings/movies?limit=1",
    {
      headers: traktHeaders,
    }
  )
  if (!ratingResponse.ok) {
    return undefined
  }
  const ratingData: TraktRatingEntry[] | undefined = await ratingResponse.json()

  if (!ratingData) return
  const latestRating = ratingData[0]
  const latestRatingData = {
    type: latestRating.type,
    title: latestRating.movie ? latestRating.movie.title : "",
    url: `https://trakt.tv/movies/${latestRating.movie?.ids.slug}`,
    year: latestRating.movie?.year,
    rating: latestRating.rating,
    ratedWhen: latestRating.rated_at
      ? getTimeDiff(new Date(latestRating.rated_at), "trakt")
      : "Currently Watching",
    tmdbId: latestRating.movie?.ids.tmdb,
  }
  const latestRatingPoster = await getTraktPoster(
    latestRatingData.tmdbId,
    latestRatingData.type
  )

  return {
    data: latestData,
    poster: latestPoster ?? "",
    ratingData: latestRatingData,
    ratingPoster: latestRatingPoster ?? "",
  }
}

async function getTraktPoster(
  tmdbId: number | undefined,
  type: "movie" | "episode"
) {
  const baseUrl = "https://api.themoviedb.org/3/configuration"
  const imageUrl = `https://api.themoviedb.org/3/${type === "episode" ? "tv" : "movie"}/${tmdbId}/images`
  const options = {
    method: "GET",
    headers: {
      accept: "application/json",
      Authorization: `Bearer ${process.env.TMDB_API}`,
    },
  }
  const baseData: TraktPosterBase | undefined = await fetch(baseUrl, options)
    .then((res) => res.json())
    .catch((e) => e)

  const posterData: TraktPosterData | undefined = await fetch(imageUrl, options)
    .then((res) => res.json())
    .catch((e) => e)

  const posterPath = posterData?.posters?.[0]?.file_path
  if (!baseData?.images || !posterPath) return undefined

  return `${baseData.images.secure_base_url}w500${posterPath}`
}

function getTimeDiff(givenDatetime: Date, type: "music" | "trakt") {
  const currentDatetime = new Date()

  const timeDifferenceInMilliseconds =
    currentDatetime.valueOf() - givenDatetime.valueOf()

  const timeDifferenceInSeconds = timeDifferenceInMilliseconds / 1000

  const secondsInMinute = 60
  const secondsInHour = secondsInMinute * 60
  const secondsInDay = secondsInHour * 24

  const daysAgo = Math.floor(timeDifferenceInSeconds / secondsInDay)
  const hoursAgo = Math.floor(
    (timeDifferenceInSeconds % secondsInDay) / secondsInHour
  )
  const minutesAgo = Math.floor(
    ((timeDifferenceInSeconds % secondsInDay) % secondsInHour) / secondsInMinute
  )

  if (daysAgo === 0 && hoursAgo === 0) {
    if (type === "trakt" && minutesAgo < 10) {
      return "Currently Watching"
    }
    if (minutesAgo === 1) {
      return `${minutesAgo} min ago`
    }
    return `${minutesAgo} mins ago`
  }
  if (daysAgo === 0) {
    if (hoursAgo === 1) {
      return `${hoursAgo} hour ago`
    }
    return `${hoursAgo} hours ago`
  }
  if (daysAgo === 1) {
    return `${daysAgo} day ago`
  }
  return `${daysAgo} days ago`
}

type ListenBrainzData = { payload: { listens: ListenBrainzListen[] } }

type ListenBrainzListen = {
  listened_at?: number
  playing_now?: boolean
  track_metadata: {
    track_name: string
    artist_name: string
    release_name?: string
    mbid_mapping?: { caa_release_mbid?: string }
  }
}

type ItunesSearchData = {
  results: { artistName: string; artworkUrl100: string }[]
}

type TraktEntry = {
  id: number
  watched_at: string
  action: "scrobble" | "watch" | "checkin"
  type: "movie" | "episode"
  movie?: {
    title: string
    tagline: string
    overview: string
    year: number
    ids: { trakt: number; tmdb: number; slug: string; imdb: string }
  }
  episode?: {
    title: string
    season: number
    number: number
    ids: { trakt: number; tmdb: number; slug: string; imdb: string }
  }
  show?: {
    title: string
    year: number
    ids: { trakt: number; tmdb: number; slug: string; imdb: string }
  }
}

type TraktRatingEntry = {
  rated_at: string
  rating: number
  type: "movie" | "episode"
  movie?: {
    title: string
    year: number
    ids: { trakt: number; tmdb: number; slug: string; imdb: string }
  }
}

type TraktPosterBase = {
  images: {
    base_url: string
    secure_base_url: string
    backdrop_sizes: ["w300", "w780", "w1280", "original"]
    logo_sizes: ["w45", "w92", "w154", "w185", "w300", "w500", "original"]
    poster_sizes: ["w92", "w154", "w185", "w342", "w500", "w780", "original"]
    profile_sizes: ["w45", "w185", "h632", "original"]
    still_sizes: ["w92", "w185", "w300", "original"]
  }
}

type TraktPosterData = {
  id: number
  posters: TraktPosterDataEntry[]
  backdrops: TraktPosterDataEntry[]
  logos: TraktPosterDataEntry
}

type TraktPosterDataEntry = {
  aspect_ratio: number
  height: number
  iso_639_1: string | null
  file_path: string
  vote_average: number
  vote_count: number
  width: number
}
