"use client"

import { ArrowRight, ArrowUpRight } from "lucide-react"
import { useEffect, useState } from "react"

import { LocalizedLink } from "@modules/design/localized-link"

export type HeroProduct = {
  id: string
  title: string
  handle: string
  image: string | null
  /** The realm the piece belongs to, shown on the plate under its name. */
  realm?: string
}

export type HeroMarquee = { label: string; href: string }

/**
 * The velvet hero.
 *
 * Two columns: the words, then the framed piece. The frame is a gold ring on a
 * dark ground with a plate overlapping its lower edge that names the piece and
 * links to it. The counter and the dash pagination are the same control in two
 * places, and the marquee along the bottom is the collection list, scrolling
 * once and stopping for reduced motion.
 */
export function Hero({
  countryCode,
  products,
  marquee,
}: {
  countryCode: string
  products: HeroProduct[]
  marquee: HeroMarquee[]
}) {
  const [index, setIndex] = useState(0)
  const [paused, setPaused] = useState(false)
  const active = products[index] ?? products[0]

  useEffect(() => {
    if (products.length < 2 || paused) return
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return
    const timer = setInterval(
      () => setIndex((current) => (current + 1) % products.length),
      6500
    )
    return () => clearInterval(timer)
  }, [products.length, paused])

  const total = String(Math.max(products.length, 1)).padStart(2, "0")
  const current = String(Math.min(index + 1, Math.max(products.length, 1))).padStart(2, "0")

  return (
    <section
      className="crimson-velvet relative isolate overflow-hidden"
      aria-labelledby="hero-heading"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
    >
      <div className="container-page relative z-10 grid grid-cols-1 items-center gap-12 pb-16 pt-10 lg:grid-cols-[1.02fr_0.98fr] lg:gap-6 lg:pb-12 lg:pt-10">
        <div className="max-w-[36rem]">
          <p className="flex items-center gap-3 text-[11.5px] font-medium uppercase tracking-[0.18em] text-white/85">
            <span className="inline-block h-px w-9 bg-gold-300/70" aria-hidden="true" />
            A living tradition, made by hand
          </p>

          <h1
            id="hero-heading"
            className="mt-5 font-display text-[clamp(40px,5.4vw,70px)] leading-[1.03] text-white"
          >
            Where divinity
            <br />
            meets <span className="italic text-gold-300">art.</span>
          </h1>

          <p className="mt-5 max-w-[40ch] text-[15px] leading-[1.7] text-white/85">
            Sacred sculptures inspired by Indian mythology, temple architecture and
            timeless traditions. Printed with fine temple detail, finished by hand.
          </p>

          <div className="mt-8 flex flex-wrap items-center gap-x-6 gap-y-4">
            <LocalizedLink
              href="/shop"
              countryCode={countryCode}
              className="inline-flex h-12 items-center gap-4 rounded-full bg-saffron-500 px-7 text-[13px] font-semibold text-clay-800 transition-colors duration-200 hover:bg-ember-400"
            >
              Explore collection
              <ArrowUpRight size={15} strokeWidth={2} />
            </LocalizedLink>
            <LocalizedLink
              href="/craft"
              countryCode={countryCode}
              className="group inline-flex items-center gap-3 border-b border-white/40 pb-0.5 text-[13px] font-semibold text-white/90 transition-colors hover:border-gold-300 hover:text-gold-300"
            >
              Our story
              <ArrowRight
                size={15}
                strokeWidth={2}
                className="transition-transform duration-200 group-hover:translate-x-1"
              />
            </LocalizedLink>
          </div>
        </div>

        <div className="relative mx-auto w-full max-w-[382px] lg:mx-0 lg:justify-self-end">
          {/* The ring behind the piece: two hairlines and a soft gold glow. */}
          <div
            className="pointer-events-none absolute left-1/2 top-1/2 h-[92%] w-[92%] -translate-x-1/2 -translate-y-1/2 rounded-full bg-[radial-gradient(circle,color-mix(in_srgb,var(--color-velvet-glow)_28%,transparent),transparent_66%)] blur-2xl"
            aria-hidden="true"
          />
          <div
            className="pointer-events-none absolute left-1/2 top-1/2 aspect-square w-[112%] -translate-x-1/2 -translate-y-1/2 rounded-full border border-gold-300/25"
            aria-hidden="true"
          />
          <div
            className="pointer-events-none absolute left-1/2 top-1/2 aspect-square w-[124%] -translate-x-1/2 -translate-y-1/2 rounded-full border border-white/10"
            aria-hidden="true"
          />

          {active ? (
            <div className="relative">
              <LocalizedLink
                href={`/products/${active.handle}`}
                countryCode={countryCode}
                className="group relative block overflow-hidden rounded-[10px] border border-gold-300/45 shadow-[0_30px_80px_-30px_var(--color-velvet-ink)]"
                aria-label={active.title}
              >
                <div className="relative aspect-square w-full overflow-hidden bg-velvet-deep">
                  {products.map((product, slideIndex) =>
                    product.image ? (
                      <img
                        key={product.id}
                        src={product.image}
                        alt={slideIndex === index ? product.title : ""}
                        aria-hidden={slideIndex !== index}
                        loading={slideIndex === 0 ? "eager" : "lazy"}
                        className={`absolute inset-0 h-full w-full object-cover transition-opacity duration-700 ease-sanctum ${
                          slideIndex === index ? "opacity-100" : "opacity-0"
                        }`}
                      />
                    ) : null
                  )}
                </div>
              </LocalizedLink>

              {/* The plate overlaps the frame's lower edge, as in the reference. */}
              <div className="absolute -bottom-5 left-1/2 flex w-[86%] max-w-[300px] -translate-x-1/2 items-center justify-between gap-3 rounded-[12px] border border-gold-300/25 bg-velvet-ink/85 px-4 py-3 backdrop-blur-sm">
                <div className="min-w-0">
                  <LocalizedLink
                    href={`/products/${active.handle}`}
                    countryCode={countryCode}
                    className="block truncate font-display text-[16px] leading-tight text-white transition-colors hover:text-gold-300"
                  >
                    {active.title}
                  </LocalizedLink>
                  <p className="mt-0.5 truncate text-[12px] text-white/60">
                    {active.realm ?? "The piece in focus"}
                  </p>
                </div>
                <LocalizedLink
                  href={`/products/${active.handle}`}
                  countryCode={countryCode}
                  aria-label={`View ${active.title}`}
                  className="grid size-9 shrink-0 place-items-center rounded-full bg-gold-300 text-velvet-ink transition-colors hover:bg-ember-400"
                >
                  <ArrowUpRight size={15} strokeWidth={2.2} />
                </LocalizedLink>
              </div>
            </div>
          ) : null}
        </div>
      </div>

      <div className="container-page relative z-10 pb-8">
        <div className="flex items-center justify-between gap-6 border-t border-white/15 pt-5">
          <div className="flex items-center gap-2.5 text-[12px] text-white/70">
            <span className="num text-gold-300">{current}</span>
            <span aria-hidden="true">/</span>
            <span className="num">{total}</span>
            <span className="mx-2 hidden h-px w-12 bg-white/30 sm:block" aria-hidden="true" />
            <span className="hidden sm:inline">The art of the sacred</span>
          </div>

          {products.length > 1 ? (
            <div className="flex gap-1.5">
              {products.map((product, dotIndex) => (
                <button
                  key={product.id}
                  type="button"
                  onClick={() => setIndex(dotIndex)}
                  aria-label={`Show ${product.title}`}
                  aria-current={dotIndex === index}
                  className={
                    dotIndex === index
                      ? "h-[3px] w-6 rounded-full bg-gold-300 transition-[inline-size] duration-300"
                      : "h-[3px] w-3 rounded-full bg-white/35 transition-[inline-size] duration-300 hover:bg-white/60"
                  }
                />
              ))}
            </div>
          ) : null}
        </div>
      </div>

      {marquee.length > 0 ? (
        <div className="hero-marquee border-t border-white/15 py-3.5" aria-hidden="true">
          <div className="hero-marquee-track">
            {[0, 1, 2, 3].map((pass) => (
              <div key={pass} className="flex shrink-0 items-center">
                {marquee.map((item) => (
                  <span
                    key={`${pass}-${item.label}`}
                    className="flex items-center whitespace-nowrap"
                  >
                    <span
                      className="px-5 font-display text-[17px] italic"
                      style={{ color: "color-mix(in srgb, var(--color-gold-300) 88%, transparent)" }}
                    >
                      {item.label}
                    </span>
                    <span
                      className="text-[11px]"
                      style={{ color: "color-mix(in srgb, var(--color-gold-300) 45%, transparent)" }}
                    >
                      &#10022;
                    </span>
                  </span>
                ))}
              </div>
            ))}
          </div>
        </div>
      ) : null}
    </section>
  )
}
