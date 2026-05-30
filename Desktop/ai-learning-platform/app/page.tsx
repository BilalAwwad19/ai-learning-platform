import Link from "next/link"
import { GraduationCap, ArrowRight, Sparkles, BookOpen, Brain, Trophy } from "lucide-react"
import { Button } from "@/components/ui/button"
import { ds } from "@/lib/design-system"
import { cn } from "@/lib/utils"

export default function HomePage() {
  return (
    <div className="min-h-screen bg-background">
      {/* Navbar */}
      <header className="border-b border-border bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60 sticky top-0 z-50">
        <div className="container mx-auto px-6 h-16 flex items-center justify-between">
          <Link href="/" className="flex items-center gap-2">
            <div className="w-9 h-9 rounded-lg bg-primary flex items-center justify-center">
              <GraduationCap className="w-5 h-5 text-primary-foreground" />
            </div>
            <span className="font-bold text-lg">PyLearn</span>
          </Link>
          <nav className="hidden md:flex items-center gap-6">
            <Link href="/courses" className="text-sm text-muted-foreground hover:text-foreground transition-colors">
              Courses
            </Link>
            <Link href="#features" className="text-sm text-muted-foreground hover:text-foreground transition-colors">
              Features
            </Link>
          </nav>
          <div className="flex items-center gap-3">
            <Button variant="ghost" asChild>
              <Link href="/login">Sign In</Link>
            </Button>
            <Button asChild>
              <Link href="/signup">Get Started</Link>
            </Button>
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <section className="py-24 md:py-32">
        <div className="container mx-auto px-6">
          <div className="max-w-4xl mx-auto text-center">
            <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-primary/10 text-primary text-sm font-medium mb-8">
              <Sparkles className="w-4 h-4" />
              <span>AI-Powered Learning</span>
            </div>
            <h1 className="text-4xl md:text-6xl font-bold tracking-tight mb-6 text-balance">
              Master Python with Your{" "}
              <span className="text-primary">Personal AI Tutor</span>
            </h1>
            <p className="text-lg md:text-xl text-muted-foreground mb-10 max-w-2xl mx-auto text-balance">
              Learn Python programming through interactive lessons and get instant help from an AI tutor that adapts to your learning style.
            </p>
            <div className="flex flex-col sm:flex-row items-center justify-center gap-4">
              <Button size="lg" className="w-full sm:w-auto" asChild>
                <Link href="/signup">
                  Start Learning Free
                  <ArrowRight className="w-4 h-4 ml-2" />
                </Link>
              </Button>
              <Button size="lg" variant="outline" className="w-full sm:w-auto" asChild>
                <Link href="/courses">Browse Courses</Link>
              </Button>
            </div>
          </div>
        </div>
      </section>

      {/* Features Section */}
      <section id="features" className="py-24 bg-secondary/30">
        <div className="container mx-auto px-6">
          <div className="text-center mb-16">
            <h2 className="text-3xl md:text-4xl font-bold mb-4">Why Choose PyLearn?</h2>
            <p className="text-muted-foreground max-w-2xl mx-auto">
              Our platform combines cutting-edge AI technology with proven learning methods to help you master Python faster.
            </p>
          </div>
          <div className={cn("mx-auto grid max-w-5xl md:grid-cols-3", ds.spacing.gridCards)}>
            <div className={cn(ds.surface.card, ds.spacing.cardBody)}>
              <div className={cn(ds.surface.iconBoxLg, "mb-6 bg-primary/10")}>
                <Brain className="size-6 text-primary" />
              </div>
              <h3 className={cn(ds.typography.sectionTitle, "mb-3 text-xl")}>AI Tutor Support</h3>
              <p className={ds.typography.description}>
                Get instant answers to your questions from an AI tutor that understands your learning context.
              </p>
            </div>
            <div className={cn(ds.surface.card, ds.spacing.cardBody)}>
              <div className={cn(ds.surface.iconBoxLg, "mb-6 bg-accent/10")}>
                <BookOpen className="size-6 text-accent" />
              </div>
              <h3 className={cn(ds.typography.sectionTitle, "mb-3 text-xl")}>Interactive Lessons</h3>
              <p className={ds.typography.description}>
                Learn by doing with hands-on exercises, code examples, and real-world projects.
              </p>
            </div>
            <div className={cn(ds.surface.card, ds.spacing.cardBody)}>
              <div className={cn(ds.surface.iconBoxLg, "mb-6 bg-chart-3/10")}>
                <Trophy className="size-6 text-chart-3" />
              </div>
              <h3 className={cn(ds.typography.sectionTitle, "mb-3 text-xl")}>Track Progress</h3>
              <p className={ds.typography.description}>
                Monitor your learning journey with detailed analytics and achievement milestones.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* CTA Section */}
      <section className="py-24">
        <div className="container mx-auto px-6">
          <div className={cn("mx-auto max-w-4xl border border-primary/20 bg-gradient-to-br from-primary/10 to-accent/10 p-12 text-center md:p-16", ds.radius.lg)}>
            <h2 className="mb-4 text-3xl font-bold md:text-4xl">Ready to Start Your Journey?</h2>
            <p className={cn(ds.typography.description, "mx-auto mb-8 max-w-xl")}>
              Join thousands of learners who are mastering Python with the help of AI. Start your free trial today.
            </p>
            <Button size="lg" asChild>
              <Link href="/signup">
                Get Started for Free
                <ArrowRight className="w-4 h-4 ml-2" />
              </Link>
            </Button>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-border py-12">
        <div className="container mx-auto px-6">
          <div className="flex flex-col md:flex-row items-center justify-between gap-4">
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 rounded-lg bg-primary flex items-center justify-center">
                <GraduationCap className="w-4 h-4 text-primary-foreground" />
              </div>
              <span className="font-semibold">PyLearn</span>
            </div>
            <p className="text-sm text-muted-foreground">
            PyLearn {new Date().getFullYear()}
            </p>
          </div>
        </div>
      </footer>
    </div>
  )
}
