/** One-line error text, used by every payment path. */
export default function ErrorMessage({
  error,
  "data-testid": dataTestId,
}: {
  error?: string | null
  "data-testid"?: string
}) {
  if (!error) return null

  return (
    <p
      role="alert"
      className="pt-2 text-[12px] leading-snug text-kumkum-500"
      data-testid={dataTestId}
    >
      {error}
    </p>
  )
}
