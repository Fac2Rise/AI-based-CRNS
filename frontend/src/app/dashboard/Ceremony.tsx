import { useEffect, useMemo, useRef, useState } from "react"
import { HugeiconsIcon } from "@hugeicons/react"
import {
  Add01Icon,
  ArrowRight01Icon,
  Calendar03Icon,
  Clock01Icon,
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
import { cn } from "@/lib/utils"

type SessionStatus = "Scheduled" | "Draft" | "Completed"

interface FacultyOption {
  id: string
  name: string
  graduates: number
}

interface CeremonySession {
  id: string
  label: string
  ceremonyName: string
  /** ISO date string YYYY-MM-DD */
  dateIso: string
  startTime: string
  endTime: string
  status: SessionStatus
  facultyIds: string[]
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
  Draft:
    "border-border bg-muted/70 text-muted-foreground dark:bg-muted/50",
  Completed:
    "border-[#C8BFF6] bg-[#F1EEFD] text-[#5B4CE6] dark:border-[#5B4CE6]/40 dark:bg-[#5B4CE6]/20 dark:text-purple-200",
}

const INITIAL_SESSIONS: CeremonySession[] = [
  {
    id: "session-01",
    label: "Session 01",
    ceremonyName: "UMT Convocation 2027 – Session 01",
    dateIso: "2027-11-15",
    startTime: "9:00 AM",
    endTime: "11:30 AM",
    status: "Scheduled",
    facultyIds: ["fssm", "fpsm"],
  },
  {
    id: "session-02",
    label: "Session 02",
    ceremonyName: "UMT Convocation 2027 – Session 02",
    dateIso: "2027-11-15",
    startTime: "2:00 PM",
    endTime: "4:30 PM",
    status: "Scheduled",
    facultyIds: ["fskm", "ftkk"],
  },
  {
    id: "session-03",
    label: "Session 03",
    ceremonyName: "UMT Convocation 2027 – Session 03",
    dateIso: "2027-11-16",
    startTime: "9:00 AM",
    endTime: "11:30 AM",
    status: "Draft",
    facultyIds: ["fpeps"],
  },
  {
    id: "session-04",
    label: "Session 04",
    ceremonyName: "UMT Convocation 2027 – Session 04",
    dateIso: "2027-11-16",
    startTime: "2:00 PM",
    endTime: "5:30 PM",
    status: "Draft",
    facultyIds: ["fpm"],
  },
]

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

export default function Ceremony() {
  const [sessions, setSessions] = useState<CeremonySession[]>(INITIAL_SESSIONS)
  const [selectedSessionId, setSelectedSessionId] = useState<string>(
    INITIAL_SESSIONS[0].id
  )
  const [draft, setDraft] = useState<CeremonySession>(INITIAL_SESSIONS[0])
  const [justSaved, setJustSaved] = useState<boolean>(false)
  const [isFacultyDialogOpen, setIsFacultyDialogOpen] = useState<boolean>(false)
  const [pendingFacultyIds, setPendingFacultyIds] = useState<string[]>([])

  const dateInputRef = useRef<HTMLInputElement | null>(null)
  const saveTimerRef = useRef<number | null>(null)

  useEffect(() => {
    return () => {
      if (saveTimerRef.current !== null) {
        window.clearTimeout(saveTimerRef.current)
      }
    }
  }, [])

  const selectSession = (session: CeremonySession) => {
    setSelectedSessionId(session.id)
    setDraft(session)
    setJustSaved(false)
  }

  const handleCreateSession = () => {
    const nextNumber = sessions.length + 1
    const padded = String(nextNumber).padStart(2, "0")
    const lastDateIso =
      sessions[sessions.length - 1]?.dateIso || "2027-11-16"

    const created: CeremonySession = {
      id: `session-${padded}-${Date.now()}`,
      label: `Session ${padded}`,
      ceremonyName: `UMT Convocation 2027 – Session ${padded}`,
      dateIso: lastDateIso,
      startTime: "9:00 AM",
      endTime: "11:30 AM",
      status: "Draft",
      facultyIds: [],
    }

    setSessions((prev) => [...prev, created])
    setSelectedSessionId(created.id)
    setDraft(created)
    setJustSaved(false)
  }

  const handleSaveChanges = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()

    const normalized: CeremonySession = {
      ...draft,
      ceremonyName:
        draft.ceremonyName.trim() || `UMT Convocation 2027 – ${draft.label}`,
      startTime: draft.startTime.trim() || "9:00 AM",
      endTime: draft.endTime.trim() || "11:30 AM",
    }

    setSessions((prev) =>
      prev.map((session) =>
        session.id === normalized.id ? normalized : session
      )
    )
    setDraft(normalized)
    setJustSaved(true)

    if (saveTimerRef.current !== null) {
      window.clearTimeout(saveTimerRef.current)
    }
    saveTimerRef.current = window.setTimeout(() => {
      setJustSaved(false)
    }, 2000)
  }

  const openAssignFacultiesDialog = () => {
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
    const nextDraft = { ...draft, facultyIds: pendingFacultyIds }
    setDraft(nextDraft)
    setSessions((prev) =>
      prev.map((session) =>
        session.id === nextDraft.id ? nextDraft : session
      )
    )
    setIsFacultyDialogOpen(false)
  }

  const assignedFaculties = useMemo(() => {
    return draft.facultyIds
      .map((id) => FACULTY_BY_ID.get(id))
      .filter((item): item is FacultyOption => item !== undefined)
  }, [draft.facultyIds])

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

  return (
    <SidebarProvider>
      <AppSidebar />
      <SidebarInset>
        <SiteHeader
          breadcrumbs={[
            { label: "Admin" },
            { label: "Ceremony " },
          ]}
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
              onClick={handleCreateSession}
              className="h-10 w-fit px-4 gap-2 rounded-lg bg-[#5B4CE6] text-white hover:bg-[#4C3DD4] font-medium cursor-pointer"
            >
              <HugeiconsIcon icon={Add01Icon} size={16} strokeWidth={2.2} />
              New session
            </Button>
          </div>

          {/* Active session editor + assigned faculties card */}
          <form
            onSubmit={handleSaveChanges}
            className="shrink-0 w-full rounded-xl border bg-card shadow-xs overflow-hidden"
          >
            <div className="grid grid-cols-1 lg:grid-cols-12">
              {/* Left: Session details */}
              <div className="lg:col-span-8 p-5 sm:p-6 flex flex-col gap-4">
                <h2 className="text-[15px] font-semibold text-foreground">
                  {draft.label} details
                </h2>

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
                      setDraft((prev) => ({
                        ...prev,
                        ceremonyName: event.target.value,
                      }))
                    }
                    placeholder="e.g. UMT Convocation 2027 – Session 01"
                    className="h-10 bg-background text-sm"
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
                            setDraft((prev) => ({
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
                          setDraft((prev) => ({ ...prev, status: value }))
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
                        id="session-start-time"
                        type="text"
                        value={draft.startTime}
                        onChange={(event) =>
                          setDraft((prev) => ({
                            ...prev,
                            startTime: event.target.value,
                          }))
                        }
                        placeholder="9:00 AM"
                        className="h-10 bg-background pr-10 text-sm tabular-nums"
                      />
                      <span
                        aria-hidden="true"
                        className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground"
                      >
                        <HugeiconsIcon
                          icon={Clock01Icon}
                          size={16}
                          strokeWidth={1.8}
                        />
                      </span>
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
                        id="session-end-time"
                        type="text"
                        value={draft.endTime}
                        onChange={(event) =>
                          setDraft((prev) => ({
                            ...prev,
                            endTime: event.target.value,
                          }))
                        }
                        placeholder="11:30 AM"
                        className="h-10 bg-background pr-10 text-sm tabular-nums"
                      />
                      <span
                        aria-hidden="true"
                        className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground"
                      >
                        <HugeiconsIcon
                          icon={Clock01Icon}
                          size={16}
                          strokeWidth={1.8}
                        />
                      </span>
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
                    {assignedFaculties.length === 1 ? "faculty" : "faculties"} ·{" "}
                    {totalGraduates}{" "}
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
                Times shown in MYT (UTC+8)
              </p>
              <Button
                type="submit"
                className="h-9 px-4 rounded-lg bg-[#5B4CE6] text-white hover:bg-[#4C3DD4] text-xs sm:text-sm font-medium cursor-pointer"
              >
                {justSaved ? "Saved" : "Save changes"}
              </Button>
            </div>
          </form>

          {/* Session schedule card */}
          <section className="shrink-0 w-full rounded-xl border bg-card p-5 sm:p-6 shadow-xs flex flex-col gap-5">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h2 className="text-[15px] font-semibold text-foreground">
                  Session schedule
                </h2>
                <p className="text-xs text-muted-foreground mt-0.5">
                  UMT Convocation 2027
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

            <div className="grid grid-cols-1 xl:grid-cols-2 gap-5">
              {groupedSessions.map(([dateIso, daySessions]) => (
                <div key={dateIso} className="flex flex-col gap-2.5">
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                    {formatDayGroupHeading(dateIso)}
                  </p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {daySessions.map((session) => {
                      const isSelected = session.id === selectedSessionId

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
                                "text-sm font-semibold",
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

                          <div className="inline-flex items-center gap-1.5 text-xs text-muted-foreground tabular-nums">
                            <HugeiconsIcon
                              icon={Clock01Icon}
                              size={13}
                              strokeWidth={1.8}
                              className="shrink-0"
                            />
                            <span>
                              {session.startTime} – {session.endTime}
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
              <DialogTitle>Assign faculties to {draft.label}</DialogTitle>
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
