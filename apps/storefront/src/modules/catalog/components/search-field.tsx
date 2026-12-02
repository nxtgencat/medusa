"use client"

import { Search as SearchIcon } from "lucide-react"
import { useRouter } from "next/navigation"
import { useEffect, useState } from "react"

/**
 * The results page's own search field. Typing updates the query after a short
 * pause so the URL stays shareable and the server keeps doing the search.
 */
export function SearchField({
  initialQuery,
  basePath,
}: {
  initialQuery: string
  basePath: string
}) {
  const router = useRouter()
  const [value, setValue] = useState(initialQuery)

  useEffect(() => {
    setValue(initialQuery)
  }, [initialQuery])

  useEffect(() => {
    const term = value.trim()
    if (term === initialQuery.trim()) return
    const timer = setTimeout(() => {
      const params = new URLSearchParams()
      if (term) params.set("q", term)
      router.replace(`${basePath}${params.toString() ? `?${params}` : ""}`, { scroll: false })
    }, 350)
    return () => clearTimeout(timer)
  }, [value, initialQuery, basePath, router])

  return (
    <div className="mt-6 max-w-xl">
      <label htmlFor="search-page-input" className="sr-only">
        Search
      </label>
      <div className="flex h-12 items-center gap-3 rounded-ctl border border-hairline-light bg-white px-4 focus-within:border-kumkum-500/60">
        <SearchIcon size={16} strokeWidth={1.8} className="shrink-0 text-clay-600" />
        <input
          id="search-page-input"
          value={value}
          onChange={(event) => setValue(event.target.value)}
          placeholder="Nataraja, Shiva, Lakshmi, Gopuram…"
          className="h-full w-full bg-transparent text-[16px] text-clay-800 outline-none placeholder:text-clay-600/60"
          autoComplete="off"
          data-testid="store-search-input"
        />
      </div>
      <noscript>
        <p className="mt-2 text-[12px] text-clay-600">
          Search needs JavaScript; browse the catalogue instead.
        </p>
      </noscript>
    </div>
  )
}
