import { useState, useEffect } from 'react'

/**
 * Custom hook for debouncing values
 * @param value - The value to debounce
 * @param delay - Delay in milliseconds (default: 500ms)
 * @returns The debounced value
 */
export function useDebounce<T>(value: T, delay: number = 500): T {
  const [debouncedValue, setDebouncedValue] = useState<T>(value)

  useEffect(() => {
    // Set up timeout to update debounced value after delay
    const handler = setTimeout(() => {
      setDebouncedValue(value)
    }, delay)

    // Cleanup timeout if value changes before delay expires
    return () => {
      clearTimeout(handler)
    }
  }, [value, delay])

  return debouncedValue
}

/**
 * Custom hook for debounced search with callback
 * @param searchFn - The search function to call
 * @param delay - Delay in milliseconds (default: 500ms)
 */
export function useDebouncedSearch(searchFn: (query: string) => void, delay: number = 500) {
  const [query, setQuery] = useState('')
  const debouncedQuery = useDebounce(query, delay)

  useEffect(() => {
    if (debouncedQuery !== undefined) {
      searchFn(debouncedQuery)
    }
  }, [debouncedQuery, searchFn])

  return { query, setQuery, debouncedQuery }
}
