import { connection } from "next/server"

import {
  getLatestRating,
  getListening,
  getWatching,
  type Activity,
} from "@/lib/activity"
import Artwork from "@/components/Artwork"

const phrases = {
  listen: { live: "Listening now", past: "Listened" },
  watch: { live: "Watching now", past: "Watched" },
  rate: { live: "Rated", past: "Rated" },
}

export default async function ActivityList() {
  await connection()
  const now = Date.now()
  const activities = (
    await Promise.all([getListening(), getWatching(), getLatestRating()])
  ).filter((activity) => activity !== undefined)

  if (!activities.length) return null

  return (
    <ul className="-mx-3 mt-4">
      {activities.map((activity) => (
        <ActivityRow key={activity.kind} activity={activity} now={now} />
      ))}
    </ul>
  )
}

function ActivityRow({ activity, now }: { activity: Activity; now: number }) {
  const live = !!activity.liveFor && now - activity.time < activity.liveFor
  const status = live
    ? phrases[activity.kind].live
    : `${phrases[activity.kind].past} ${timeAgo(activity.time, now)}`

  return (
    <li>
      <a
        href={activity.href}
        target="_blank"
        rel="noopener noreferrer"
        className="flex items-center gap-4 rounded-lg p-3 transition-colors hover:bg-subtle"
      >
        <Artwork src={activity.image} alt="" shape={activity.shape} />
        <div className="min-w-0 flex-1">
          <p className="flex items-center gap-1.5 text-sm text-muted">
            {live && <LiveDot />}
            {status}
          </p>
          <p className="truncate font-medium">{activity.title}</p>
          <p className="truncate text-muted">
            {activity.detail}
            {activity.rating !== undefined && (
              <>
                {activity.detail && " · "}
                <Stars rating={activity.rating} />
              </>
            )}
          </p>
        </div>
      </a>
    </li>
  )
}

function LiveDot() {
  return (
    <span className="relative flex size-1.5">
      <span className="absolute inline-flex size-full rounded-full bg-emerald-500 opacity-75 motion-safe:animate-ping" />
      <span className="relative inline-flex size-1.5 rounded-full bg-emerald-500" />
    </span>
  )
}

// trakt ratings are out of 10, shown as five stars with halves
function Stars({ rating }: { rating: number }) {
  const full = Math.floor(rating / 2)
  return (
    <span
      role="img"
      aria-label={`${rating / 2} out of 5 stars`}
      className="text-amber-500"
    >
      {"★".repeat(full)}
      {rating % 2 === 1 && "½"}
    </span>
  )
}

const relativeTime = new Intl.RelativeTimeFormat("en", { numeric: "auto" })

function timeAgo(time: number, now: number) {
  const minutes = Math.max(Math.floor((now - time) / 60_000), 1)
  if (minutes < 60) return relativeTime.format(-minutes, "minute")
  const hours = Math.floor(minutes / 60)
  if (hours < 24) return relativeTime.format(-hours, "hour")
  return relativeTime.format(-Math.floor(hours / 24), "day")
}

export function ActivitySkeleton() {
  return (
    <ul className="-mx-3 mt-4" aria-hidden>
      {(["square", "poster", "poster"] as const).map((shape, index) => (
        <li
          // biome-ignore lint/suspicious/noArrayIndexKey: static placeholder list
          key={index}
          className="flex items-center gap-4 p-3"
        >
          <div
            className="shrink-0 animate-pulse rounded-md bg-subtle"
            style={{ width: 56, height: shape === "square" ? 56 : 84 }}
          />
          <div className="flex-1 space-y-2">
            <div className="h-3.5 w-24 animate-pulse rounded bg-subtle" />
            <div className="h-4 w-40 animate-pulse rounded bg-subtle" />
            <div className="h-3.5 w-32 animate-pulse rounded bg-subtle" />
          </div>
        </li>
      ))}
    </ul>
  )
}
