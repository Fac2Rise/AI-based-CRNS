import axios from "axios"
import {
  AUTH_CLEARED_EVENT,
  clearAuthStorage,
  isTokenValid,
} from "@/context/auth-context"

export const api = axios.create({
  baseURL: import.meta.env.VITE_API_BASE_URL || "",
})

api.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem("token")
    if (token && isTokenValid(token)) {
      config.headers.Authorization = `Bearer ${token}`
    }
    return config
  },
  (error) => Promise.reject(error)
)

api.interceptors.response.use(
  (response) => response,
  (error) => {
    const requestUrl: string = error.config?.url || ""
    const isLoginRequest = requestUrl.includes("/api/auth/login")

    if (error.response?.status === 401 && !isLoginRequest) {
      clearAuthStorage()
      window.dispatchEvent(new Event(AUTH_CLEARED_EVENT))
      if (window.location.pathname !== "/login") {
        window.location.href = "/login"
      }
    }
    return Promise.reject(error)
  }
)
