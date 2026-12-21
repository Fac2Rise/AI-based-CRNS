import { Navigate, Outlet, useLocation } from "react-router-dom"
import {
  getHomeRoute,
  isTokenValid,
  useAuth,
  type UserRole,
} from "@/context/auth-context"

interface ProtectedRouteProps {
  allowedRoles?: UserRole[]
}

export function ProtectedRoute({ allowedRoles }: ProtectedRouteProps) {
  const { isAuthenticated, token, role } = useAuth()
  const location = useLocation()
  const hasValidSession = isAuthenticated && isTokenValid(token)

  if (!hasValidSession) {
    return <Navigate to="/login" replace state={{ from: location.pathname }} />
  }

  if (allowedRoles && (!role || !allowedRoles.includes(role))) {
    return (
      <Navigate
        to="/unauthorized"
        replace
        state={{ from: location.pathname }}
      />
    )
  }

  return <Outlet />
}

export function PublicOnlyRoute() {
  const { isAuthenticated, token, role } = useAuth()

  if (isAuthenticated && isTokenValid(token) && role) {
    return <Navigate to={getHomeRoute(role)} replace />
  }

  return <Outlet />
}

export function RoleRedirect() {
  const { isAuthenticated, token, role } = useAuth()

  if (!isAuthenticated || !isTokenValid(token) || !role) {
    return <Navigate to="/login" replace />
  }

  return <Navigate to={getHomeRoute(role)} replace />
}
