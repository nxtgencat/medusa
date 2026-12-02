"use client"

import { Select as SelectPrimitive } from "radix-ui"
import { Check, ChevronDown } from "lucide-react"

import { cn } from "@lib/design/cn"

/**
 * The app's dropdown. The source UI replaces native selects because an OS-drawn
 * menu cannot match the store's type, radius or hover.
 */
export function Select<T extends string>({
  id,
  value,
  onValueChange,
  options,
  placeholder = "Select",
  className,
  disabled,
  "aria-label": ariaLabel,
}: {
  id?: string
  value: T
  onValueChange: (value: T) => void
  options: readonly { value: T; label: string }[]
  placeholder?: string
  className?: string
  disabled?: boolean
  "aria-label"?: string
}) {
  return (
    <SelectPrimitive.Root
      value={value}
      onValueChange={(next) => onValueChange(next as T)}
      disabled={disabled}
    >
      <SelectPrimitive.Trigger
        id={id}
        aria-label={ariaLabel}
        className={cn(
          "inline-flex h-9 items-center justify-between gap-2 rounded-full border border-hairline-light bg-white pl-3.5 pr-3 text-[12.5px] text-clay-800",
          "transition-colors hover:border-clay-800/30",
          "data-[state=open]:border-kumkum-500/50",
          "disabled:pointer-events-none disabled:opacity-45",
          className
        )}
      >
        <SelectPrimitive.Value placeholder={placeholder} />
        <SelectPrimitive.Icon asChild>
          <ChevronDown size={13} strokeWidth={1.9} className="shrink-0 text-clay-600" />
        </SelectPrimitive.Icon>
      </SelectPrimitive.Trigger>

      <SelectPrimitive.Portal>
        <SelectPrimitive.Content
          position="popper"
          sideOffset={6}
          align="end"
          className="z-50 min-w-[var(--radix-select-trigger-width)] overflow-hidden rounded-ctl border border-hairline-light bg-white p-1 shadow-deep data-[state=open]:animate-[select-in_140ms_cubic-bezier(0.16,1,0.3,1)]"
        >
          <SelectPrimitive.Viewport>
            {options.map((option) => (
              <SelectPrimitive.Item
                key={option.value}
                value={option.value}
                className="relative flex cursor-pointer select-none items-center justify-between gap-3 rounded-[6px] px-2.5 py-2 text-[12.5px] text-clay-600 outline-none data-[highlighted]:bg-sandal-100 data-[highlighted]:text-clay-800 data-[state=checked]:text-clay-800"
              >
                <SelectPrimitive.ItemText>{option.label}</SelectPrimitive.ItemText>
                <SelectPrimitive.ItemIndicator>
                  <Check size={13} strokeWidth={2} className="text-kumkum-500" />
                </SelectPrimitive.ItemIndicator>
              </SelectPrimitive.Item>
            ))}
          </SelectPrimitive.Viewport>
        </SelectPrimitive.Content>
      </SelectPrimitive.Portal>
    </SelectPrimitive.Root>
  )
}
