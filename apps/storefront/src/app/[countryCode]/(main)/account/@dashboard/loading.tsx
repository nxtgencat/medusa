import { Skeleton } from "@modules/design/skeleton"

/** Loading state for the account area: nav rail plus content blocks. */
export default function Loading() {
  return (
    <div className="container-page py-8 md:py-10" aria-busy="true" aria-label="Loading account">
      <Skeleton className="h-4 w-40" />
      <Skeleton className="mt-3 h-10 w-64" />
      <div className="mt-7 grid gap-7 lg:grid-cols-[200px_1fr] lg:gap-12">
        <div className="flex gap-2 lg:flex-col">
          {Array.from({ length: 4 }).map((_, index) => (
            <Skeleton key={index} className="h-8 w-28" />
          ))}
        </div>
        <div className="space-y-3">
          <Skeleton className="h-28 w-full" />
          <Skeleton className="h-28 w-full" />
        </div>
      </div>
    </div>
  )
}
