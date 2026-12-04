import { Suspense } from "react"

import { links, site } from "@/lib/site"
import ActivityList, { ActivitySkeleton } from "@/components/ActivityList"
import LinkList from "@/components/LinkList"

export default function Home() {
  return (
    <main className="mx-auto max-w-xl px-6 py-16 sm:py-24">
      <header>
        <h1 className="font-medium">{site.name}</h1>
        <p className="text-muted">{site.role}</p>
      </header>

      <p className="mt-10 leading-relaxed">
        Hey there! I'm Zach. I'm currently working at{" "}
        <a
          href="https://sig.com/"
          target="_blank"
          rel="noopener noreferrer"
          className="underline decoration-muted/50 underline-offset-4 transition-colors hover:decoration-foreground"
        >
          SIG
        </a>{" "}
        developing fullstack applications and internal tools for support teams.
        In my free time, I like messing around with new technologies. Mostly web
        dev stuff, but I'm interested in getting into mobile and desktop app
        development too.
      </p>

      <LinkList links={links.professional} className="mt-6" />

      <section className="mt-16">
        <h2 className="font-medium">Activity</h2>
        <p className="text-muted">I enjoy consuming media, sometimes.</p>
        <Suspense fallback={<ActivitySkeleton />}>
          <ActivityList />
        </Suspense>
      </section>

      <section className="mt-16">
        <h2 className="font-medium">Follow me on</h2>
        <LinkList links={links.personal} className="mt-3" />
      </section>
    </main>
  )
}
