"use client"

import { ArrowRight, ArrowUpRight } from "lucide-react"
import { useEffect, useState } from "react"

import { LocalizedLink } from "@modules/design/localized-link"

export type HeroProduct = {
  id: string
  title: string
  handle: string
  image: string | null
}

/**
 * The velvet hero. The photograph rotates through the catalogue's hero pieces
 * on a timer, paused for reduced motion and pausable with the dot controls.
 */
export function Hero({
  countryCode,
  products,
}: {
  countryCode: string
  products: HeroProduct[]
}) {
  const [index, setIndex] = useState(0)
  const active = products[index] ?? products[0]

  useEffect(() => {
    if (products.length < 2) return
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return
    const timer = setInterval(
      () => setIndex((current) => (current + 1) % products.length),
      6500
    )
    return () => clearInterval(timer)
  }, [products.length])

  return (
    <section
      className="crimson-velvet relative isolate min-h-[calc(100svh-108px)] overflow-hidden"
      aria-labelledby="hero-heading"
    >
      <div className="container-page relative z-10 grid min-h-[calc(100svh-108px)] grid-cols-1 items-center gap-10 pb-20 pt-10 lg:grid-cols-[1.05fr_0.95fr] lg:gap-8 lg:pb-14">
        <div className="max-w-[34rem]">
          <p className="mb-4 flex items-center gap-3 text-[12px] font-medium text-white/85">
            <span className="inline-block h-px w-8 bg-gold-300/60" aria-hidden="true" />
            A living tradition, made by hand
          </p>

          <h1
            id="hero-heading"
            className="font-display text-[clamp(38px,5.6vw,76px)] leading-[1.04] text-white"
          >
            Where divinity
            <br />
            meets <span className="italic text-gold-300">art.</span>
          </h1>

          <p className="mt-5 max-w-[38ch] text-[15px] leading-[1.75] text-white/85">
            Sacred sculptures inspired by Indian mythology, temple architecture and
            timeless traditions. Printed with fine temple detail, finished by hand.
          </p>

          <div className="mt-8 flex flex-wrap items-center gap-x-6 gap-y-4">
            <LocalizedLink
              href="/shop"
              countryCode={countryCode}
              className="inline-flex h-12 items-center gap-4 rounded-[2px] bg-saffron-500 px-6 text-[12px] font-semibold text-clay-800 transition-colors duration-200 hover:bg-ember-400"
            >
              Explore collection
              <ArrowUpRight size={15} strokeWidth={2} />
            </LocalizedLink>
            <LocalizedLink
              href="/craft"
              countryCode={countryCode}
              className="group inline-flex items-center gap-3 text-[12px] font-semibold text-white/90 transition-colors hover:text-gold-300"
            >
              Our story
              <ArrowRight
                size={15}
                strokeWidth={2}
                className="text-gold-300/90 transition-transform duration-200 group-hover:translate-x-1"
              />
            </LocalizedLink>
          </div>
        </div>

        <div className="relative mx-auto w-full max-w-[420px] lg:mx-0 lg:justify-self-end">
          <div
            className="pointer-events-none absolute left-1/2 top-1/2 h-[86%] w-[86%] -translate-x-1/2 -translate-y-1/2 rounded-full bg-[radial-gradient(circle,color-mix(in_srgb,var(--color-velvet-glow)_30%,transparent),transparent_68%)] blur-2xl"
            aria-hidden="true"
          />
          {active ? (
            <LocalizedLink
              href={`/products/${active.handle}`}
              countryCode={countryCode}
              className="group relative block overflow-hidden rounded-card border border-gold-300/40 shadow-[0_30px_70px_-30px_var(--color-velvet-ink)]"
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
              <div className="absolute inset-x-0 bottom-0 flex items-end justify-between gap-3 bg-gradient-to-t from-velvet-ink/85 via-velvet-ink/35 to-transparent px-4 pb-4 pt-16">
                <p className="min-w-0 truncate font-display text-[16px] leading-tight text-white">
                  {active.title}
                </p>
                <span className="grid size-8 shrink-0 place-items-center rounded-full border border-gold-300/50 text-gold-300 transition-colors group-hover:border-gold-300 group-hover:bg-gold-300 group-hover:text-velvet-ink">
                  <ArrowUpRight size={14} strokeWidth={2} />
                </span>
              </div>
            </LocalizedLink>
          ) : null}
        </div>
      </div>

      <div className="container-page pointer-events-none absolute inset-x-0 bottom-6 z-10">
        <div className="flex items-center gap-2.5 text-[12px] text-white/70">
          <span className="num text-gold-300">
            {String(Math.min(index + 1, Math.max(products.length, 1))).padStart(2, "0")}
          </span>
          <span aria-hidden="true">/</span>
          <span className="num">{String(Math.max(products.length, 1)).padStart(2, "0")}</span>
          <span className="mx-1 hidden h-px w-10 bg-white/30 sm:block" aria-hidden="true" />
          <span className="hidden sm:inline">The art of the sacred</span>
        </div>
      </div>

      {products.length > 1 ? (
        <div className="absolute bottom-6 left-1/2 z-20 flex -translate-x-1/2 gap-1.5 md:left-auto md:right-10 md:translate-x-0">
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
    </section>
  )
}
