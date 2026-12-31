import { useEffect, useMemo, useRef, useState } from "react"
import axios from "axios"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { HugeiconsIcon } from "@hugeicons/react"
import {
  Add01Icon,
  AlertCircleIcon,
  ArrowRight01Icon,
  Calendar03Icon,
  Clock01Icon,
  RefreshIcon,
  UniversityIcon,
} from "@hugeicons/core-free-icons"

import { AppSidebar } from "@/components/app-sidebar"
import { SiteHeader } from "@/components/site-header"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { SidebarInset, SidebarProvider } from "@/components/ui/sidebar"
import { api } from "@/lib/api"
import { queryKeys } from "@/lib/query-client"
import { cn } from "@/lib/utils"

type ApiSessionStatus = "DRAFT" | "SCHEDULED" | "COMPLETED"

type SessionStatus = "Scheduled" | "Draft" | "Completed"

type ApiDateTime = string | number[]

interface FacultyOption {
  id: string
  name: string
  graduates: number
}

interface CeremonySession {
  id: number
  label: string
  ceremonyName: string
  /** ISO date string YYYY-MM-DD */
  dateIso: string
  /** 24-hour time string HH:mm */
  startTime: string
  /** 24-hour time string HH:mm */
  endTime: string
  status: SessionStatus
  facultyIds: string[]
}

interface CeremonyDraft extends Omit<CeremonySession, "id"> {
  id: number | null
}

interface ApiCeremony {
  id: number
  ceremonyName: string
  startTime: ApiDateTime
  endTime: ApiDateTime
  status: ApiSessionStatus
}

interface ApiCeremonyPayload {
  ceremonyName: string
  startTime: string // "YYYY-MM-DDTHH:mm:ss"
  endTime: string // "YYYY-MM-DDTHH:mm:ss"
  status: ApiSessionStatus
}

const API_TO_UI_STATUS: Record<ApiSessionStatus, SessionStatus> = {
  DRAFT: "Draft",
  SCHEDULED: "Scheduled",
  COMPLETED: "Completed",
}

const UI_TO_API_STATUS: Record<SessionStatus, ApiSessionStatus> = {
  Draft: "DRAFT",
  Scheduled: "SCHEDULED",
  Completed: "COMPLETED",
}

const FACULTY_CATALOG: readonly FacultyOption[] = [
  {
    id: "fssm",
    name: "Faculty of Science and Marine Environment",
    graduates: 72,
  },
  {
    id: "fpsm",
    name: "Faculty of Fisheries and Food Science",
    graduates: 56,
  },
  {
    id: "fskm",
    name: "Faculty of Computer Science and Mathematics",
    graduates: 84,
  },
  {
    id: "ftkk",
    name: "Faculty of Ocean Engineering Technology",
    graduates: 63,
  },
  {
    id: "fpeps",
    name: "Faculty of Business, Economics and Social Development",
    graduates: 95,
  },
  {
    id: "fpm",
    name: "Faculty of Maritime Studies",
    graduates: 48,
  },
  {
    id: "fsma",
    name: "Faculty of Food Sciences and Agrotechnology",
    graduates: 51,
  },
]

const FACULTY_BY_ID = new Map(FACULTY_CATALOG.map((f) => [f.id, f]))

const STATUS_OPTIONS: readonly { label: SessionStatus; value: SessionStatus }[] =
  [
    { label: "Scheduled", value: "Scheduled" },
    { label: "Draft", value: "Draft" },
    { label: "Completed", value: "Completed" },
  ]

const STATUS_DOT_STYLES: Record<SessionStatus, string> = {
  Scheduled: "bg-emerald-500",
  Draft: "bg-slate-400",
  Completed: "bg-[#5B4CE6]",
}

const STATUS_BADGE_STYLES: Record<SessionStatus, string> = {
  Scheduled:
    "border-emerald-200/80 bg-emerald-50 text-emerald-700 dark:border-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300",
  Draft: "border-border bg-muted/70 text-muted-foreground dark:bg-muted/50",
  Completed:
    "border-[#C8BFF6] bg-[#F1EEFD] text-[#5B4CE6] dark:border-[#5B4CE6]/40 dark:bg-[#5B4CE6]/20 dark:text-purple-200",
}

const EMPTY_CEREMONIES: ApiCeremony[] = []

function pad2(value: number): string {
  return String(value).padStart(2, "0")
}

function getTodayIso(): string {
  const now = new Date()
  return `${now.getFullYear()}-${pad2(now.getMonth() + 1)}-${pad2(now.getDate())}`
}

function parseApiDateTime(value: ApiDateTime): {
  dateIso: string
  timeHHmm: string
  sortKey: string
} {
  if (Array.isArray(value)) {
    const [year = 2027, month = 1, day = 1, hour = 9, minute = 0] = value
    const dateIso = `${String(year).padStart(4, "0")}-${pad2(month)}-${pad2(day)}`
    const timeHHmm = `${pad2(hour)}:${pad2(minute)}`
    return { dateIso, timeHHmm, sortKey: `${dateIso}T${timeHHmm}` }
  }

  const trimmed = String(value ?? "").trim()
  const match = trimmed.match(/^(\d{4}-\d{2}-\d{2})[T ](\d{2}:\d{2})/)
  if (match) {
    return {
      dateIso: match[1],
      timeHHmm: match[2],
      sortKey: `${match[1]}T${match[2]}`,
    }
  }

  const dateIso = trimmed.slice(0, 10) || getTodayIso()
  const timeHHmm = trimmed.slice(11, 16) || "09:00"
  return { dateIso, timeHHmm, sortKey: `${dateIso}T${timeHHmm}` }
}

function sortApiCeremonies(list: ApiCeremony[]): ApiCeremony[] {
  return [...list].sort((a, b) => {
    const aKey = parseApiDateTime(a.startTime).sortKey
    const bKey = parseApiDateTime(b.startTime).sortKey
    const byTime = aKey.localeCompare(bKey)
    return byTime !== 0 ? byTime : a.id - b.id
  })
}

function fromApiCeremony(
  dto: ApiCeremony,
  index: number,
  facultyIds: string[] = []
): CeremonySession {
  const start = parseApiDateTime(dto.startTime)
  const end = parseApiDateTime(dto.endTime)

  return {
    id: dto.id,
    label: `Session ${pad2(index + 1)}`,
    ceremonyName: dto.ceremonyName,
    dateIso: start.dateIso,
    startTime: start.timeHHmm,
    endTime: end.timeHHmm,
    status: API_TO_UI_STATUS[dto.status] ?? "Draft",
    facultyIds, // TODO: map when backend adds faculties
  }
}

function normalizeTimeToHHmm(raw: string): string | null {
  const trimmed = raw.trim()
  if (!trimmed) return null

  const twentyFourMatch = trimmed.match(/^(\d{1,2}):(\d{2})(?::\d{2})?$/)
  if (twentyFourMatch) {
    const hours = Number(twentyFourMatch[1])
    const minutes = Number(twentyFourMatch[2])
    if (hours >= 0 && hours <= 23 && minutes >= 0 && minutes <= 59) {
      return `${pad2(hours)}:${pad2(minutes)}`
    }
    return null
  }

  const twelveHourMatch = trimmed.match(
    /^(\d{1,2}):(\d{2})\s*(AM|PM)$/i
  )
  if (twelveHourMatch) {
    let hours = Number(twelveHourMatch[1])
    const minutes = Number(twelveHourMatch[2])
    const meridiem = twelveHourMatch[3].toUpperCase()
    if (hours < 1 || hours > 12 || minutes < 0 || minutes > 59) return null
    if (meridiem === "AM") {
      hours = hours === 12 ? 0 : hours
    } else {
      hours = hours === 12 ? 12 : hours + 12
    }
    return `${pad2(hours)}:${pad2(minutes)}`
  }

  return null
}

function formatDisplayTime(timeHHmm: string): string {
  const normalized = normalizeTimeToHHmm(timeHHmm)
  if (!normalized) return timeHHmm
  const [hoursStr, minutesStr] = normalized.split(":")
  const hours24 = Number(hoursStr)
  const meridiem = hours24 >= 12 ? "PM" : "AM"
  const hours12 = hours24 % 12 || 12
  return `${hours12}:${minutesStr} ${meridiem}`
}

function timeToMinutes(timeHHmm: string): number {
  const [hours, minutes] = timeHHmm.split(":").map(Number)
  return hours * 60 + minutes
}

function toApiCeremonyPayload(
  ceremonyName: string,
  dateIso: string,
  startHHmm: string,
  endHHmm: string,
  status: SessionStatus
): ApiCeremonyPayload {
  return {
    ceremonyName: ceremonyName.trim(),
    startTime: `${dateIso}T${startHHmm}:00`,
    endTime: `${dateIso}T${endHHmm}:00`,
    status: UI_TO_API_STATUS[status],
  }
}

async function fetchCeremonies(signal?: AbortSignal): Promise<ApiCeremony[]> {
  const result = await api.get<ApiCeremony[]>("/api/ceremonies", { signal })
  return Array.isArray(result.data) ? sortApiCeremonies(result.data) : []
}

async function createCeremonyRequest(
  payload: ApiCeremonyPayload
): Promise<ApiCeremony> {
  const result = await api.post<ApiCeremony>("/api/ceremonies", payload)
  return result.data
}

async function updateCeremonyRequest({
  id,
  payload,
}: {
  id: number
  payload: ApiCeremonyPayload
}): Promise<ApiCeremony> {
  const result = await api.put<ApiCeremony>(`/api/ceremonies/${id}`, payload)
  return result.data
}

function extractApiErrorMessage(error: unknown, fallback: string): string {
  if (axios.isAxiosError(error)) {
    const data = error.response?.data as
      | { message?: string; error?: string }
      | string
      | undefined
    if (typeof data === "string" && data.trim()) {
      return data.trim()
    }
    if (data && typeof data === "object") {
      if (typeof data.message === "string" && data.message.trim()) {
        return data.message.trim()
      }
      if (typeof data.error === "string" && data.error.trim()) {
        return data.error.trim()
      }
    }
    if (error.response?.status === 403) {
      return "You do not have permission to modify ceremony sessions."
    }
  }
  if (error instanceof Error && error.message.trim()) {
    return error.message.trim()
  }
  return fallback
}

function parseIsoDate(dateIso: string): Date | null {
  const parts = dateIso.split("-").map(Number)
  if (parts.length !== 3 || parts.some((n) => Number.isNaN(n))) return null
  const [year, month, day] = parts
  const date = new Date(year, month - 1, day)
  return Number.isNaN(date.getTime()) ? null : date
}

function formatShortDate(dateIso: string): string {
  const date = parseIsoDate(dateIso)
  if (!date) return dateIso
  const day = date.getDate()
  const month = new Intl.DateTimeFormat("en-US", { month: "short" }).format(
    date
  )
  const year = date.getFullYear()
  return `${day} ${month} ${year}`
}

function formatDayGroupHeading(dateIso: string): string {
  const date = parseIsoDate(dateIso)
  if (!date) return dateIso.toUpperCase()
  const weekday = new Intl.DateTimeFormat("en-US", {
    weekday: "long",
  }).format(date)
  const day = date.getDate()
  const month = new Intl.DateTimeFormat("en-US", { month: "long" }).format(date)
  return `${weekday}, ${day} ${month}`.toUpperCase()
}

function formatScheduleDateRange(sessions: CeremonySession[]): string {
  const validDates = sessions
    .map((s) => ({ iso: s.dateIso, date: parseIsoDate(s.dateIso) }))
    .filter((entry): entry is { iso: string; date: Date } => entry.date !== null)
    .sort((a, b) => a.date.getTime() - b.date.getTime())

  if (validDates.length === 0) return "No dates scheduled"

  const first = validDates[0].date
  const last = validDates[validDates.length - 1].date
  const firstMonth = new Intl.DateTimeFormat("en-US", { month: "long" }).format(
    first
  )
  const lastMonth = new Intl.DateTimeFormat("en-US", { month: "long" }).format(
    last
  )

  if (
    first.getFullYear() === last.getFullYear() &&
    first.getMonth() === last.getMonth()
  ) {
    if (first.getDate() === last.getDate()) {
      return `${first.getDate()} ${firstMonth} ${first.getFullYear()}`
    }
    return `${first.getDate()}–${last.getDate()} ${firstMonth} ${first.getFullYear()}`
  }

  if (first.getFullYear() === last.getFullYear()) {
    return `${first.getDate()} ${firstMonth} – ${last.getDate()} ${lastMonth} ${first.getFullYear()}`
  }

  return `${first.getDate()} ${firstMonth} ${first.getFullYear()} – ${last.getDate()} ${lastMonth} ${last.getFullYear()}`
}

function buildNewSessionDraft(existingSessions: CeremonySession[]): CeremonyDraft {
  const existingNames = new Set(
    existingSessions.map((s) => s.ceremonyName.trim().toLowerCase())
  )
  let sessionNumber = existingSessions.length + 1
  const lastSession = existingSessions[existingSessions.length - 1]
  const dateIso = lastSession?.dateIso || getTodayIso()
  const year = dateIso.slice(0, 4) || String(new Date().getFullYear())

  let padded = pad2(sessionNumber)
  let candidateName = `UMT Convocation ${year} – Session ${padded}`
  while (existingNames.has(candidateName.toLowerCase())) {
    sessionNumber += 1
    padded = pad2(sessionNumber)
    candidateName = `UMT Convocation ${year} – Session ${padded}`
  }

  // Pick a default time slot that avoids an obvious morning overlap on the same date
  const sameDaySessions = existingSessions.filter((s) => s.dateIso === dateIso)
  const hasMorningSession = sameDaySessions.some(
    (s) => timeToMinutes(s.startTime) < 12 * 60
  )

  return {
    id: null,
    label: `Session ${padded}`,
    ceremonyName: candidateName,
    dateIso,
    startTime: hasMorningSession ? "14:00" : "09:00",
    endTime: hasMorningSession ? "16:30" : "11:30",
    status: "Draft",
    facultyIds: [],
  }
}

export default function Ceremony() {
  const queryClient = useQueryClient()

  const {
    data: apiCeremonies = EMPTY_CEREMONIES,
    isPending: isLoadingSessions,
    isError: isLoadError,
    error: loadError,
    refetch: refetchSessions,
  } = useQuery({
    queryKey: queryKeys.ceremonies,
    queryFn: ({ signal }) => fetchCeremonies(signal),
  })

  // Local faculty assignments until backend supports ceremony-to-faculty mapping
  const [facultyAssignments, setFacultyAssignments] = useState<
    Record<number, string[]>
  >({})

  const sessions = useMemo(
    () =>
      apiCeremonies.map((dto, index) =>
        fromApiCeremony(dto, index, facultyAssignments[dto.id] ?? [])
      ),
    [apiCeremonies, facultyAssignments]
  )

  const [selectedSessionId, setSelectedSessionId] = useState<number | null>(
    null
  )
  const [isCreating, setIsCreating] = useState<boolean>(false)
  const [draftOverride, setDraftOverride] = useState<CeremonyDraft | null>(null)
  const [formError, setFormError] = useState<string | null>(null)
  const [justSaved, setJustSaved] = useState<boolean>(false)
  const [isFacultyDialogOpen, setIsFacultyDialogOpen] = useState<boolean>(false)
  const [pendingFacultyIds, setPendingFacultyIds] = useState<string[]>([])

  const dateInputRef = useRef<HTMLInputElement | null>(null)
  const startTimeInputRef = useRef<HTMLInputElement | null>(null)
  const endTimeInputRef = useRef<HTMLInputElement | null>(null)
  const saveTimerRef = useRef<number | null>(null)

  useEffect(() => {
    return () => {
      if (saveTimerRef.current !== null) {
        window.clearTimeout(saveTimerRef.current)
      }
    }
  }, [])

  const activeSession = useMemo<CeremonySession | null>(() => {
    if (isCreating || sessions.length === 0) return null
    if (selectedSessionId !== null) {
      const found = sessions.find((s) => s.id === selectedSessionId)
      if (found) return found
    }
    return sessions[0]
  }, [isCreating, sessions, selectedSessionId])

  const draft = useMemo<CeremonyDraft | null>(() => {
    if (isCreating) return draftOverride
    if (!activeSession) return null
    if (draftOverride && draftOverride.id === activeSession.id) {
      return {
        ...draftOverride,
        label: activeSession.label,
        facultyIds: activeSession.facultyIds,
      }
    }
    return activeSession
  }, [isCreating, activeSession, draftOverride])

  const triggerSavedIndicator = () => {
    setJustSaved(true)
    if (saveTimerRef.current !== null) {
      window.clearTimeout(saveTimerRef.current)
    }
    saveTimerRef.current = window.setTimeout(() => {
      setJustSaved(false)
    }, 2000)
  }

  const createMutation = useMutation({
    mutationFn: createCeremonyRequest,
    onSuccess: (created) => {
      const pendingFaculties = draftOverride?.facultyIds ?? []
      if (pendingFaculties.length > 0) {
        setFacultyAssignments((prev) => ({
          ...prev,
          [created.id]: pendingFaculties,
        }))
      }

      queryClient.setQueryData<ApiCeremony[]>(
        queryKeys.ceremonies,
        (prev = []) =>
          sortApiCeremonies([
            ...prev.filter((item) => item.id !== created.id),
            created,
          ])
      )
      void queryClient.invalidateQueries({ queryKey: queryKeys.ceremonies })

      setIsCreating(false)
      setSelectedSessionId(created.id)
      setDraftOverride(null)
      setFormError(null)
      triggerSavedIndicator()
    },
    onError: (error) => {
      setFormError(
        extractApiErrorMessage(error, "Failed to create ceremony session.")
      )
    },
  })

  const updateMutation = useMutation({
    mutationFn: updateCeremonyRequest,
    onSuccess: (updated) => {
      queryClient.setQueryData<ApiCeremony[]>(
        queryKeys.ceremonies,
        (prev = []) =>
          sortApiCeremonies(
            prev.map((item) => (item.id === updated.id ? updated : item))
          )
      )
      void queryClient.invalidateQueries({ queryKey: queryKeys.ceremonies })

      setSelectedSessionId(updated.id)
      setDraftOverride(null)
      setFormError(null)
      triggerSavedIndicator()
    },
    onError: (error) => {
      setFormError(
        extractApiErrorMessage(error, "Failed to save ceremony changes.")
      )
    },
  })

  const isSaving = createMutation.isPending || updateMutation.isPending

  const selectSession = (session: CeremonySession) => {
    setIsCreating(false)
    setSelectedSessionId(session.id)
    setDraftOverride(null)
    setFormError(null)
    setJustSaved(false)
  }

  const handleStartNewSession = () => {
    const newDraft = buildNewSessionDraft(sessions)
    setIsCreating(true)
    setDraftOverride(newDraft)
    setFormError(null)
    setJustSaved(false)
  }

  const handleCancelNewSession = () => {
    setIsCreating(false)
    setDraftOverride(null)
    setFormError(null)
    setJustSaved(false)
  }

  const updateDraftField = (updater: (prev: CeremonyDraft) => CeremonyDraft) => {
    if (!draft) return
    setDraftOverride(updater(draft))
    if (formError) setFormError(null)
    if (justSaved) setJustSaved(false)
  }

  const handleSaveChanges = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (!draft || isSaving) return

    setFormError(null)

    const trimmedName = draft.ceremonyName.trim()
    if (!trimmedName) {
      setFormError("Ceremony name cannot be blank.")
      return
    }

    if (!parseIsoDate(draft.dateIso)) {
      setFormError("Please select a valid session date.")
      return
    }

    const normalizedStart = normalizeTimeToHHmm(draft.startTime)
    const normalizedEnd = normalizeTimeToHHmm(draft.endTime)
    if (!normalizedStart || !normalizedEnd) {
      setFormError("Please enter valid start and end times.")
      return
    }

    const startMinutes = timeToMinutes(normalizedStart)
    const endMinutes = timeToMinutes(normalizedEnd)
    if (endMinutes <= startMinutes) {
      setFormError("End time must be after start time.")
      return
    }

    if (startMinutes < 8 * 60 || endMinutes > 18 * 60) {
      setFormError("Sessions must be between 8:00 AM and 6:00 PM.")
      return
    }

    const payload = toApiCeremonyPayload(
      trimmedName,
      draft.dateIso,
      normalizedStart,
      normalizedEnd,
      draft.status
    )

    if (draft.id === null) {
      createMutation.mutate(payload)
    } else {
      updateMutation.mutate({ id: draft.id, payload })
    }
  }

  const openAssignFacultiesDialog = () => {
    if (!draft) return
    setPendingFacultyIds(draft.facultyIds)
    setIsFacultyDialogOpen(true)
  }

  const togglePendingFaculty = (facultyId: string) => {
    setPendingFacultyIds((prev) =>
      prev.includes(facultyId)
        ? prev.filter((id) => id !== facultyId)
        : [...prev, facultyId]
    )
  }

  const handleApplyFaculties = () => {
    if (!draft) return
    if (draft.id === null) {
      setDraftOverride({ ...draft, facultyIds: pendingFacultyIds })
    } else {
      const sessionId = draft.id
      setFacultyAssignments((prev) => ({
        ...prev,
        [sessionId]: pendingFacultyIds,
      }))
    }
    setIsFacultyDialogOpen(false)
  }

  const assignedFaculties = useMemo(() => {
    if (!draft) return []
    return draft.facultyIds
      .map((id) => FACULTY_BY_ID.get(id))
      .filter((item): item is FacultyOption => item !== undefined)
  }, [draft])

  const totalGraduates = useMemo(
    () => assignedFaculties.reduce((sum, faculty) => sum + faculty.graduates, 0),
    [assignedFaculties]
  )

  const groupedSessions = useMemo(() => {
    const groups = new Map<string, CeremonySession[]>()
    for (const session of sessions) {
      const existing = groups.get(session.dateIso)
      if (existing) {
        existing.push(session)
      } else {
        groups.set(session.dateIso, [session])
      }
    }
    return Array.from(groups.entries()).sort(([a], [b]) => a.localeCompare(b))
  }, [sessions])

  const scheduleRangeLabel = useMemo(
    () => formatScheduleDateRange(sessions),
    [sessions]
  )

  const scheduleSubtitle = useMemo(() => {
    if (sessions.length === 0) return "No convocation sessions configured"
    const firstYear = sessions[0].dateIso.slice(0, 4)
    return firstYear ? `UMT Convocation ${firstYear}` : "UMT Convocation"
  }, [sessions])

  return (
    <SidebarProvider>
      <AppSidebar />
      <SidebarInset>
        <SiteHeader
          breadcrumbs={[{ label: "Admin" }, { label: "Ceremony" }]}
        />
        <main className="flex flex-1 flex-col min-h-[calc(100svh-3.5rem)] px-4 sm:px-6 lg:px-8 py-5 sm:py-7 gap-6 overflow-y-auto">
          {/* Top header container */}
          <div className="shrink-0 w-full flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h1 className="text-2xl sm:text-[26px] font-bold tracking-tight text-foreground">
                Ceremony &amp; Session Setup
              </h1>
              <p className="text-sm text-muted-foreground mt-0.5">
                Schedule convocation sessions and assign faculties.
              </p>
            </div>

            <Button
              type="button"
              onClick={handleStartNewSession}
              disabled={isSaving}
              className="h-10 w-fit px-4 gap-2 rounded-lg bg-[#5B4CE6] text-white hover:bg-[#4C3DD4] font-medium cursor-pointer"
            >
              <HugeiconsIcon icon={Add01Icon} size={16} strokeWidth={2.2} />
              New session
            </Button>
          </div>

          {/* Load error banner */}
          {isLoadError && (
            <div className="shrink-0 w-full rounded-xl border border-destructive/40 bg-destructive/5 px-5 py-4 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-start gap-2.5 text-sm text-destructive">
                <HugeiconsIcon
                  icon={AlertCircleIcon}
                  size={18}
                  strokeWidth={2}
                  className="shrink-0 mt-0.5"
                />
                <span>
                  {extractApiErrorMessage(
                    loadError,
                    "Unable to load ceremony sessions from the server."
                  )}
                </span>
              </div>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => void refetchSessions()}
                className="gap-1.5 cursor-pointer"
              >
                <HugeiconsIcon icon={RefreshIcon} size={14} strokeWidth={2} />
                Retry
              </Button>
            </div>
          )}

          {/* Active session editor + assigned faculties card */}
          {isLoadingSessions && !draft ? (
            <div className="shrink-0 w-full rounded-xl border bg-card p-6 shadow-xs">
              <div className="flex items-center gap-2.5 text-sm text-muted-foreground">
                <span className="size-2 rounded-full bg-[#5B4CE6] animate-pulse" />
                Loading ceremony sessions...
              </div>
            </div>
          ) : !draft ? (
            <div className="shrink-0 w-full rounded-xl border border-dashed bg-card p-8 shadow-xs flex flex-col items-center justify-center text-center gap-3">
              <div className="size-11 rounded-full bg-[#F1EEFD] dark:bg-[#5B4CE6]/20 text-[#5B4CE6] dark:text-purple-300 flex items-center justify-center">
                <HugeiconsIcon
                  icon={Calendar03Icon}
                  size={20}
                  strokeWidth={1.8}
                />
              </div>
              <div>
                <h2 className="text-base font-semibold text-foreground">
                  No ceremony sessions yet
                </h2>
                <p className="text-sm text-muted-foreground mt-1">
                  Create your first convocation session to set its date, time,
                  and status.
                </p>
              </div>
              <Button
                type="button"
                onClick={handleStartNewSession}
                className="mt-1 h-9 px-4 gap-2 rounded-lg bg-[#5B4CE6] text-white hover:bg-[#4C3DD4] text-sm font-medium cursor-pointer"
              >
                <HugeiconsIcon icon={Add01Icon} size={15} strokeWidth={2.2} />
                Create first session
              </Button>
            </div>
          ) : (
            <form
              onSubmit={handleSaveChanges}
              className="shrink-0 w-full rounded-xl border bg-card shadow-xs overflow-hidden"
            >
              <div className="grid grid-cols-1 lg:grid-cols-12">
                {/* Left: Session details */}
                <div className="lg:col-span-8 p-5 sm:p-6 flex flex-col gap-4">
                  <div className="flex items-center justify-between gap-2">
                    <h2 className="text-[15px] font-semibold text-foreground">
                      {draft.id === null
                        ? `New session (${draft.label})`
                        : `${draft.label} details`}
                    </h2>
                    {draft.id === null && (
                      <span className="inline-flex items-center rounded-md border border-[#C8BFF6] bg-[#F1EEFD] px-2 py-0.5 text-[11px] font-medium text-[#5B4CE6] dark:border-[#5B4CE6]/40 dark:bg-[#5B4CE6]/20 dark:text-purple-200">
                        Unsaved draft
                      </span>
                    )}
                  </div>

                  {formError && (
                    <div
                      role="alert"
                      className="rounded-lg border border-destructive/40 bg-destructive/10 px-3.5 py-2.5 flex items-start gap-2.5 text-xs sm:text-sm text-destructive"
                    >
                      <HugeiconsIcon
                        icon={AlertCircleIcon}
                        size={16}
                        strokeWidth={2}
                        className="shrink-0 mt-0.5"
                      />
                      <span>{formError}</span>
                    </div>
                  )}

                  <div className="flex flex-col gap-1.5">
                    <Label
                      htmlFor="ceremony-name"
                      className="text-xs font-semibold text-foreground"
                    >
                      Ceremony name
                    </Label>
                    <Input
                      id="ceremony-name"
                      type="text"
                      value={draft.ceremonyName}
                      onChange={(event) =>
                        updateDraftField((prev) => ({
                          ...prev,
                          ceremonyName: event.target.value,
                        }))
                      }
                      placeholder="e.g. UMT Convocation 2027 – Session 01"
                      className="h-10 bg-background text-sm"
                      required
                    />
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    {/* Session date */}
                    <div className="flex flex-col gap-1.5">
                      <Label
                        htmlFor="session-date-display"
                        className="text-xs font-semibold text-foreground"
                      >
                        Session date
                      </Label>
                      <div className="relative">
                        <Input
                          id="session-date-display"
                          type="text"
                          readOnly
                          value={formatShortDate(draft.dateIso)}
                          onClick={() => {
                            if (dateInputRef.current?.showPicker) {
                              dateInputRef.current.showPicker()
                            } else {
                              dateInputRef.current?.focus()
                            }
                          }}
                          className="h-10 bg-background pr-10 text-sm cursor-pointer tabular-nums"
                        />
                        <input
                          ref={dateInputRef}
                          type="date"
                          aria-label="Choose session date"
                          value={draft.dateIso}
                          onChange={(event) => {
                            if (event.target.value) {
                              updateDraftField((prev) => ({
                                ...prev,
                                dateIso: event.target.value,
                              }))
                            }
                          }}
                          className="sr-only"
                        />
                        <button
                          type="button"
                          aria-label="Open date picker"
                          onClick={() => {
                            if (dateInputRef.current?.showPicker) {
                              dateInputRef.current.showPicker()
                            } else {
                              dateInputRef.current?.click()
                            }
                          }}
                          className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground transition-colors cursor-pointer"
                        >
                          <HugeiconsIcon
                            icon={Calendar03Icon}
                            size={16}
                            strokeWidth={1.8}
                          />
                        </button>
                      </div>
                    </div>

                    {/* Status */}
                    <div className="flex flex-col gap-1.5">
                      <Label
                        htmlFor="session-status"
                        className="text-xs font-semibold text-foreground"
                      >
                        Status
                      </Label>
                      <Select
                        value={draft.status}
                        onValueChange={(value) => {
                          if (
                            value === "Scheduled" ||
                            value === "Draft" ||
                            value === "Completed"
                          ) {
                            updateDraftField((prev) => ({
                              ...prev,
                              status: value,
                            }))
                          }
                        }}
                        items={STATUS_OPTIONS.map((opt) => ({
                          label: opt.label,
                          value: opt.value,
                        }))}
                      >
                        <SelectTrigger
                          id="session-status"
                          className="data-[size=default]:h-10 w-full bg-background px-3 text-sm"
                        >
                          <span className="inline-flex items-center gap-2 min-w-0 truncate">
                            <span
                              aria-hidden="true"
                              className={cn(
                                "size-2 shrink-0 rounded-full",
                                STATUS_DOT_STYLES[draft.status]
                              )}
                            />
                            <SelectValue placeholder="Select status" />
                          </span>
                        </SelectTrigger>
                        <SelectContent
                          align="start"
                          alignItemWithTrigger={false}
                          className="w-auto min-w-(--anchor-width)"
                        >
                          <SelectGroup>
                            {STATUS_OPTIONS.map((option) => (
                              <SelectItem
                                key={option.value}
                                value={option.value}
                                className="py-1.5 text-sm"
                              >
                                <span className="inline-flex items-center gap-2">
                                  <span
                                    aria-hidden="true"
                                    className={cn(
                                      "size-2 rounded-full",
                                      STATUS_DOT_STYLES[option.value]
                                    )}
                                  />
                                  {option.label}
                                </span>
                              </SelectItem>
                            ))}
                          </SelectGroup>
                        </SelectContent>
                      </Select>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    {/* Start time */}
                    <div className="flex flex-col gap-1.5">
                      <Label
                        htmlFor="session-start-time"
                        className="text-xs font-semibold text-foreground"
                      >
                        Start time
                      </Label>
                      <div className="relative">
                        <Input
                          ref={startTimeInputRef}
                          id="session-start-time"
                          type="time"
                          min="08:00"
                          max="18:00"
                          value={draft.startTime}
                          onChange={(event) =>
                            updateDraftField((prev) => ({
                              ...prev,
                              startTime: event.target.value,
                            }))
                          }
                          className="h-10 bg-background pr-10 text-sm tabular-nums [&::-webkit-calendar-picker-indicator]:opacity-0 [&::-webkit-calendar-picker-indicator]:pointer-events-none"
                          required
                        />
                        <button
                          type="button"
                          aria-label="Open start time picker"
                          onClick={() => {
                            if (startTimeInputRef.current?.showPicker) {
                              startTimeInputRef.current.showPicker()
                            } else {
                              startTimeInputRef.current?.focus()
                            }
                          }}
                          className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground transition-colors cursor-pointer"
                        >
                          <HugeiconsIcon
                            icon={Clock01Icon}
                            size={16}
                            strokeWidth={1.8}
                          />
                        </button>
                      </div>
                    </div>

                    {/* End time */}
                    <div className="flex flex-col gap-1.5">
                      <Label
                        htmlFor="session-end-time"
                        className="text-xs font-semibold text-foreground"
                      >
                        End time
                      </Label>
                      <div className="relative">
                        <Input
                          ref={endTimeInputRef}
                          id="session-end-time"
                          type="time"
                          min="08:00"
                          max="18:00"
                          value={draft.endTime}
                          onChange={(event) =>
                            updateDraftField((prev) => ({
                              ...prev,
                              endTime: event.target.value,
                            }))
                          }
                          className="h-10 bg-background pr-10 text-sm tabular-nums [&::-webkit-calendar-picker-indicator]:opacity-0 [&::-webkit-calendar-picker-indicator]:pointer-events-none"
                          required
                        />
                        <button
                          type="button"
                          aria-label="Open end time picker"
                          onClick={() => {
                            if (endTimeInputRef.current?.showPicker) {
                              endTimeInputRef.current.showPicker()
                            } else {
                              endTimeInputRef.current?.focus()
                            }
                          }}
                          className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground transition-colors cursor-pointer"
                        >
                          <HugeiconsIcon
                            icon={Clock01Icon}
                            size={16}
                            strokeWidth={1.8}
                          />
                        </button>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Right: Assigned faculties */}
                <div className="lg:col-span-4 border-t lg:border-t-0 lg:border-l border-border p-5 sm:p-6 flex flex-col gap-3.5">
                  <div>
                    <h2 className="text-[15px] font-semibold text-foreground">
                      Assigned faculties
                    </h2>
                    <p className="text-xs text-muted-foreground mt-0.5 tabular-nums">
                      {assignedFaculties.length}{" "}
                      {assignedFaculties.length === 1 ? "faculty" : "faculties"}{" "}
                      · {totalGraduates}{" "}
                      {totalGraduates === 1 ? "graduate" : "graduates"}
                    </p>
                  </div>

                  {assignedFaculties.length === 0 ? (
                    <div className="rounded-lg border border-dashed bg-muted/25 px-3.5 py-5 text-center text-xs text-muted-foreground">
                      No faculties assigned to this session yet.
                    </div>
                  ) : (
                    <div className="flex flex-col gap-2.5">
                      {assignedFaculties.map((faculty) => (
                        <div
                          key={faculty.id}
                          className="rounded-lg bg-muted/50 dark:bg-muted/30 px-3.5 py-3 flex items-center gap-3"
                        >
                          <div className="size-8 shrink-0 rounded-md bg-[#F1EEFD] dark:bg-[#5B4CE6]/20 text-[#5B4CE6] dark:text-purple-300 flex items-center justify-center">
                            <HugeiconsIcon
                              icon={UniversityIcon}
                              size={16}
                              strokeWidth={1.9}
                            />
                          </div>
                          <div className="min-w-0 flex-1">
                            <p className="text-xs font-semibold text-foreground leading-snug">
                              {faculty.name}
                            </p>
                            <p className="text-xs text-muted-foreground mt-0.5 tabular-nums">
                              {faculty.graduates} graduates
                            </p>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}

                  <div className="pt-0.5">
                    <Button
                      type="button"
                      variant="outline"
                      onClick={openAssignFacultiesDialog}
                      className="h-9 px-3.5 gap-1.5 rounded-lg border-[#DDD8F8] bg-background text-xs font-medium text-[#5B4CE6] hover:bg-[#F1EEFD]/70 hover:text-[#4C3DD4] dark:border-[#5B4CE6]/40 dark:text-purple-300 dark:hover:bg-[#5B4CE6]/15 cursor-pointer"
                    >
                      <HugeiconsIcon
                        icon={Add01Icon}
                        size={14}
                        strokeWidth={2.2}
                      />
                      Assign faculties
                    </Button>
                  </div>
                </div>
              </div>

              {/* Card footer */}
              <div className="border-t border-border px-5 sm:px-6 py-3.5 flex flex-wrap items-center justify-between gap-3">
                <p className="text-xs text-muted-foreground">
                  Times shown in MYT (UTC+8) · Operating hours 8:00 AM – 6:00 PM
                </p>
                <div className="flex items-center gap-2">
                  {isCreating && (
                    <Button
                      type="button"
                      variant="outline"
                      onClick={handleCancelNewSession}
                      disabled={isSaving}
                      className="h-9 px-4 rounded-lg text-xs sm:text-sm font-medium cursor-pointer"
                    >
                      Cancel
                    </Button>
                  )}
                  <Button
                    type="submit"
                    disabled={isSaving}
                    className="h-9 px-4 rounded-lg bg-[#5B4CE6] text-white hover:bg-[#4C3DD4] text-xs sm:text-sm font-medium cursor-pointer"
                  >
                    {isSaving
                      ? draft.id === null
                        ? "Creating..."
                        : "Saving..."
                      : draft.id === null
                        ? "Create session"
                        : justSaved
                          ? "Saved"
                          : "Save changes"}
                  </Button>
                </div>
              </div>
            </form>
          )}

          {/* Session schedule card */}
          <section className="shrink-0 w-full rounded-xl border bg-card p-5 sm:p-6 shadow-xs flex flex-col gap-5">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h2 className="text-[15px] font-semibold text-foreground">
                  Session schedule
                </h2>
                <p className="text-xs text-muted-foreground mt-0.5">
                  {scheduleSubtitle}
                </p>
              </div>

              <div className="inline-flex items-center gap-1.5 rounded-lg border bg-muted/30 px-3 py-1.5 text-xs font-medium text-foreground/80 tabular-nums">
                <HugeiconsIcon
                  icon={Calendar03Icon}
                  size={14}
                  strokeWidth={1.8}
                  className="text-muted-foreground"
                />
                <span>{scheduleRangeLabel}</span>
              </div>
            </div>

            {isLoadingSessions ? (
              <div className="rounded-lg border border-dashed bg-muted/20 px-4 py-8 text-center text-xs text-muted-foreground">
                Loading schedule...
              </div>
            ) : groupedSessions.length === 0 ? (
              <div className="rounded-lg border border-dashed bg-muted/20 px-4 py-8 text-center text-xs text-muted-foreground">
                No sessions scheduled yet. Click &ldquo;New session&rdquo; to
                add one.
              </div>
            ) : (
              <div className="grid grid-cols-1 xl:grid-cols-2 gap-5">
                {groupedSessions.map(([dateIso, daySessions]) => (
                  <div key={dateIso} className="flex flex-col gap-2.5">
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                      {formatDayGroupHeading(dateIso)}
                    </p>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      {daySessions.map((session) => {
                        const isSelected =
                          !isCreating && activeSession?.id === session.id

                        return (
                          <button
                            key={session.id}
                            type="button"
                            onClick={() => selectSession(session)}
                            aria-pressed={isSelected}
                            className={cn(
                              "w-full text-left rounded-xl border p-4 flex flex-col gap-2.5 transition-colors cursor-pointer",
                              isSelected
                                ? "border-[#C8BFF6] bg-[#F6F4FF] dark:border-[#5B4CE6]/60 dark:bg-[#5B4CE6]/15"
                                : "border-border bg-card hover:border-border/80 hover:bg-muted/25"
                            )}
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span
                                className={cn(
                                  "text-sm font-semibold truncate",
                                  isSelected
                                    ? "text-[#5B4CE6] dark:text-purple-200"
                                    : "text-foreground"
                                )}
                              >
                                {session.label}
                              </span>
                              <HugeiconsIcon
                                icon={ArrowRight01Icon}
                                size={15}
                                strokeWidth={2}
                                className={cn(
                                  "shrink-0",
                                  isSelected
                                    ? "text-[#5B4CE6] dark:text-purple-300"
                                    : "text-muted-foreground"
                                )}
                              />
                            </div>

                            <p className="text-xs text-foreground/80 truncate">
                              {session.ceremonyName}
                            </p>

                            <div className="inline-flex items-center gap-1.5 text-xs text-muted-foreground tabular-nums">
                              <HugeiconsIcon
                                icon={Clock01Icon}
                                size={13}
                                strokeWidth={1.8}
                                className="shrink-0"
                              />
                              <span>
                                {formatDisplayTime(session.startTime)} –{" "}
                                {formatDisplayTime(session.endTime)}
                              </span>
                            </div>

                            <div className="pt-0.5">
                              <span
                                className={cn(
                                  "inline-flex items-center rounded-md border px-2 py-0.5 text-[11px] font-medium",
                                  STATUS_BADGE_STYLES[session.status]
                                )}
                              >
                                {session.status}
                              </span>
                            </div>
                          </button>
                        )
                      })}
                    </div>
                  </div>
                ))}
              </div>
            )}

            <div className="border-t border-border pt-3.5 flex items-center justify-between text-xs text-muted-foreground tabular-nums">
              <span>
                {sessions.length}{" "}
                {sessions.length === 1 ? "session" : "sessions"}
              </span>
              <span>MYT (UTC+8)</span>
            </div>
          </section>
        </main>

        {/* Assign faculties modal */}
        <Dialog
          open={isFacultyDialogOpen}
          onOpenChange={setIsFacultyDialogOpen}
        >
          <DialogContent className="max-w-md">
            <DialogHeader>
              <DialogTitle>
                Assign faculties to {draft?.label ?? "session"}
              </DialogTitle>
              <DialogDescription>
                Select which faculties will attend this convocation session.
              </DialogDescription>
            </DialogHeader>

            <div className="flex flex-col gap-2 max-h-80 overflow-y-auto pr-1">
              {FACULTY_CATALOG.map((faculty) => {
                const checked = pendingFacultyIds.includes(faculty.id)
                return (
                  <label
                    key={faculty.id}
                    className={cn(
                      "flex items-center gap-3 rounded-lg border px-3.5 py-2.5 transition-colors cursor-pointer",
                      checked
                        ? "border-[#C8BFF6] bg-[#F6F4FF]/70 dark:border-[#5B4CE6]/50 dark:bg-[#5B4CE6]/15"
                        : "border-border hover:bg-muted/40"
                    )}
                  >
                    <Checkbox
                      checked={checked}
                      onCheckedChange={() => togglePendingFaculty(faculty.id)}
                    />
                    <div className="min-w-0 flex-1">
                      <p className="text-xs font-semibold text-foreground leading-snug">
                        {faculty.name}
                      </p>
                      <p className="text-[11px] text-muted-foreground tabular-nums">
                        {faculty.graduates} graduates
                      </p>
                    </div>
                  </label>
                )
              })}
            </div>

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setIsFacultyDialogOpen(false)}
                className="cursor-pointer"
              >
                Cancel
              </Button>
              <Button
                type="button"
                onClick={handleApplyFaculties}
                className="bg-[#5B4CE6] text-white hover:bg-[#4C3DD4] cursor-pointer"
              >
                Apply selection
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </SidebarInset>
    </SidebarProvider>
  )
}
