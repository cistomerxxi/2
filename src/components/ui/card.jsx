import { cn } from "@/lib/utils"

export function Card({ className, ...props }) {
  return (
    <div
      data-slot="card"
      className={cn("rounded-xl border bg-card text-card-foreground shadow-xs", className)}
      {...props}
    />
  )
}

export function CardHeader({ className, ...props }) {
  return <div className={cn("flex flex-col gap-1 px-5 pt-5", className)} {...props} />
}

export function CardTitle({ className, ...props }) {
  return <h3 className={cn("leading-none font-bold tracking-tight", className)} {...props} />
}

export function CardDescription({ className, ...props }) {
  return <p className={cn("text-sm text-muted-foreground", className)} {...props} />
}

export function CardContent({ className, ...props }) {
  return <div className={cn("p-5", className)} {...props} />
}
