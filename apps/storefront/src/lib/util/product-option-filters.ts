/** The variant option ids parsed from the listing's URL search params. */
export type OptionValueIds = string[]

export const OPTION_VALUE_QUERY_KEY = "optionValueIds"

/** Reads `optionValueIds` from a search param, accepting one or many. */
export const parseOptionValueIds = (
  searchParams: Record<string, string | string[] | undefined>
): OptionValueIds => {
  const value = searchParams[OPTION_VALUE_QUERY_KEY]
  const list = Array.isArray(value) ? value : value ? [value] : []
  return list.flatMap((entry) => entry.split(",")).filter(Boolean)
}
