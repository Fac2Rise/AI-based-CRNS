import { QueryClient } from "@tanstack/react-query"

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 5 * 60 * 1000, // 5 minutes before background revalidation
      gcTime: 30 * 60 * 1000, // Keep unused cached data in memory for 30 minutes
      refetchOnWindowFocus: false,
      retry: 1,
    },
  },
})

export const queryKeys = {
  students: ["students"] as const,
  studentFiles: ["student-files"] as const,
  ceremonies: ["ceremonies"] as const,
} as const
