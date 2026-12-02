"use client"

import { Accordion as AccordionPrimitive } from "radix-ui"
import { Plus } from "lucide-react"

import { cn } from "@lib/design/cn"

export const Accordion = AccordionPrimitive.Root

export function AccordionItem({
  value,
  trigger,
  children,
}: {
  value: string
  trigger: React.ReactNode
  children: React.ReactNode
}) {
  return (
    <AccordionPrimitive.Item
      value={value}
      className="group border-b border-hairline-light"
    >
      <AccordionPrimitive.Header>
        <AccordionPrimitive.Trigger className="flex w-full items-center justify-between gap-6 py-4 text-left text-[14px] font-medium text-clay-800 transition-colors hover:text-kumkum-500">
          <span>{trigger}</span>
          <Plus
            size={16}
            strokeWidth={1.8}
            className="shrink-0 transition-transform duration-300 ease-out group-data-[state=open]:rotate-45"
            aria-hidden="true"
          />
        </AccordionPrimitive.Trigger>
      </AccordionPrimitive.Header>
      <AccordionPrimitive.Content className="overflow-hidden">
        <div className="pb-5 pr-8 text-[13.5px] leading-relaxed text-clay-600">
          {children}
        </div>
      </AccordionPrimitive.Content>
    </AccordionPrimitive.Item>
  )
}
