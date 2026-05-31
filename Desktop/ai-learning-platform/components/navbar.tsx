"use client"

import Link from "next/link"
import { useRouter } from "next/navigation"
import { Search } from "lucide-react"
import { ThemeToggle } from "@/components/theme-toggle"
import { MobileNav } from "@/components/mobile-nav"
import { UserAvatar } from "@/components/user-avatar"
import { Button } from "@/components/ui/button"
import { signOut } from "@/lib/auth"
import { useUser } from "@/hooks/use-data"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
  DropdownMenuSeparator,
} from "@/components/ui/dropdown-menu"

interface NavbarProps {
  title?: string
}

export function Navbar({ title }: NavbarProps) {
  const router = useRouter()
  const { data: user } = useUser()

  const displayName = user?.full_name || "Learner"
  const displayEmail = user?.email || ""

  const handleLogout = async () => {
    const { error } = await signOut()
    if (error) {
      console.error("Logout failed:", error)
    }
    router.push("/login")
    router.refresh()
  }

  return (
    <header className="h-16 border-b border-border bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60 sticky top-0 z-50">
      <div className="h-full px-4 md:px-6 flex items-center justify-between gap-4">
        <div className="flex items-center gap-2 md:gap-4 min-w-0">
          <MobileNav />
          {title && (
            <h1 className="text-lg font-semibold text-foreground truncate">{title}</h1>
          )}
        </div>

        <div className="flex-1 max-w-md mx-auto hidden lg:block">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
            <input
              type="text"
              placeholder="Search courses, lessons..."
              className="w-full pl-10 pr-4 py-2 text-sm bg-secondary rounded-lg border-0 focus:outline-none focus:ring-2 focus:ring-primary/50"
            />
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <ThemeToggle />

          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" size="icon" className="rounded-full">
                <UserAvatar
                  src={user?.avatar_url}
                  name={user?.full_name}
                  email={user?.email ?? ""}
                  size="sm"
                />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-48">
              <div className="px-2 py-1.5">
                <p className="text-sm font-medium">{displayName}</p>
                {displayEmail && (
                  <p className="text-xs text-muted-foreground truncate">{displayEmail}</p>
                )}
              </div>
              <DropdownMenuSeparator />
              <DropdownMenuItem asChild>
                <Link href="/settings">Settings</Link>
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem onClick={handleLogout}>Sign out</DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>
    </header>
  )
}
