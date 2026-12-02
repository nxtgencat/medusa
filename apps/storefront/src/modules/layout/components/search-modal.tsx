"use client"

import { ArrowRight, Search as SearchIcon, X } from "lucide-react"
import { useRouter } from "next/navigation"
import { useEffect, useRef, useState } from "react"

import { formatMoney } from "@lib/brand"

import { LocalizedLink } from "@modules/design/localized-link"

import { searchProducts, type SearchHit } from "../actions/search"

const POPULAR = ["Nataraja", "Shiva", "Lakshmi", "Hanuman", "Gopuram"]

/**
 * Modal search. Opens from the header, debounces the Medusa query, supports
 * arrow keys and Enter, and hands the full query to the results page.
 */
export function SearchModal({ countryCode }: { countryCode: string }) {
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState("")
  const [hits, setHits] = useState<SearchHit[]>([])
  const [loading, setLoading] = useState(false)
  const [active, setActive] = useState(-1)
  const inputRef = useRef<HTMLInputElement>(null)
  const router = useRouter()

  useEffect(() => {
    const handler = () => setOpen(true)
    window.addEventListener("srishti:open-search", handler)
    return () => window.removeEventListener("srishti:open-search", handler)
  }, [])

  useEffect(() => {
    if (!open) return
    const timer = setTimeout(() => inputRef.current?.focus(), 60)
    const previous = document.body.style.overflow
    document.body.style.overflow = "hidden"
    return () => {
      clearTimeout(timer)
      document.body.style.overflow = previous
    }
  }, [open])

  useEffect(() => {
    if (!open) return
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false)
    }
    document.addEventListener("keydown", onKey)
    return () => document.removeEventListener("keydown", onKey)
  }, [open])

  useEffect(() => {
    if (!open) return
    const term = query.trim()
    const timer = setTimeout(async () => {
      if (!term) {
        setHits([])
        setLoading(false)
        return
      }
      setLoading(true)
      try {
        const results = await searchProducts({ query: term, countryCode })
        setHits(results)
      } finally {
        setLoading(false)
      }
    }, term ? 200 : 0)
    return () => clearTimeout(timer)
  }, [query, countryCode, open])

  const commit = (term: string) => {
    const trimmed = term.trim()
    if (!trimmed) return
    setOpen(false)
    router.push(`/${countryCode}/search?q=${encodeURIComponent(trimmed)}`)
  }

  const onKeyDown = (event: React.KeyboardEvent<HTMLInputElement>) => {
    if (event.key === "ArrowDown") {
      event.preventDefault()
      setActive((index) => Math.min(hits.length - 1, index + 1))
    } else if (event.key === "ArrowUp") {
      event.preventDefault()
      setActive((index) => Math.max(-1, index - 1))
    } else if (event.key === "Enter") {
      const hit = hits[active]
      if (hit) {
        setOpen(false)
        router.push(`/${countryCode}/products/${hit.handle}`)
      } else {
        commit(query)
      }
    }
  }

  if (!open) return null

  return (
    <div
      className="fixed inset-0 z-50"
      role="dialog"
      aria-modal="true"
      aria-label="Search"
      data-testid="search-drawer"
    >
      <button
        type="button"
        className="absolute inset-0 bg-clay-800/35"
        onClick={() => setOpen(false)}
        aria-label="Close search"
        tabIndex={-1}
      />
      <div className="relative mx-auto mt-[10vh] w-[calc(100%-32px)] max-w-2xl">
        <div className="overflow-hidden rounded-[14px] border border-hairline-light bg-white shadow-deep">
          <div className="flex items-center gap-3 border-b border-hairline-light px-4">
            <SearchIcon size={18} strokeWidth={1.7} className="shrink-0 text-clay-600" />
            <input
              ref={inputRef}
              value={query}
              onChange={(event) => {
                setQuery(event.target.value)
                setActive(-1)
              }}
              onKeyDown={onKeyDown}
              placeholder="Search sculptures, deities, realms…"
              className="h-14 w-full bg-transparent text-[17px] text-clay-800 outline-none placeholder:text-clay-600/60"
              aria-label="Search the catalogue"
              role="combobox"
              aria-expanded={hits.length > 0}
              aria-controls="search-results"
              autoComplete="off"
              data-testid="search-input"
            />
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="grid size-8 shrink-0 place-items-center rounded-full text-clay-600 hover:bg-sandal-100 hover:text-clay-800"
              aria-label="Close search"
              data-testid="close-search-drawer"
            >
              <X size={16} strokeWidth={1.8} />
            </button>
          </div>

          <div
            id="search-results"
            className="max-h-[62vh] overflow-y-auto p-3"
            role="listbox"
            aria-label="Results"
            data-testid="search-results"
          >
            {query.trim() === "" ? (
              <div className="grid gap-6 p-2 sm:grid-cols-2">
                <div>
                  <p className="text-[12px] font-medium text-clay-600">Often looked for</p>
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {POPULAR.map((term) => (
                      <button
                        key={term}
                        type="button"
                        onClick={() => commit(term)}
                        className="rounded-full border border-hairline-light px-3 py-1.5 text-[12.5px] text-clay-600 transition-colors hover:border-kumkum-500/40 hover:text-clay-800"
                      >
                        {term}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            ) : loading ? (
              <p className="p-2 text-[13px] text-clay-600" data-testid="search-loading">
                Looking…
              </p>
            ) : hits.length === 0 ? (
              <div className="p-2" data-testid="search-no-results">
                <p className="text-[14px] text-clay-800">Nothing matches “{query}”.</p>
                <p className="mt-1 text-[13px] text-clay-600">
                  Try a deity&apos;s name, a realm, or a material.
                </p>
              </div>
            ) : (
              <ul className="flex flex-col">
                {hits.map((hit, index) => (
                  <li
                    key={hit.id}
                    id={`search-result-${index}`}
                    role="option"
                    aria-selected={active === index}
                  >
                    <LocalizedLink
                      href={`/products/${hit.handle}`}
                      countryCode={countryCode}
                      onClick={() => setOpen(false)}
                      onMouseEnter={() => setActive(index)}
                      className={`flex items-center gap-3.5 rounded-ctl px-2.5 py-2 transition-colors ${
                        active === index ? "bg-sandal-100" : "hover:bg-sandal-100/70"
                      }`}
                      data-testid="search-hit-link"
                    >
                      <div className="crimson-velvet size-11 shrink-0 overflow-hidden rounded-inner border border-hairline-light">
                        {hit.image ? (
                          <img src={hit.image} alt="" className="h-full w-full object-cover" />
                        ) : null}
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-[13.5px] text-clay-800">{hit.title}</p>
                        <p className="truncate text-[12px] text-clay-600">{hit.line}</p>
                      </div>
                      <span className="num shrink-0 text-[13px] text-clay-800">
                        {formatMoney(hit.pricePaise)}
                      </span>
                    </LocalizedLink>
                  </li>
                ))}
                <li className="mt-1 border-t border-hairline-light pt-1">
                  <button
                    type="button"
                    onClick={() => commit(query)}
                    className="flex w-full items-center justify-between rounded-ctl px-2.5 py-2.5 text-left text-[13px] text-kumkum-500 hover:bg-sandal-100"
                  >
                    See all results
                    <ArrowRight size={14} strokeWidth={1.8} />
                  </button>
                </li>
              </ul>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
