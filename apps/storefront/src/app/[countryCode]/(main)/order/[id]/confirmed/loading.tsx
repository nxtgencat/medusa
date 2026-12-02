import { Skeleton } from "@modules/design/skeleton"

/** Loading state for the confirmation: the heading, then the order card. */
export default function Loading() {
  return (
    <div className="bg-sandal-50" aria-busy="true" aria-label="Loading your order">
      <div className="container-page max-w-3xl py-10">
        <Skeleton className="h-3 w-32" />
        <Skeleton className="mt-3 h-12 w-72" />
        <Skeleton className="mt-4 h-4 w-80" />
        <Skeleton className="mt-8 h-20 w-full" />
        <Skeleton className="mt-6 h-40 w-full" />
      </div>
    </div>
  )
}