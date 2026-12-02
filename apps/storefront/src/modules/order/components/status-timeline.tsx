import { cn } from "@lib/design/cn"
import type { TimelineStep } from "@lib/order-timeline"

/** The full vertical timeline used on the confirmation and order detail. */
export function StatusTimeline({ steps }: { steps: TimelineStep[] }) {
  return (
    <ol className="flex flex-col gap-0">
      {steps.map((step, index) => {
        const last = index === steps.length - 1
        return (
          <li key={step.key} className="relative flex gap-3 pb-5 last:pb-0">
            {!last ? (
              <span
                className={cn(
                  "absolute left-[6px] top-3 h-full w-px",
                  step.done ? "bg-gold-700/30" : "bg-hairline-light"
                )}
                aria-hidden="true"
              />
            ) : null}
            <span
              className={cn(
                "relative z-[1] mt-1 size-[13px] shrink-0 rounded-full border",
                step.done
                  ? "border-gold-700/60 bg-gold-700/15"
                  : "border-hairline-light bg-sandal-50"
              )}
              aria-hidden="true"
            >
              {step.done ? (
                <span className="absolute inset-[3px] rounded-full bg-gold-700" />
              ) : null}
            </span>
            <div className="-mt-0.5">
              <p className={cn("text-[13px]", step.done ? "text-clay-800" : "text-clay-600")}>
                {step.label}
              </p>
              {step.done && step.at ? (
                <p className="num text-[11px] text-clay-600">
                  {new Date(step.at).toLocaleDateString("en-IN", {
                    day: "numeric",
                    month: "short",
                  })}
                </p>
              ) : null}
            </div>
          </li>
        )
      })}
    </ol>
  )
}

/** The compact progress bar used in order lists. */
export function StatusTimelineCompact({ steps }: { steps: TimelineStep[] }) {
  const currentIndex = steps.reduce((last, step, index) => (step.done ? index : last), 0)
  const current = steps[currentIndex]

  return (
    <div>
      <div className="flex items-center gap-1.5">
        {steps.map((step, index) => (
          <span
            key={step.key}
            className={cn(
              "h-[3px] flex-1 rounded-full",
              index <= currentIndex ? "bg-gold-700/60" : "bg-hairline-light"
            )}
            aria-hidden="true"
          />
        ))}
      </div>
      {current ? <p className="mt-2 text-[12px] text-clay-600">{current.label}</p> : null}
    </div>
  )
}
