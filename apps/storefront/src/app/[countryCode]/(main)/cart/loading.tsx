import { Skeleton } from "@modules/design/skeleton"

/** Loading state for the cart: progress strip, lines, and the summary card. */
export default function Loading() {
  return (
    <div className="container-page py-8 md:py-10" aria-busy="true" aria-label="Loading cart">
      <Skeleton className="h-8 w-56" />
      <div className="mt-8 grid gap-10 lg:grid-cols-[minmax(0,1.55fr)_minmax(0,0.9fr)] lg:gap-14">
        <div className="space-y-4">
          <Skeleton className="h-16 w-full" />
          {Array.from({ length: 2 }).map((_, index) => (
            <div key={index} className="flex gap-4">
              <Skeleton className="size-20 shrink-0" />
              <div className="flex-1 space-y-2">
                <Skeleton className="h-4 w-40" />
                <Skeleton className="h-9 w-32" />
              </div>
            </div>
          ))}
        </div>
        <Skeleton className="h-80 w-full" />
      </div>
    </div>
  )
}