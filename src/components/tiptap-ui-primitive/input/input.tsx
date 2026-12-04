// Vendored from Tiptap UI Components (MIT, https://github.com/ueberdosis/tiptap-ui-components).
"use client"

import { cn } from "@/components/tiptap-utils"
import "@/components/tiptap-ui-primitive/input/input.scss"

function Input({ className, type, ...props }: React.ComponentProps<"input">) {
  return (
    <input
      type={type}
      data-slot="tiptap-input"
      className={cn("tiptap-input", className)}
      {...props}
    />
  )
}

export { Input }
