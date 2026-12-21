import * as React from "react"
import { cn } from "cn"

function Textarea({ className, ...props }: React.ComponentProps<"textarea">) {
  return (
    <textarea
      data-slot="textarea"
      className={cn(
        "flex field-sizing-content min-h-16 w-full rounded-xl border border-[#262B3D] bg-[#161923] px-3 py-2 text-base text-[#F8FAFC] transition-colors outline-none placeholder:text-[#94A3B8] focus-visible:border-[#F97316] focus-visible:ring-3 focus-visible:ring-[#F97316]/25 disabled:cursor-not-allowed disabled:opacity-50 aria-invalid:border-destructive aria-invalid:ring-3 aria-invalid:ring-destructive/20 md:text-sm",
        className
      )}
      {...props}
    />
  )
}

export { Textarea }
