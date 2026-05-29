/** Lesson routes fill dashboard main area without page-level scroll. */
export default function LessonRouteLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <div className="flex min-h-0 flex-1 flex-col overflow-hidden">
      {children}
    </div>
  )
}
