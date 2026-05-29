import type { ContentBlock, ParsedBook, ParsedChapter } from '@/lib/curriculum/types'

const CHAPTER_SPLIT_RE =
  /(?=^#{1,2}\s+(?:chapter\s+)?\d*[\s:.—-]*.+$)|(?=^chapter\s+\d+[\s:.—-]*.+$)/gim

function headingLevel(line: string): number | null {
  const m = /^(#{1,6})\s+(.+)$/.exec(line.trim())
  if (!m) return null
  return m[1].length
}

function isBulletLine(line: string): boolean {
  return /^\s*[-*•]\s+/.test(line)
}

function isExampleLead(line: string): boolean {
  return /^\s*example\s*[:—-]/i.test(line.trim())
}

function parseBlocks(lines: string[]): ContentBlock[] {
  const blocks: ContentBlock[] = []
  let i = 0

  while (i < lines.length) {
    const line = lines[i]
    const trimmed = line.trim()

    if (!trimmed) {
      i++
      continue
    }

    const level = headingLevel(line)
    if (level !== null) {
      blocks.push({ kind: 'heading', level, text: trimmed.replace(/^#+\s+/, '') })
      i++
      continue
    }

    if (trimmed.startsWith('```')) {
      const codeLines: string[] = [line]
      i++
      while (i < lines.length && !lines[i].trim().startsWith('```')) {
        codeLines.push(lines[i])
        i++
      }
      if (i < lines.length) {
        codeLines.push(lines[i])
        i++
      }
      blocks.push({ kind: 'code', text: codeLines.join('\n') })
      continue
    }

    if (isBulletLine(line) || isExampleLead(line)) {
      const bulletLines: string[] = []
      while (
        i < lines.length &&
        (isBulletLine(lines[i]) ||
          isExampleLead(lines[i]) ||
          (lines[i].trim() && !headingLevel(lines[i]) && !lines[i].trim().startsWith('```')))
      ) {
        if (headingLevel(lines[i]) || lines[i].trim().startsWith('```')) break
        bulletLines.push(lines[i])
        i++
        if (i < lines.length && !lines[i].trim()) break
      }
      blocks.push({ kind: 'bullet', text: bulletLines.join('\n').trim() })
      continue
    }

    const paraLines: string[] = []
    while (
      i < lines.length &&
      lines[i].trim() &&
      headingLevel(lines[i]) === null &&
      !lines[i].trim().startsWith('```') &&
      !isBulletLine(lines[i])
    ) {
      paraLines.push(lines[i])
      i++
    }
    if (paraLines.length > 0) {
      blocks.push({ kind: 'paragraph', text: paraLines.join('\n').trim() })
    }
  }

  return blocks
}

function chapterFromLines(title: string, lines: string[]): ParsedChapter {
  const blocks = parseBlocks(lines)
  return {
    title: title.trim() || 'Untitled chapter',
    rawContent: lines,
    blocks,
  }
}

/**
 * Splits raw book/lesson text into chapters with structured blocks.
 */
export function parseBook(input: string): ParsedBook {
  const normalized = input.replace(/\r\n/g, '\n').trim()
  if (!normalized) {
    return { chapters: [] }
  }

  const parts = normalized.split(CHAPTER_SPLIT_RE).map((p) => p.trim()).filter(Boolean)

  if (parts.length <= 1) {
    const lines = normalized.split('\n')
    const firstHeading = lines.find((l) => headingLevel(l) !== null)
    const title = firstHeading
      ? firstHeading.replace(/^#+\s+/, '').trim()
      : 'Lesson'
    return {
      chapters: [chapterFromLines(title, lines)],
    }
  }

  const chapters: ParsedChapter[] = []
  for (const part of parts) {
    const lines = part.split('\n')
    let title = 'Untitled chapter'
    let start = 0
    const h = lines.findIndex((l) => headingLevel(l) !== null)
    if (h >= 0) {
      title = lines[h].replace(/^#+\s+/, '').trim()
      start = h + 1
    } else if (/^chapter\s+/i.test(lines[0] ?? '')) {
      title = lines[0].trim()
      start = 1
    }
    chapters.push(chapterFromLines(title, lines.slice(start)))
  }

  return { chapters }
}

export function blocksToPlainText(blocks: ContentBlock[]): string {
  return blocks.map((b) => b.text).join('\n\n')
}
