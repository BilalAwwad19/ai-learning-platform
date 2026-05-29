"use client"

import { usePathname } from "next/navigation"

import { MainWithBackNav } from "@/components/main-with-back-nav"
import { Navbar } from "@/components/navbar"
import { Sidebar } from "@/components/sidebar"

const LESSON_PAGE_PATTERN = /\/courses\/[^/]+\/lessons\/[^/]+$/

export function DashboardChrome({ children }: { children: React.ReactNode }) {
  const pathname = usePathname()
  const isGuidedLesson = LESSON_PAGE_PATTERN.test(pathname ?? "")

  if (isGuidedLesson) {
    return (
      <div className="flex h-[100dvh] max-h-[100dvh] flex-col overflow-hidden bg-background">
        {children}
      </div>
    )
  }

  return (
    <div className="flex h-screen overflow-hidden">
      <Sidebar />
      <div className="flex flex-1 flex-col overflow-hidden">
        <Navbar />
        <MainWithBackNav>{children}</MainWithBackNav>
      </div>
    </div>
  )
}
