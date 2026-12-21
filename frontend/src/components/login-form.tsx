import { useState } from "react"
import { useNavigate } from "react-router-dom"
import axios from "axios"
import { cn } from "cn"

import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Field, FieldGroup, FieldLabel } from "@/components/ui/login-field"
import { getHomeRoute, useAuth } from "@/context/auth-context"
import { api } from "@/lib/api"

export const INVALID_CREDENTIALS_MESSAGE = "Invalid username or password"
const GENERIC_LOGIN_ERROR_MESSAGE = "Unable to sign in. Please try again."

const AUTH_FAILURE_STATUSES = new Set([400, 401, 403, 404])
const AUTH_ERROR_PATTERN =
  /user|username|account|password|credential|not\s*found|unauthorized|forbidden|invalid/i

function extractResponseErrorText(data: unknown): string {
  if (typeof data === "string") return data
  if (data && typeof data === "object") {
    const record = data as Record<string, unknown>
    return [record.message, record.error, record.detail]
      .filter((value): value is string => typeof value === "string")
      .join(" ")
  }
  return ""
}

export function getLoginErrorMessage(error: unknown): string {
  if (!axios.isAxiosError(error) || !error.response) {
    return GENERIC_LOGIN_ERROR_MESSAGE
  }

  const { status, data } = error.response

  if (AUTH_FAILURE_STATUSES.has(status)) {
    return INVALID_CREDENTIALS_MESSAGE
  }

  if (AUTH_ERROR_PATTERN.test(extractResponseErrorText(data))) {
    return INVALID_CREDENTIALS_MESSAGE
  }

  return GENERIC_LOGIN_ERROR_MESSAGE
}

export function LoginForm({
  className,
  ...props
}: React.ComponentProps<"form">) {
  const [user, setUser] = useState({
    username: "",
    password: "",
  })
  const [errorMessage, setErrorMessage] = useState<string | null>(null)
  const [isSubmitting, setIsSubmitting] = useState(false)

  const navigate = useNavigate()
  const { isAuthenticated, role, username, studentName, login, logout } =
    useAuth()
  const activeDisplayName = studentName || username || "current user"

  const onSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    setErrorMessage(null)
    setIsSubmitting(true)

    try {
      const response = await api.post("/api/auth/login", user)
      const { token, role, studentId, studentName, username } =
        response.data ?? {}

      if (typeof token !== "string" || !token.trim()) {
        setErrorMessage(INVALID_CREDENTIALS_MESSAGE)
        return
      }

      const normalizedRole = login({
        token,
        role,
        username: username ?? user.username,
        studentId,
        studentName,
      })

      if (!normalizedRole) {
        setErrorMessage("Your account does not have an assigned role.")
        return
      }

      navigate(getHomeRoute(normalizedRole), { replace: true })
    } catch (error: unknown) {
      setErrorMessage(getLoginErrorMessage(error))
      if (axios.isAxiosError(error)) {
        console.error(
          "Login error:",
          error.response ? `HTTP ${error.response.status}` : error.message
        )
      } else {
        console.error("Login error:", error)
      }
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <form
      className={cn("flex flex-col gap-6", className)}
      {...props}
      onSubmit={onSubmit}
    >
      <FieldGroup>
        <div className="flex flex-col items-center gap-1 text-center">
          <h1 className="text-2xl font-bold">Login to your account</h1>
          <p className="text-sm text-balance text-muted-foreground">
            Enter your username below to login to your account
          </p>
        </div>
        {isAuthenticated && role && (
          <div className="flex flex-col gap-2 rounded-md border bg-muted/50 px-3 py-2.5 text-center text-xs text-muted-foreground">
            <p>
              Currently signed in as{" "}
              <span className="font-medium text-foreground">
                {activeDisplayName}
              </span>{" "}
              ({role}).
            </p>
            <div className="flex items-center justify-center gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => navigate(getHomeRoute(role), { replace: true })}
              >
                Continue to dashboard
              </Button>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={logout}
              >
                Sign out
              </Button>
            </div>
          </div>
        )}
        {errorMessage && (
          <p
            role="alert"
            aria-live="polite"
            className="rounded-md border border-destructive/30 bg-destructive/10 px-3 py-2 text-center text-xs text-destructive"
          >
            {errorMessage}
          </p>
        )}
        <Field>
          <FieldLabel htmlFor="email">Username</FieldLabel>
          <Input
            id="email"
            type="text"
            placeholder="Username"
            value={user.username}
            onChange={(e) => setUser({ ...user, username: e.target.value })}
            required
          />
        </Field>
        <Field>
          <div className="flex items-center">
            <FieldLabel htmlFor="password">Password</FieldLabel>
          </div>
          <Input
            id="password"
            type="password"
            placeholder="Password"
            value={user.password}
            onChange={(e) => setUser({ ...user, password: e.target.value })}
            required
          />
        </Field>
        <Field>
          <Button type="submit" disabled={isSubmitting}>
            {isSubmitting ? "Logging in..." : "Login"}
          </Button>
        </Field>
      </FieldGroup>
    </form>
  )
}
