export function ListingHeader({
  eyebrow,
  title,
  line,
  meta,
}: {
  eyebrow?: string
  title: string
  line: string
  meta?: string
}) {
  return (
    <header className="border-b border-hairline-light bg-white">
      <div className="container-page pb-9 pt-10 md:pb-12 md:pt-14">
        {eyebrow ? <p className="text-[12px] font-medium text-kumkum-500">{eyebrow}</p> : null}
        <h1 className="mt-2 max-w-[24ch] font-display text-[clamp(30px,4vw,46px)] leading-[1.08] text-clay-800">
          {title}
        </h1>
        <div className="mt-3 flex flex-wrap items-end gap-x-6 gap-y-2">
          <p className="max-w-[52ch] text-[14px] leading-relaxed text-clay-600">{line}</p>
          {meta ? <p className="num text-[12.5px] text-clay-600">{meta}</p> : null}
        </div>
      </div>
    </header>
  )
}
