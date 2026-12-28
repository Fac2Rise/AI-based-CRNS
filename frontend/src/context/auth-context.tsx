import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react"
import { queryClient } from "@/lib/query-client"

export type UserRole = "ADMIN" | "STAFF" | "STUDENT"

const VALID_ROLES: ReadonlySet<UserRole> = new Set([
  "ADMIN",
  "STAFF",
  "STUDENT",
])

export const AUTH_STORAGE_KEYS = {
  token: "token",
  role: "role",
  username: "username",
  studentId: "studentId",
  studentName: "studentName",
} as const

export const AUTH_CLEARED_EVENT = "crns:auth-cleared"

const MAX_TIMEOUT_MS = 2_147_483_647

export function normalizeRole(raw: unknown): UserRole | null {
  if (typeof raw !== "string") return null
  const cleaned = raw.trim().toUpperCase().replace(/^ROLE_/, "")
  return VALID_ROLES.has(cleaned as UserRole) ? (cleaned as UserRole) : null
}

function decodeBase64Url(segment: string): string {
  const base64 = segment.replace(/-/g, "+").replace(/_/g, "/")
  const padded = base64.padEnd(
    base64.length + ((4 - (base64.length % 4)) % 4),
    "="
  )
  const binary = atob(padded)
  const bytes = Uint8Array.from(binary, (char) => char.charCodeAt(0))
  return new TextDecoder().decode(bytes)
}

export function parseJwtPayload(
  token: string | null
): Record<string, unknown> | null {
  if (!token) return null
  const trimmed = token.trim()
  if (!trimmed || trimmed === "null" || trimmed === "undefined") return null

  const parts = trimmed.split(".")
  if (parts.length !== 3 || parts.some((part) => !part)) return null

  try {
    const parsed: unknown = JSON.parse(decodeBase64Url(parts[1]))
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      return null
    }
    return parsed as Record<string, unknown>
  } catch {
    return null
  }
}

export function getTokenExpiryMs(token: string | null): number | null {
  const payload = parseJwtPayload(token)
  if (!payload) return null
  return typeof payload.exp === "number" && Number.isFinite(payload.exp)
    ? payload.exp * 1000
    : null
}

export function isTokenValid(token: string | null): boolean {
  const payload = parseJwtPayload(token)
  if (!payload) return false

  if (typeof payload.exp === "number" && Number.isFinite(payload.exp)) {
    return payload.exp * 1000 > Date.now()
  }

  return true
}

function extractRoleFromToken(token: string | null): UserRole | null {
  const payload = parseJwtPayload(token)
  if (!payload) return null

  const direct = normalizeRole(payload.role)
  if (direct) return direct

  const listCandidate = Array.isArray(payload.roles)
    ? payload.roles
    : Array.isArray(payload.authorities)
      ? payload.authorities
      : []

  for (const item of listCandidate) {
    if (typeof item === "string") {
      const normalized = normalizeRole(item)
      if (normalized) return normalized
    } else if (
      item &&
      typeof item === "object" &&
      "authority" in item &&
      typeof (item as { authority: unknown }).authority === "string"
    ) {
      const normalized = normalizeRole(
        (item as { authority: string }).authority
      )
      if (normalized) return normalized
    }
  }

  return null
}

export function getHomeRoute(role: UserRole | null): string {
  switch (role) {
    case "ADMIN":
      return "/admin"
    case "STAFF":
      return "/opdashboard"
    case "STUDENT":
      return "/studentDashboard"
    default:
      return "/login"
  }
}

export function clearAuthStorage(): void {
  localStorage.removeItem(AUTH_STORAGE_KEYS.token)
  localStorage.removeItem(AUTH_STORAGE_KEYS.role)
  localStorage.removeItem(AUTH_STORAGE_KEYS.username)
  localStorage.removeItem(AUTH_STORAGE_KEYS.studentId)
  localStorage.removeItem(AUTH_STORAGE_KEYS.studentName)
}

export interface AuthUser {
  token: string | null
  role: UserRole | null
  username: string | null
  studentId: string | null
  studentName: string | null
}

export interface LoginPayload {
  token: string
  role?: string | null
  username?: string | null
  studentId?: string | number | null
  studentName?: string | null
}

interface AuthContextValue extends AuthUser {
  isAuthenticated: boolean
  login: (payload: LoginPayload) => UserRole | null
  logout: () => void
}

const EMPTY_AUTH_USER: AuthUser = {
  token: null,
  role: null,
  username: null,
  studentId: null,
  studentName: null,
}

function readAuthFromStorage(): AuthUser {
  const token = localStorage.getItem(AUTH_STORAGE_KEYS.token)
  const storedRole = normalizeRole(localStorage.getItem(AUTH_STORAGE_KEYS.role))
  const role = storedRole ?? extractRoleFromToken(token)

  if (!token || !isTokenValid(token) || !role) {
    if (
      token !== null ||
      localStorage.getItem(AUTH_STORAGE_KEYS.role) !== null ||
      localStorage.getItem(AUTH_STORAGE_KEYS.username) !== null ||
      localStorage.getItem(AUTH_STORAGE_KEYS.studentId) !== null ||
      localStorage.getItem(AUTH_STORAGE_KEYS.studentName) !== null
    ) {
      clearAuthStorage()
    }
    return EMPTY_AUTH_USER
  }

  if (!storedRole) {
    localStorage.setItem(AUTH_STORAGE_KEYS.role, role)
  }

  return {
    token,
    role,
    username: localStorage.getItem(AUTH_STORAGE_KEYS.username),
    studentId: localStorage.getItem(AUTH_STORAGE_KEYS.studentId),
    studentName: localStorage.getItem(AUTH_STORAGE_KEYS.studentName),
  }
}

const AuthContext = createContext<AuthContextValue | null>(null)

export function AuthProvider({ children }: { children: ReactNode }) {
  const [auth, setAuth] = useState<AuthUser>(() => readAuthFromStorage())

  const logout = useCallback(() => {
    clearAuthStorage()
    queryClient.clear()
    setAuth(EMPTY_AUTH_USER)
  }, [])

  useEffect(() => {
    const handleStorage = (event: StorageEvent) => {
      if (
        event.key === null ||
        Object.values(AUTH_STORAGE_KEYS).includes(
          event.key as (typeof AUTH_STORAGE_KEYS)[keyof typeof AUTH_STORAGE_KEYS]
        )
      ) {
        const nextAuth = readAuthFromStorage()
        if (!nextAuth.token) {
          queryClient.clear()
        }
        setAuth(nextAuth)
      }
    }

    const handleAuthCleared = () => {
      queryClient.clear()
      setAuth(EMPTY_AUTH_USER)
    }

    window.addEventListener("storage", handleStorage)
    window.addEventListener(AUTH_CLEARED_EVENT, handleAuthCleared)
    return () => {
      window.removeEventListener("storage", handleStorage)
      window.removeEventListener(AUTH_CLEARED_EVENT, handleAuthCleared)
    }
  }, [])

  useEffect(() => {
    if (!auth.token) return

    const expiryMs = getTokenExpiryMs(auth.token)
    if (expiryMs === null) return

    let timeoutId: number | undefined

    const scheduleCheck = () => {
      const remainingMs = expiryMs - Date.now()
      if (remainingMs <= 0) {
        logout()
        return
      }
      timeoutId = window.setTimeout(
        scheduleCheck,
        Math.min(remainingMs, MAX_TIMEOUT_MS)
      )
    }

    scheduleCheck()

    return () => {
      if (timeoutId !== undefined) {
        window.clearTimeout(timeoutId)
      }
    }
  }, [auth.token, logout])

  const login = useCallback((payload: LoginPayload): UserRole | null => {
    clearAuthStorage()
    queryClient.clear()

    if (!isTokenValid(payload.token)) {
      setAuth(EMPTY_AUTH_USER)
      return null
    }

    const normalizedRole =
      normalizeRole(payload.role) ?? extractRoleFromToken(payload.token)
    if (!normalizedRole) {
      setAuth(EMPTY_AUTH_USER)
      return null
    }

    const studentIdStr =
      payload.studentId !== undefined && payload.studentId !== null
        ? String(payload.studentId)
        : null
    const studentNameStr = payload.studentName ?? null
    const usernameStr = payload.username ?? null

    localStorage.setItem(AUTH_STORAGE_KEYS.token, payload.token)
    localStorage.setItem(AUTH_STORAGE_KEYS.role, normalizedRole)
    if (usernameStr) {
      localStorage.setItem(AUTH_STORAGE_KEYS.username, usernameStr)
    }
    if (studentIdStr) {
      localStorage.setItem(AUTH_STORAGE_KEYS.studentId, studentIdStr)
    }
    if (studentNameStr) {
      localStorage.setItem(AUTH_STORAGE_KEYS.studentName, studentNameStr)
    }

    setAuth({
      token: payload.token,
      role: normalizedRole,
      username: usernameStr,
      studentId: studentIdStr,
      studentName: studentNameStr,
    })

    return normalizedRole
  }, [])

  const value = useMemo<AuthContextValue>(
    () => ({
      ...auth,
      isAuthenticated: Boolean(
        auth.token && auth.role && isTokenValid(auth.token)
      ),
      login,
      logout,
    }),
    [auth, login, logout]
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext)
  if (!context) {
    throw new Error("useAuth must be used within an AuthProvider")
  }
  return context
}
