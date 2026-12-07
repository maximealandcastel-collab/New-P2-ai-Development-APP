import * as React from "react"
import { cn } from "@/lib/utils"

const Input = React.forwardRef<HTMLInputElement, React.ComponentProps<"input">>(
  ({ className, type, ...props }, ref) => {
    return (
      <input
        type={type}
        className={cn(
          "flex h-[58px] w-full rounded-xl border border-gray-200 bg-white px-4 text-[15px] font-medium text-gray-900 placeholder:text-gray-400 placeholder:font-normal shadow-none transition-all duration-200 hover:border-gray-300 focus-visible:outline-none focus-visible:border-[#ff6b1a] focus-visible:ring-2 focus-visible:ring-[#ff6b1a]/[0.12] disabled:cursor-not-allowed disabled:opacity-50 file:border-0 file:bg-transparent file:text-sm file:font-medium",
          className
        )}
        ref={ref}
        {...props}
      />
    )
  }
)
Input.displayName = "Input"

export { Input }
