import { ArrowUpRight } from "lucide-react"

export default function LinkList({
  links,
  className,
}: {
  links: { name: string; href: string }[]
  className?: string
}) {
  return (
    <ul className={`flex flex-wrap gap-x-5 gap-y-2 ${className ?? ""}`}>
      {links.map((link) => {
        const external = !link.href.startsWith("mailto:")
        return (
          <li key={link.name}>
            <a
              href={link.href}
              {...(external && {
                target: "_blank",
                rel: "noopener noreferrer",
              })}
              className="group inline-flex items-center gap-0.5 text-muted transition-colors hover:text-foreground"
            >
              {link.name}
              <ArrowUpRight className="size-3.5 transition-transform group-hover:translate-x-px group-hover:-translate-y-px" />
            </a>
          </li>
        )
      })}
    </ul>
  )
}
