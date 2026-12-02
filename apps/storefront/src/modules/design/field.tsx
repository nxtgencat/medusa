import { forwardRef, useId } from "react"

import { cn } from "@lib/design/cn"

export interface FieldProps {
  label: string
  hint?: string
  error?: string | null
  optional?: boolean
  children: (props: {
    id: string
    describedBy: string | undefined
    invalid: boolean
  }) => React.ReactNode
  className?: string
}

/** A labelled control with hint and error wiring, matching the source UI. */
export function Field({
  label,
  hint,
  error,
  optional,
  children,
  className,
}: FieldProps) {
  const id = useId()
  const hintId = hint ? `${id}-hint` : undefined
  const errorId = error ? `${id}-error` : undefined
  const describedBy = [hintId, errorId].filter(Boolean).join(" ") || undefined

  return (
    <div className={cn("flex flex-col gap-1.5", className)}>
      <label htmlFor={id} className="text-[12.5px] font-medium text-clay-800">
        {label}
        {optional ? (
          <span className="ml-1.5 font-normal text-clay-600">optional</span>
        ) : null}
      </label>
      {children({ id, describedBy, invalid: Boolean(error) })}
      {hint && !error ? (
        <p id={hintId} className="text-[12px] text-clay-600">
          {hint}
        </p>
      ) : null}
      {error ? (
        <p id={errorId} role="alert" className="text-[12px] text-kumkum-500">
          {error}
        </p>
      ) : null}
    </div>
  )
}

const inputBase = [
  "w-full rounded-ctl border px-3.5 text-[16px] outline-none",
  "transition-[border-color,background-color,box-shadow] duration-150",
  "disabled:opacity-50",
].join(" ")

export const Input = forwardRef<
  HTMLInputElement,
  React.InputHTMLAttributes<HTMLInputElement> & { invalid?: boolean }
>(function Input({ className, invalid, ...rest }, ref) {
  return (
    <input
      ref={ref}
      aria-invalid={invalid || undefined}
      className={cn(
        inputBase,
        "h-11 border-hairline-light bg-white text-clay-800 placeholder:text-clay-600/60 focus:border-kumkum-500/60",
        invalid && "border-kumkum-500/70",
        className
      )}
      {...rest}
    />
  )
})

export const Textarea = forwardRef<
  HTMLTextAreaElement,
  React.TextareaHTMLAttributes<HTMLTextAreaElement> & { invalid?: boolean }
>(function Textarea({ className, invalid, ...rest }, ref) {
  return (
    <textarea
      ref={ref}
      aria-invalid={invalid || undefined}
      className={cn(
        inputBase,
        "min-h-24 resize-y border-hairline-light bg-white py-2.5 leading-relaxed text-clay-800 placeholder:text-clay-600/60 focus:border-kumkum-500/60",
        invalid && "border-kumkum-500/70",
        className
      )}
      {...rest}
    />
  )
})
