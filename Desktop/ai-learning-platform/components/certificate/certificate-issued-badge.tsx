import { CheckCircle2 } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { cn } from '@/lib/utils'

export function CertificateIssuedBadge({ className }: { className?: string }) {
  return (
    <Badge
      variant="secondary"
      className={cn(
        'gap-1 bg-green-100 text-green-800 dark:bg-green-950 dark:text-green-300',
        className
      )}
    >
      <CheckCircle2 className="h-3.5 w-3.5" />
      Verified completion
    </Badge>
  )
}
