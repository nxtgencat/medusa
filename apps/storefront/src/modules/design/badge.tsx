import { cn } from "@lib/design/cn"

type Tone = "neutral" | "gold" | "sale" | "success" | "warning" | "muted"

const tones: Record<Tone, string> = {
  neutral: "border-hairline-light bg-white text-clay-600",
  gold: "border-gold-500/40 bg-sandal-100 text-gold-700",
  sale: "border-transparent bg-kumkum-500 text-white",
  success: "border-tulsi-700/25 bg-tulsi-700/10 text-tulsi-700",
  warning: "border-gold-500/40 bg-gold-500/10 text-gold-700",
  muted: "border-transparent bg-sandal-200 text-clay-600",
}

export function Badge({
  children,
  tone = "neutral",
  className,
}: {
  children: React.ReactNode
  tone?: Tone
  className?: string
}) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[12px] font-medium",
        tones[tone],
        className
      )}
    >
      {children}
    </span>
  )
}

/** A removable or pressable filter chip. */
export function Chip({
  active,
  onClick,
  children,
  removable,
  onRemove,
  className,
}: {
  active?: boolean
  onClick?: () => void
  children: React.ReactNode
  removable?: boolean
  onRemove?: () => void
  className?: string
}) {
  const base = cn(
    "inline-flex h-8 items-center gap-2 rounded-full border px-3.5 text-[12.5px] transition-colors",
    active
      ? "border-kumkum-500 bg-kumkum-500/5 text-kumkum-500"
      : "border-hairline-light bg-white text-clay-600 hover:border-clay-800/25 hover:text-clay-800",
    className
  )

  if (removable) {
    return (
      <span className={base}>
        {children}
        <button
          type="button"
          onClick={onRemove}
          aria-label={`Remove filter ${
            typeof children === "string" ? children : ""
          }`}
          className="grid size-4 place-items-center rounded-full text-clay-600 transition-colors hover:text-clay-800"
        >
          <svg viewBox="0 0 12 12" className="size-2.5" aria-hidden="true">
            <path
              d="M2 2l8 8M10 2l-8 8"
              stroke="currentColor"
              strokeWidth="1.5"
              strokeLinecap="round"
            />
          </svg>
        </button>
      </span>
    )
  }

  return (
    <button type="button" onClick={onClick} aria-pressed={active} className={base}>
      {children}
    </button>
  )
}
