"use client"

import { Children, isValidElement, type ReactNode } from "react"
import ReactMarkdown from "react-markdown"
import remarkGfm from "remark-gfm"

import {
  LESSON_CODE_BLOCK,
  LESSON_CODE_HEADER,
  LESSON_CODE_SCROLL,
  LESSON_READING_PROSE,
} from "@/lib/lesson-reading"
import { cn } from "@/lib/utils"

interface LessonMarkdownProps {
  content: string
  className?: string
  /** Apply ~65ch reading width and comfortable line height (default on). */
  comfortableReading?: boolean
}

function languageLabelFromClassName(className?: string): string | null {
  if (!className) return null
  const match = /language-([\w+#-]+)/i.exec(className)
  if (!match) return null
  const raw = match[1].replace(/^(plaintext|text)$/i, "")
  if (!raw) return null
  return raw.charAt(0).toUpperCase() + raw.slice(1)
}

function LessonCodePanel({
  label,
  children,
}: {
  label: string | null
  children: ReactNode
}) {
  return (
    <div className={cn(LESSON_CODE_BLOCK, "my-5 last:mb-0")}>
      {label ? <div className={LESSON_CODE_HEADER}>{label}</div> : null}
      <div className={cn(LESSON_CODE_SCROLL, !label && "rounded-t-lg")}>{children}</div>
    </div>
  )
}

export function LessonMarkdown({
  content,
  className,
  comfortableReading = true,
}: LessonMarkdownProps) {
  return (
    <div
      className={cn(
        "lesson-prose text-foreground",
        comfortableReading ? LESSON_READING_PROSE : "text-base leading-relaxed",
        className
      )}
    >
      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        components={{
          h1: ({ children }) => (
            <h1 className="mt-8 mb-4 text-3xl font-bold tracking-tight first:mt-0">
              {children}
            </h1>
          ),
          h2: ({ children }) => (
            <h2 className="mt-8 mb-3 text-2xl font-semibold tracking-tight first:mt-0">
              {children}
            </h2>
          ),
          h3: ({ children }) => (
            <h3 className="mt-6 mb-2 text-xl font-semibold first:mt-0">
              {children}
            </h3>
          ),
          h4: ({ children }) => (
            <h4 className="mt-4 mb-2 text-lg font-semibold first:mt-0">
              {children}
            </h4>
          ),
          p: ({ children }) => (
            <p className="mb-4 last:mb-0 leading-[1.75]">{children}</p>
          ),
          ul: ({ children }) => (
            <ul className="mb-4 list-disc space-y-2.5 pl-6 last:mb-0">{children}</ul>
          ),
          ol: ({ children }) => (
            <ol className="mb-4 list-decimal space-y-2.5 pl-6 last:mb-0">{children}</ol>
          ),
          li: ({ children }) => <li className="leading-[1.7]">{children}</li>,
          blockquote: ({ children }) => (
            <blockquote className="mb-4 border-l-4 border-primary/35 bg-muted/20 py-1 pl-4 italic text-muted-foreground">
              {children}
            </blockquote>
          ),
          pre: ({ children }) => {
            let label: string | null = null
            Children.forEach(children, (child) => {
              if (
                isValidElement<{ className?: string }>(child) &&
                typeof child.props.className === "string"
              ) {
                label = languageLabelFromClassName(child.props.className)
              }
            })
            return (
              <LessonCodePanel label={label}>
                <pre className="font-mono text-[0.8125rem] leading-[1.65] text-foreground">
                  {children}
                </pre>
              </LessonCodePanel>
            )
          },
          code: ({ className: codeClassName, children, ...props }) => {
            const isBlock = Boolean(codeClassName)
            if (isBlock) {
              return (
                <code className={cn("font-mono", codeClassName)} {...props}>
                  {children}
                </code>
              )
            }
            return (
              <code
                className="lesson-inline-code rounded bg-muted/80 px-1.5 py-0.5 font-mono text-[0.9em]"
                {...props}
              >
                {children}
              </code>
            )
          },
          hr: () => <hr className="my-8 border-border/80" />,
          a: ({ href, children }) => (
            <a
              href={href}
              className="font-medium text-primary underline-offset-4 hover:underline"
              target="_blank"
              rel="noopener noreferrer"
            >
              {children}
            </a>
          ),
          table: ({ children }) => (
            <div className="mb-4 overflow-x-auto rounded-lg border border-border/60 last:mb-0">
              <table className="w-full border-collapse text-sm">{children}</table>
            </div>
          ),
          th: ({ children }) => (
            <th className="border border-border bg-muted/50 px-3 py-2 text-left font-semibold">
              {children}
            </th>
          ),
          td: ({ children }) => (
            <td className="border border-border px-3 py-2">{children}</td>
          ),
        }}
      >
        {content}
      </ReactMarkdown>
    </div>
  )
}
