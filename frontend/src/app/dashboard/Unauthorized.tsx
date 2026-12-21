import { useLocation, useNavigate } from "react-router-dom"

import { UMTIcon } from "@/components/app-sidebar"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { getHomeRoute, useAuth } from "@/context/auth-context"

interface UnauthorizedLocationState {
  from?: string
}

export default function UnauthorizedPage() {
  const { role, logout } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const state = location.state as UnauthorizedLocationState | null
  const attemptedPath = state?.from
  const homeRoute = getHomeRoute(role)

  const handleGoHome = () => {
    navigate(homeRoute, { replace: true })
  }

  const handleLogout = () => {
    logout()
    navigate("/login", { replace: true })
  }

  return (
    <div className="flex min-h-svh flex-col items-center justify-center bg-background px-6 py-12 text-foreground">
      <div className="w-full max-w-md rounded-xl border bg-card p-8 text-center shadow-xs">
        <div className="mb-4 flex justify-center">
          <UMTIcon className="h-10 w-12" />
        </div>
        <Badge variant="destructive" className="mb-3">
          403 Forbidden
        </Badge>
        <h1 className="text-2xl font-bold tracking-tight">Access Denied</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          You don&apos;t have permission to view{" "}
          {attemptedPath ? (
            <span className="font-mono text-foreground">{attemptedPath}</span>
          ) : (
            "this page"
          )}
          {role ? (
            <>
              {" "}
              with your current role (
              <span className="font-medium text-foreground">{role}</span>).
            </>
          ) : (
            "."
          )}
        </p>

        <div className="mt-6 flex flex-col gap-2 sm:flex-row sm:justify-center">
          {role && (
            <Button size="lg" onClick={handleGoHome}>
              Back to My Dashboard
            </Button>
          )}
          <Button variant="outline" size="lg" onClick={handleLogout}>
            Sign Out
          </Button>
        </div>
      </div>
    </div>
  )
}
