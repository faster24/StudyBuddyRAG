import { cn } from "@/lib/utils"

type ProgressProps = {
  value: number
  max: number
  label: string
  className?: string
}

function Progress({ value, max, label, className }: ProgressProps) {
  return (
    <div
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={max}
      aria-valuenow={value}
      className={cn("h-2.5 overflow-hidden rounded-full bg-foreground/10", className)}
    >
      <div
        className="h-full w-full origin-left rounded-full bg-primary transition-transform duration-300"
        style={{ transform: `scaleX(${max > 0 ? Math.min(1, value / max) : 0})` }}
      />
    </div>
  )
}

export { Progress }
