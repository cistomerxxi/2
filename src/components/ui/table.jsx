import { cn } from "@/lib/utils"

export function Table({ className, ...props }) {
  return (
    <div className="relative w-full overflow-x-auto">
      <table className={cn("w-full caption-bottom text-sm", className)} {...props} />
    </div>
  )
}
export const TableHeader = ({ className, ...p }) => (
  <thead className={cn("bg-muted/60 [&_tr]:border-b", className)} {...p} />
)
export const TableBody = ({ className, ...p }) => (
  <tbody className={cn("[&_tr:last-child]:border-0", className)} {...p} />
)
export const TableFooter = ({ className, ...p }) => (
  <tfoot className={cn("border-t bg-muted/50 font-semibold", className)} {...p} />
)
export const TableRow = ({ className, ...p }) => (
  <tr className={cn("border-b transition-colors hover:bg-muted/40", className)} {...p} />
)
export const TableHead = ({ className, ...p }) => (
  <th
    className={cn(
      "h-10 px-3 text-left align-middle text-xs font-semibold tracking-wide whitespace-nowrap text-muted-foreground uppercase",
      className,
    )}
    {...p}
  />
)
export const TableCell = ({ className, ...p }) => (
  <td className={cn("px-3 py-2.5 align-middle", className)} {...p} />
)
