import { Reveal } from "@modules/design/reveal"

const stages = [
  {
    n: "01",
    name: "Sculpt",
    body: "Each form is modelled in three dimensions first, then checked for crown, ornament and base detail before anything is printed.",
  },
  {
    n: "02",
    name: "Print",
    body: "Printed at 0.2 mm resolution so fine temple carving survives. Wall thickness is chosen for the size of the piece.",
  },
  {
    n: "03",
    name: "Finish",
    body: "Hand-finished in a warm bronze tone. Crowns and recesses are darkened so the detail reads at arm's length.",
  },
  {
    n: "04",
    name: "Pack",
    body: "Sleeved, cushioned in shock-proof foam and boxed. Dispatched via Delhivery with a live waybill number.",
  },
]

/** The four stages, as an ordered list so the sequence is real structure. */
export function CraftProcess() {
  return (
    <section
      className="border-y border-hairline-light bg-white py-16 md:py-20"
      aria-labelledby="craft-heading"
    >
      <div className="container-page">
        <Reveal>
          <h2
            id="craft-heading"
            className="max-w-[22ch] font-display text-[clamp(26px,3.4vw,40px)] leading-[1.1] text-clay-800"
          >
            Made in four movements.
          </h2>
          <p className="mt-3 max-w-[52ch] text-[14px] leading-relaxed text-clay-600">
            Nothing here is cast in one piece. Each stage is a decision the next stage has to
            live with.
          </p>
        </Reveal>

        <ol className="mt-10 grid gap-8 md:grid-cols-4 md:gap-6">
          {stages.map((stage) => (
            <li key={stage.n} className="border-t border-hairline-light pt-5">
              <span className="num text-[12px] font-semibold text-kumkum-500">{stage.n}</span>
              <h3 className="mt-2 font-display text-[clamp(20px,2.2vw,25px)] leading-tight text-clay-800">
                {stage.name}
              </h3>
              <p className="mt-2 text-[13px] leading-[1.7] text-clay-600">{stage.body}</p>
            </li>
          ))}
        </ol>
      </div>
    </section>
  )
}
