import { cn } from "@lib/design/cn"

import { Button } from "./button"

export function EmptyState({
  title,
  body,
  action,
  secondary,
  icon,
  className,
}: {
  title: string
  body: string
  action?: { label: string; href?: string; onClick?: () => void }
  secondary?: { label: string; href?: string; onClick?: () => void }
  icon?: React.ReactNode
  className?: string
}) {
  return (
    <div
      className={cn(
        "flex flex-col items-start gap-4 rounded-[14px] border border-hairline-light bg-white p-8 md:p-10",
        className
      )}
    >
      {icon ? <div className="text-kumkum-500">{icon}</div> : null}
      <div className="max-w-md space-y-2">
        <h3 className="font-display text-[21px] leading-tight text-clay-800">{title}</h3>
        <p className="text-[13.5px] leading-relaxed text-clay-600">{body}</p>
      </div>
      {action || secondary ? (
        <div className="mt-1 flex flex-wrap gap-3">
          {action ? (
            action.href ? (
              <a
                href={action.href}
                className="inline-flex h-9 items-center rounded-full bg-kumkum-500 px-4 text-[12.5px] font-semibold text-white transition-colors hover:bg-kumkum-700"
              >
                {action.label}
              </a>
            ) : (
              <Button size="sm" onClick={action.onClick}>
                {action.label}
              </Button>
            )
          ) : null}
          {secondary ? (
            secondary.href ? (
              <a
                href={secondary.href}
                className="inline-flex h-9 items-center rounded-full border border-hairline-light px-4 text-[12.5px] font-semibold text-clay-800 transition-colors hover:bg-sandal-50"
              >
                {secondary.label}
              </a>
            ) : (
              <Button variant="light-outline" size="sm" onClick={secondary.onClick}>
                {secondary.label}
              </Button>
            )
          ) : null}
        </div>
      ) : null}
    </div>
  )
}

export function ErrorState({
  title = "Something did not load",
  body = "The catalogue is temporarily unavailable. Please try again.",
  onRetry,
}: {
  title?: string
  body?: string
  onRetry?: () => void
}) {
  return (
    <div
      role="alert"
      className="rounded-[14px] border border-hairline-light bg-white p-8 md:p-10"
    >
      <h3 className="font-display text-[21px] text-clay-800">{title}</h3>
      <p className="mt-2 max-w-md text-[13.5px] text-clay-600">{body}</p>
      {onRetry ? (
        <Button className="mt-5" variant="light-outline" size="sm" onClick={onRetry}>
          Try again
        </Button>
      ) : null}
    </div>
  )
}

/** The branded "no record" panel used by 404s and missing collections. */
export function NoticePanel({
  eyebrow,
  title,
  body,
  action,
  secondary,
}: {
  eyebrow?: string
  title: string
  body: string
  action?: { label: string; href: string }
  secondary?: { label: string; href: string }
}) {
  return (
    <div className="container-page py-16 md:py-24">
      <div className="mx-auto max-w-xl text-center">
        <svg
          viewBox="0 0 24 32"
          className="mx-auto size-8 text-gold-500"
          aria-hidden="true"
          fill="none"
        >
          <path
            d="M12 4c-3 6-5 9-5 13a5 5 0 0 0 10 0c0-4-2-7-5-13Z"
            stroke="currentColor"
            strokeWidth="1"
          />
          <path
            d="M12 13c-1.4 2.4-2.2 3.6-2.2 5a2.2 2.2 0 0 0 4.4 0c0-1.4-.8-2.6-2.2-5Z"
            fill="currentColor"
            opacity="0.35"
          />
        </svg>
        {eyebrow ? (
          <p className="mt-5 text-[12px] font-medium text-kumkum-500">{eyebrow}</p>
        ) : null}
        <h1 className="mt-2 font-display text-[clamp(28px,4.4vw,42px)] leading-tight text-clay-800">
          {title}
        </h1>
        <p className="mx-auto mt-3 max-w-[46ch] text-[14px] leading-relaxed text-clay-600">
          {body}
        </p>
        <div className="mt-7 flex flex-wrap justify-center gap-3">
          {action ? (
            <a
              href={action.href}
              className="inline-flex h-11 items-center rounded-full bg-kumkum-500 px-5 text-[13.5px] font-semibold text-white transition-colors hover:bg-kumkum-700"
            >
              {action.label}
            </a>
          ) : null}
          {secondary ? (
            <a
              href={secondary.href}
              className="inline-flex h-11 items-center rounded-full border border-hairline-light px-5 text-[13.5px] font-semibold text-clay-800 transition-colors hover:bg-sandal-50"
            >
              {secondary.label}
            </a>
          ) : null}
        </div>
      </div>
    </div>
  )
}
