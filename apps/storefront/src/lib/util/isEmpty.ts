export const isObject = (input: unknown) =>
  typeof input === "object" && input !== null && !Array.isArray(input)

export const isArray = (input: unknown) => Array.isArray(input)

export const isEmpty = (input: unknown) =>
  input === null ||
  input === undefined ||
  (typeof input === "string" && input.trim() === "") ||
  (isArray(input) && input.length === 0) ||
  (isObject(input) && Object.keys(input as object).length === 0)
