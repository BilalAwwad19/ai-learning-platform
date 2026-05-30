import type { LucideIcon } from "lucide-react"
import type { ReactNode } from "react"

import { Card, CardContent } from "@/components/ui/card"
import { ds } from "@/lib/design-system"
import { cn } from "@/lib/utils"

type DashboardStatCardProps = {
  icon: LucideIcon
  value: ReactNode
  label: string
  iconClassName?: string
  iconContainerClassName?: string
}

export function DashboardStatCard({
  icon: Icon,
  value,
  label,
  iconClassName,
  iconContainerClassName,
}: DashboardStatCardProps) {
  return (
    <Card className="gap-4 py-4">
      <CardContent className="flex items-center gap-3">
        <div className={cn(ds.surface.iconBox, iconContainerClassName ?? "bg-primary/10")}>
          <Icon className={cn("size-5 text-primary", iconClassName)} />
        </div>
        <div className="min-w-0">
          <p className={ds.typography.stat}>{value}</p>
          <p className={ds.typography.caption}>{label}</p>
        </div>
      </CardContent>
    </Card>
  )
}
