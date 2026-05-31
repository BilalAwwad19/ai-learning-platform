"use client"

import Link from "next/link"
import { ArrowRight } from "lucide-react"

import { Button } from "@/components/ui/button"
import { courseHref, courseResumeHref } from "@/lib/routes"
import type { CourseWithModules } from "@/lib/types"

type CourseNavigateButtonProps = {
  course: CourseWithModules
  /** When true, navigates to the resume lesson. Use only for Continue Learning actions. */
  resume?: boolean
  className?: string
  children: React.ReactNode
}

export function CourseNavigateButton({
  course,
  resume = false,
  className,
  children,
}: CourseNavigateButtonProps) {
  const targetUrl = resume ? courseResumeHref(course) : courseHref(course)

  if (!targetUrl) {
    return (
      <Button type="button" className={className} disabled>
        {children}
      </Button>
    )
  }

  return (
    <Button asChild className={className}>
      <Link href={targetUrl}>
        {children}
        <ArrowRight className="w-4 h-4 ml-2" />
      </Link>
    </Button>
  )
}
