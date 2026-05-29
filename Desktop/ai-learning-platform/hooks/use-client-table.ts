'use client'

import { useMemo, useState } from 'react'

export function useClientTable<T>(
  rows: T[],
  options: {
    pageSize?: number
    searchFn: (row: T, query: string) => boolean
  }
) {
  const pageSize = options.pageSize ?? 10
  const [query, setQuery] = useState('')
  const [page, setPage] = useState(1)

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    if (!q) return rows
    return rows.filter((row) => options.searchFn(row, q))
  }, [rows, query, options])

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize))
  const safePage = Math.min(page, totalPages)

  const paginated = useMemo(() => {
    const start = (safePage - 1) * pageSize
    return filtered.slice(start, start + pageSize)
  }, [filtered, safePage, pageSize])

  const setSearch = (value: string) => {
    setQuery(value)
    setPage(1)
  }

  return {
    query,
    setSearch,
    page: safePage,
    setPage,
    totalPages,
    filteredCount: filtered.length,
    paginated,
    pageSize,
  }
}
