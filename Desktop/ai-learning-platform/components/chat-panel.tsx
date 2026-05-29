"use client"

/**
 * General-purpose lesson chat UI — calls `POST /api/chat`.
 * The route handler uses the server Supabase client (session cookies) for `chat_history`;
 * do not call `/lib/chat` `saveChatMessage` from Route Handlers.
 * Guided practice: `LessonAiLearningMode` + `/api/tutor/session` (rule-based tutor).
 * OpenAI structured flows (legacy): `/api/ai/tutor` only.
 */

import { useState, useRef, useEffect, useCallback } from "react"
import { AlertCircle, Send, Sparkles, Bot, User } from "lucide-react"
import { Button } from "@/components/ui/button"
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
    <div className="flex flex-col h-full bg-card border-l border-border">
      <div className="p-4 border-b border-border">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-full bg-primary/10 flex items-center justify-center">
            <Sparkles className="w-4 h-4 text-primary" />
          </div>
          <div>
            <h3 className="font-semibold text-sm">AI Tutor</h3>
            <p className="text-xs text-muted-foreground">Lesson-focused help</p>
          </div>
        </div>
      </div>

      {loadError && (
        <div className="mx-4 mt-4 flex gap-2 rounded-lg border border-destructive/30 bg-destructive/5 px-3 py-2 text-sm text-destructive">
          <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
          <p>{loadError}</p>
        </div>
      )}

      <div className="flex-1 overflow-y-auto p-4 space-y-4 chat-scroll">
        {messages.length === 0 && !isTyping && (
          <p className="text-sm text-muted-foreground text-center py-8">
            Ask a question about{" "}
            <span className="font-medium text-foreground">
              {lessonTitle || "this lesson"}
            </span>
            . Answers are grounded in lesson content from the database.
          </p>
        )}

        {messages.map((message) => (
          <div
            key={message.id}
            className={cn(
              "flex gap-3",
              message.role === "user" && "flex-row-reverse"
            )}
          >
            <div
              className={cn(
                "w-7 h-7 rounded-full flex items-center justify-center shrink-0",
                message.role === "assistant"
                  ? "bg-primary/10"
                  : "bg-secondary"
              )}
            >
              {message.role === "assistant" ? (
                <Bot className="w-4 h-4 text-primary" />
              ) : (
                <User className="w-4 h-4 text-muted-foreground" />
              )}
            </div>
            <div
              className={cn(
                "rounded-2xl px-4 py-2.5 max-w-[85%] text-sm",
                message.role === "assistant"
                  ? "bg-secondary text-secondary-foreground"
                  : "bg-primary text-primary-foreground"
              )}
            >
              <p className="whitespace-pre-wrap break-words leading-relaxed">
                {message.content}
              </p>
            </div>
          </div>
        ))}

        {isTyping && (
          <div className="flex gap-3">
            <div className="w-7 h-7 rounded-full bg-primary/10 flex items-center justify-center">
              <Bot className="w-4 h-4 text-primary" />
            </div>
            <div className="bg-secondary rounded-2xl px-4 py-2.5">
              <div className="flex gap-1">
                <span
                  className="w-2 h-2 bg-muted-foreground/50 rounded-full animate-bounce"
                  style={{ animationDelay: "0ms" }}
                />
                <span
                  className="w-2 h-2 bg-muted-foreground/50 rounded-full animate-bounce"
                  style={{ animationDelay: "150ms" }}
                />
                <span
                  className="w-2 h-2 bg-muted-foreground/50 rounded-full animate-bounce"
                  style={{ animationDelay: "300ms" }}
                />
              </div>
            </div>
          </div>
        )}
        <div ref={messagesEndRef} />
      </div>

      <div className="px-4 pb-2">
        <div className="flex flex-wrap gap-2">
          {suggestedQuestions.slice(0, 3).map((question, index) => (
            <button
              key={index}
              type="button"
              onClick={() => handleSend(question)}
              disabled={isTyping}
              className="text-xs px-3 py-1.5 rounded-full bg-secondary hover:bg-secondary/80 text-secondary-foreground transition-colors disabled:opacity-50"
            >
              {question}
            </button>
          ))}
        </div>
      </div>

      <form onSubmit={handleSubmit} className="p-4 border-t border-border">
        <div className="flex gap-2">
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Ask a question..."
            className="flex-1 px-4 py-2 text-sm bg-secondary rounded-full border-0 focus:outline-none focus:ring-2 focus:ring-primary/50"
          />
          <Button
            type="submit"
            size="icon"
            className="rounded-full shrink-0"
            disabled={!input.trim() || isTyping}
          >
            <Send className="w-4 h-4" />
          </Button>
        </div>
      </form>
    </div>
  )
}
