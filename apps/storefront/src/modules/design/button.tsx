import { cva, type VariantProps } from "class-variance-authority"
import { forwardRef } from "react"

import { cn } from "@lib/design/cn"

/**
 * The store's button. Every pill in the UI is this component: the source UI
 * defines one cva recipe and reuses it, and so does the migration.
 */
const button = cva(
  [
    "relative inline-flex items-center justify-center gap-2 whitespace-nowrap select-none",
    "font-sans font-semibold",
    "transition-[transform,background-color,color,border-color,box-shadow,opacity] duration-200",
    "ease-out",
    "active:scale-[0.97] disabled:pointer-events-none disabled:opacity-45",
    "focus-visible:outline-2 focus-visible:outline-offset-2",
  ].join(" "),
  {
    variants: {
      variant: {
        primary:
          "rounded-full bg-kumkum-500 text-white hover:bg-kumkum-700 focus-visible:outline-kumkum-500",
        light:
          "rounded-full bg-kumkum-500 text-white hover:bg-kumkum-700 focus-visible:outline-kumkum-500",
        dark: "rounded-full bg-clay-800 text-white hover:bg-clay-800/90 focus-visible:outline-clay-800",
        outline:
          "rounded-full border border-hairline-light bg-white text-clay-800 hover:border-clay-800/30 hover:bg-sandal-50 focus-visible:outline-clay-800",
        "light-outline":
          "rounded-full border border-hairline-light bg-white text-clay-800 hover:border-clay-800/30 hover:bg-sandal-50 focus-visible:outline-clay-800",
        ghost:
          "rounded-full bg-transparent text-clay-600 hover:bg-sandal-100 hover:text-clay-800 focus-visible:outline-clay-800",
        link: "bg-transparent px-0 text-clay-800 underline decoration-kumkum-500/40 underline-offset-4 hover:decoration-kumkum-500",
      },
      size: {
        sm: "h-9 px-4 text-[12.5px]",
        md: "h-11 px-5 text-[13.5px]",
        lg: "h-12 px-6 text-[14px]",
        icon: "size-11 rounded-full",
        "icon-sm": "size-9 rounded-full",
      },
      block: { true: "w-full", false: "" },
    },
    defaultVariants: { variant: "primary", size: "md", block: false },
  }
)

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof button> {}

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  { className, variant, size, block, type = "button", ...rest },
  ref
) {
  return (
    <button
      ref={ref}
      type={type}
      className={cn(button({ variant, size, block }), className)}
      {...rest}
    />
  )
})

export { button }
