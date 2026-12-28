import { StrictMode } from "react"
import { createRoot } from "react-dom/client"
import { BrowserRouter, Route, Routes } from "react-router-dom"
import { QueryClientProvider } from "@tanstack/react-query"

import "./index.css"
import { queryClient } from "@/lib/query-client"
import { ThemeProvider } from "@/components/theme-provider.tsx"
import { AuthProvider } from "@/context/auth-context.tsx"
import {
  ProtectedRoute,
  RoleRedirect,
} from "@/components/protected-route.tsx"
import AdminDashboard from "./app/dashboard/AdminDashboard.tsx"
import Intake from "./app/dashboard/Intake.tsx"
import LoginPage from "./app/dashboard/Login.tsx"
import OperatorDashboard from "./app/dashboard/OperatorDashboard.tsx"
import PersonalDetails from "./app/dashboard/PersonalDetails.tsx"
import StudentDashboard from "./app/dashboard/StudentDashboard.tsx"
import UnauthorizedPage from "./app/dashboard/Unauthorized.tsx"
import Review from "./app/dashboard/Review.tsx"
import DataManagement from "./app/dashboard/DataManagement.tsx"
import AdminSettings from "./app/dashboard/AdminSettings.tsx"
import Ceremony from "./app/dashboard/Ceremony.tsx"
import BatchGeneration from "./app/dashboard/batchGeneration.tsx"

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      <ThemeProvider>
        <AuthProvider>
          <BrowserRouter>
            <Routes>
              {/* Public Login Route (always accessible to sign in or switch accounts) */}
              <Route path="/login" element={<LoginPage />} />

              {/* Unauthorized page (requires authentication) */}
              <Route element={<ProtectedRoute />}>
                <Route path="/unauthorized" element={<UnauthorizedPage />} />
              </Route>

              {/* Staff & Admin routes */}
              <Route
                element={<ProtectedRoute allowedRoles={["ADMIN"]} />}
              >
               
                <Route path="/admin" element={<AdminDashboard />} />
                <Route path="/dataManagement" element={<DataManagement />} />
                <Route path="/settings" element={<AdminSettings />} />
                <Route path="/ceremony" element={<Ceremony />} />
                <Route path="/batchGeneration" element={<BatchGeneration />} />
              </Route>

              <Route
                element={<ProtectedRoute allowedRoles={["STAFF"]} />}
              > 
                <Route path="/opdashboard" element={<OperatorDashboard />} />
              </Route>

              {/* Student-only routes */}
              <Route element={<ProtectedRoute allowedRoles={["STUDENT"]} />}>
                <Route path="/studentDashboard" element={<StudentDashboard />} />
                <Route path="/intake" element={<Intake />} />
                <Route path="/intakedashboard" element={<Intake />} />
                <Route path="/personalDetails" element={<PersonalDetails />} />
                <Route path="/review" element={<Review />} />
              </Route>

              {/* Role-aware root and catch-all fallback */}
              <Route path="/" element={<RoleRedirect />} />
              <Route path="*" element={<RoleRedirect />} />
            </Routes>
          </BrowserRouter>
        </AuthProvider>
      </ThemeProvider>
    </QueryClientProvider>
  </StrictMode>
)
