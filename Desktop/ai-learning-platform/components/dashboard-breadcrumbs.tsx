'use client'

import Link from 'next/link'
import { ChevronRight } from 'lucide-react'
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from '@/components/ui/breadcrumb'
import type { BackBreadcrumb } from '@/lib/back-navigation'

export function DashboardBreadcrumbs({
  items,
  className,
}: {
  items: BackBreadcrumb[]
  className?: string
}) {
  if (items.length === 0) return null

  return (
    <Breadcrumb className={className}>
      <BreadcrumbList className="flex-nowrap overflow-hidden min-w-0 flex-1">
        {items.map((crumb, index) => {
          const isLast = index === items.length - 1
          return (
            <span
              key={`${crumb.label}-${index}`}
              className="inline-flex items-center gap-1.5 shrink-0 last:shrink last:min-w-0"
            >
              {index > 0 && (
                <BreadcrumbSeparator className="hidden sm:inline-flex">
                  <ChevronRight className="h-3.5 w-3.5" />
                </BreadcrumbSeparator>
              )}
              <BreadcrumbItem className="min-w-0">
                {crumb.href && !isLast ? (
                  <BreadcrumbLink asChild>
                    <Link
                      href={crumb.href}
                      className="truncate max-w-[8rem] sm:max-w-[12rem]"
                    >
                      {crumb.label}
                    </Link>
                  </BreadcrumbLink>
                ) : (
                  <BreadcrumbPage className="truncate max-w-[10rem] sm:max-w-[16rem]">
                    {crumb.label}
                  </BreadcrumbPage>
                )}
              </BreadcrumbItem>
            </span>
          )
        })}
      </BreadcrumbList>
    </Breadcrumb>
  )
}
