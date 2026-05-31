"use client"

/**
 * General-purpose lesson chat UI — calls `POST /api/chat`.
 */

import { useState, useRef, useEffect, useCallback } from "react"
import { AlertCircle, Send, Sparkles, Bot, User } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { ds } from "@/lib/design-system"
import { cn } from "@/lib/utils"
import { createChatMessageId } from "@/lib/chat-message-id"
import type { ChatMessage, LessonChatContext } from "@/lib/types"

interface ChatPanelProps {
  lessonId?: string
  courseTitle?: string
  moduleTitle?: string
  lessonTitle?: string
  progress?: LessonChatContext["progress"]
  initialMessages?: ChatMessage[]
  suggestedQuestions?: string[]
}

const defaultSuggestedQuestions = [
  "Explain this lesson simply",
  "Walk me through it step by step",
  "What should I remember from this lesson?",
]

export function ChatPanel({
  lessonId,
  courseTitle,
  moduleTitle,
  lessonTitle,
  progress,
  initialMessages,
  suggestedQuestions = defaultSuggestedQuestions,
}: ChatPanelProps) {
  const [messages, setMessages] = useState<ChatMessage[]>(initialMessages ?? [])
  const [input, setInput] = useState("")
  const [isTyping, setIsTyping] = useState(false)
  const [loadError, setLoadError] = useState<string | null>(null)
  const messagesEndRef = useRef<HTMLDivElement>(null)

  const scrollToBottom = useCallback(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" })
  }, [])

  useEffect(() => {
    scrollToBottom()
  }, [messages, scrollToBottom])

  const handleSend = async (content: string) => {
    if (!content.trim()) return

    const userMessage: ChatMessage = {
      id: createChatMessageId(),
      user_id: "",
      lesson_id: lessonId || "",
      role: "user",
      content: content.trim(),
      created_at: new Date().toISOString(),
    }

    setMessages((prev) => [...prev, userMessage])
    setInput("")
    setIsTyping(true)
    setLoadError(null)

    try {
      const conversationHistory = messages.slice(-10).map((m) => ({
        role: m.role,
        content: m.content,
      }))

      const response = await fetch("/api/chat", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          lesson_id: lessonId,
          message: content.trim(),
          context: {
            course_title: courseTitle,
            module_title: moduleTitle,
            lesson_title: lessonTitle,
            progress,
          },
          conversation_history: conversationHistory,
        }),
      })

      const data = await response.json().catch(() => ({}))

      if (!response.ok) {
        const msg =
          typeof data.error === "string"
            ? data.error
            : "The AI tutor could not respond. Please try again."
        setLoadError(msg)
        return
      }

      if (data.message) {
        setMessages((prev) => [...prev, data.message])
      } else {
        setLoadError("The AI tutor returned an empty response. Please try again.")
      }
    } catch (error) {
      console.error("Chat error:", error)
      setLoadError("Network error. Check your connection and try again.")
    } finally {
      setIsTyping(false)
    }
  }

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    handleSend(input)
  }

  return (
    <div className={cn("flex h-full flex-col bg-card", ds.border.strong, "border-l")}>
      <div className={cn(ds.learning.headerBar, ds.spacing.cardBodyCompact)}>
        <div className="flex items-center gap-2">
          <div className={cn(ds.surface.iconBox, "bg-primary/10")}>
            <Sparkles className="h-4 w-4 text-primary" />
          </div>
          <div>
            <h3 className={ds.typography.subsectionTitle}>AI Tutor</h3>
            <p className={ds.typography.caption}>Lesson-focused help</p>
          </div>
        </div>
      </div>

      {loadError ? (
        <div className={cn("mx-4 mt-4 flex gap-2", ds.alert.destructive)}>
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <p>{loadError}</p>
        </div>
      ) : null}

      <div
        className={cn(
          "flex-1 overflow-y-auto chat-scroll",
          ds.spacing.cardBodyCompact,
          ds.learning.chatStack
        )}
      >
        {messages.length === 0 && !isTyping ? (
          <p className={cn(ds.typography.description, "py-8 text-center")}>
            Ask a question about{" "}
            <span className="font-medium text-foreground">
              {lessonTitle || "this lesson"}
            </span>
            . Answers are grounded in lesson content from the database.
          </p>
        ) : null}

        {messages.map((message) => (
          <div
            key={message.id}
            className={cn(
              "flex",
              ds.learning.messageRow,
              message.role === "user" && "flex-row-reverse"
            )}
          >
            <div
              className={cn(
                ds.learning.avatar,
                message.role === "assistant"
                  ? ds.learning.avatarTutor
                  : ds.learning.avatarUser
              )}
            >
              {message.role === "assistant" ? (
                <Bot className="h-4 w-4 text-primary" />
              ) : (
                <User className="h-4 w-4 text-primary" />
              )}
            </div>
            <div
              className={
                message.role === "assistant"
                  ? ds.learning.bubbleTutor
                  : ds.learning.bubbleUser
              }
            >
              <p className="whitespace-pre-wrap break-words">{message.content}</p>
            </div>
          </div>
        ))}

        {isTyping ? (
          <div className={cn("flex", ds.learning.messageRow)}>
            <div className={cn(ds.learning.avatar, ds.learning.avatarTutor)}>
              <Bot className="h-4 w-4 text-primary" />
            </div>
            <div className={cn(ds.learning.bubbleTutor, "py-3")}>
              <div className="flex gap-1">
                <span
                  className="h-2 w-2 animate-bounce rounded-full bg-muted-foreground/50"
                  style={{ animationDelay: "0ms" }}
                />
                <span
                  className="h-2 w-2 animate-bounce rounded-full bg-muted-foreground/50"
                  style={{ animationDelay: "150ms" }}
                />
                <span
                  className="h-2 w-2 animate-bounce rounded-full bg-muted-foreground/50"
                  style={{ animationDelay: "300ms" }}
                />
              </div>
            </div>
          </div>
        ) : null}
        <div ref={messagesEndRef} />
      </div>

      <div className={cn("px-4 pb-2")}>
        <div className="flex flex-wrap gap-2">
          {suggestedQuestions.slice(0, 3).map((question) => (
            <button
              key={question}
              type="button"
              onClick={() => handleSend(question)}
              disabled={isTyping}
              className={cn(ds.interactive.chip, ds.interactive.chipSecondary)}
            >
              {question}
            </button>
          ))}
        </div>
      </div>

      <form
        onSubmit={handleSubmit}
        className={cn(ds.learning.footerBar, ds.learning.footerPad, "pt-4")}
      >
        <div className="flex gap-2">
          <Input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Ask a question..."
            className="flex-1"
            disabled={isTyping}
          />
          <Button type="submit" size="icon" disabled={!input.trim() || isTyping}>
            <Send className="h-4 w-4" />
          </Button>
        </div>
      </form>
    </div>
  )
}
