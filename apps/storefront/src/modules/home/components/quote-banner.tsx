/** The closing quote banner: one statement, generous space. */
export function QuoteBanner() {
  return (
    <section className="crimson-velvet py-16 md:py-20">
      <div className="container-page max-w-3xl text-center">
        <p aria-hidden="true" className="font-display text-[44px] leading-none text-gold-300/70">
          &ldquo;
        </p>
        <blockquote className="mt-2 font-display text-[clamp(22px,2.8vw,32px)] leading-[1.45] text-white">
          Every sacred object holds a story.
          <br />
          We simply help it find its form.
        </blockquote>
        <p className="mt-5 text-[12px] text-white/65">Rooted in India, made for your home</p>
      </div>
    </section>
  )
}
