import { Card, CardContent, CardHeader } from "@/components/ui/card"

export default function CourseLoading() {
  return (
    <div className="p-6 max-w-5xl mx-auto space-y-6">
      <div className="h-8 w-32 rounded bg-muted animate-pulse" />
      <div className="grid gap-6 md:grid-cols-[1fr_2fr]">
        <div className="aspect-video rounded-xl bg-muted animate-pulse" />
        <div className="space-y-4">
          <div className="h-8 w-2/3 rounded bg-muted animate-pulse" />
          <div className="h-4 w-full rounded bg-muted animate-pulse" />
          <div className="h-4 w-1/2 rounded bg-muted animate-pulse" />
          <div className="h-9 w-40 rounded bg-muted animate-pulse" />
        </div>
      </div>
      <Card>
        <CardHeader>
          <div className="h-6 w-40 rounded bg-muted animate-pulse" />
        </CardHeader>
        <CardContent className="space-y-3">
          {[0, 1, 2].map((item) => (
            <div key={item} className="h-14 rounded bg-muted animate-pulse" />
          ))}
        </CardContent>
      </Card>
    </div>
  )
}
