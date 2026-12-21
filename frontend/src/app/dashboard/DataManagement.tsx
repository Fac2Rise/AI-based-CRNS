import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import axios from "axios"
import { HugeiconsIcon } from "@hugeicons/react"
import {
  Add01Icon,
  AlertCircleIcon,
  Camera01Icon,
  Cancel01Icon,
  CheckmarkCircle02Icon,
  Delete02Icon,
  Edit02Icon,
  MoreHorizontalIcon,
} from "@hugeicons/core-free-icons"

import { AppSidebar } from "@/components/app-sidebar"
import { SiteHeader } from "@/components/site-header"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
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
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet"
import { SidebarInset, SidebarProvider } from "@/components/ui/sidebar"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { api } from "@/lib/api"
import { cn } from "@/lib/utils"

type IntakeReadiness = "Ready" | "In Progress" | "Needs Review" | "Not Started"

interface StudentIntakeRecord {
  id: string
  matricNumber: string
  studentName: string
  programme: string
  faculty: string
  intakeReadiness: IntakeReadiness
  lastUpload: string | number[] | null
  hasReferencePhotos: boolean
  hasPronunciation: boolean
}

interface RawStudentIntakeRecord {
  id: number | string
  matricNumber?: string | null
  studentName?: string | null
  programme?: string | null
  faculty?: string | null
  intakeReadiness?: string | null
  lastUpload?: string | number[] | null
  hasReferencePhotos?: boolean
  hasPronunciation?: boolean
}

const FACULTIES = [
  "Faculty of Computer Science and Mathematics (FSKM)",
  "Faculty of Science and Marine Environment (FSSM)",
  "Faculty of Fisheries Sciences and Aquaculture (FSPA)",
  "Faculty of Business, Economics and Social Development (FPEPS)",
  "Faculty of Ocean Engineering Technology (FTKK)",
  "Faculty of Maritime Studies (FPM)",
  "Faculty of Food Sciences and Agrotechnology (FSMA)",
] as const

const READINESS_STATUSES: readonly IntakeReadiness[] = [
  "Ready",
  "Needs Review",
  "In Progress",
  "Not Started",
]

const READINESS_FILTER_ITEMS = [
  { label: "All Statuses", value: "all" },
  ...READINESS_STATUSES.map((status) => ({ label: status, value: status })),
]

const READINESS_BADGE_STYLES: Record<
  IntakeReadiness,
  { badge: string; dot: string }
> = {
  Ready: {
    badge:
      "border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300",
    dot: "bg-emerald-500",
  },
  "Needs Review": {
    badge:
      "border-amber-200 bg-amber-50 text-amber-700 dark:border-amber-800 dark:bg-amber-950/60 dark:text-amber-300",
    dot: "bg-amber-500",
  },
  "In Progress": {
    badge:
      "border-[#663DA6]/30 bg-[#663DA6]/10 text-[#663DA6] dark:border-purple-800 dark:bg-[#663DA6]/25 dark:text-purple-200",
    dot: "bg-[#663DA6]",
  },
  "Not Started": {
    badge: "border-border bg-muted/70 text-muted-foreground",
    dot: "bg-muted-foreground/60",
  },
}

function normalizeReadiness(raw: string | null | undefined): IntakeReadiness {
  if (
    raw === "Ready" ||
    raw === "In Progress" ||
    raw === "Needs Review" ||
    raw === "Not Started"
  ) {
    return raw
  }
  return "Not Started"
}

function normalizeStudentRecord(raw: RawStudentIntakeRecord): StudentIntakeRecord {
  return {
    id: String(raw.id),
    matricNumber: raw.matricNumber?.trim() || "—",
    studentName: raw.studentName?.trim() || "Unnamed Student",
    programme: raw.programme?.trim() || "—",
    faculty: raw.faculty?.trim() || "—",
    intakeReadiness: normalizeReadiness(raw.intakeReadiness),
    lastUpload: raw.lastUpload ?? null,
    hasReferencePhotos: Boolean(raw.hasReferencePhotos),
    hasPronunciation: Boolean(raw.hasPronunciation),
  }
}

async function fetchStudentRecords(): Promise<StudentIntakeRecord[]> {
  const response = await api.get<RawStudentIntakeRecord[]>("/api/students")
  return Array.isArray(response.data)
    ? response.data.map(normalizeStudentRecord)
    : []
}

function getApiErrorMessage(error: unknown, fallback: string): string {
  if (axios.isAxiosError(error)) {
    const data = error.response?.data as { message?: string } | undefined
    if (data?.message) {
      return data.message
    }
  }
  return fallback
}

function formatLastUpload(timestamp: string | number[] | null): string {
  if (!timestamp) return "—"

  let date: Date | null = null
  if (Array.isArray(timestamp) && timestamp.length >= 3) {
    const [year, month, day, hour = 0, minute = 0, second = 0] = timestamp
    date = new Date(year, month - 1, day, hour, minute, second)
  } else if (typeof timestamp === "string") {
    const parsed = new Date(timestamp)
    if (!Number.isNaN(parsed.getTime())) {
      date = parsed
    } else {
      return timestamp
    }
  }

  if (!date || Number.isNaN(date.getTime())) {
    return String(timestamp)
  }

  const datePart = new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  }).format(date)

  const timePart = new Intl.DateTimeFormat("en-US", {
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
  }).format(date)

  return `${datePart} • ${timePart}`
}

interface EditStudentFormState {
  studentName: string
  matricNumber: string
  programme: string
  faculty: string
  intakeReadiness: IntakeReadiness
}

const READINESS_SELECT_ITEMS = READINESS_STATUSES.map((status) => ({
  label: status,
  value: status,
}))

const MAX_PHOTO_SIZE_BYTES = 10 * 1024 * 1024

function isValidJpgOrPng(file: File): boolean {
  const lowerName = file.name.toLowerCase()
  const hasValidExt =
    lowerName.endsWith(".jpg") ||
    lowerName.endsWith(".jpeg") ||
    lowerName.endsWith(".png")
  const hasValidMime =
    file.type === "image/jpeg" || file.type === "image/png"
  return hasValidMime || (file.type === "" && hasValidExt)
}

function formatPhotoSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`
}

function toEditableField(value: string): string {
  return value === "—" ? "" : value
}

export default function DataManagement() {
  const [records, setRecords] = useState<StudentIntakeRecord[]>([])
  const [isLoading, setIsLoading] = useState<boolean>(true)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [mutatingId, setMutatingId] = useState<string | null>(null)
  const [selectedFaculty, setSelectedFaculty] = useState<string>("all")
  const [selectedReadiness, setSelectedReadiness] = useState<string>("all")
  const [activeRecord, setActiveRecord] = useState<StudentIntakeRecord | null>(
    null
  )
  const [isAddOpen, setIsAddOpen] = useState<boolean>(false)
  const [editForm, setEditForm] = useState<EditStudentFormState>({
    studentName: "",
    matricNumber: "",
    programme: "",
    faculty: "",
    intakeReadiness: "Not Started",
  })
  const [saveError, setSaveError] = useState<string | null>(null)
  const [addPhoto, setAddPhoto] = useState<File | null>(null)
  const [addPhotoPreview, setAddPhotoPreview] = useState<string | null>(null)
  const [addPhotoError, setAddPhotoError] = useState<string | null>(null)
  const [isDraggingPhoto, setIsDraggingPhoto] = useState<boolean>(false)
  const addPhotoPreviewRef = useRef<string | null>(null)
  const addPhotoInputRef = useRef<HTMLInputElement | null>(null)

  const clearAddPhoto = useCallback(() => {
    if (addPhotoPreviewRef.current) {
      URL.revokeObjectURL(addPhotoPreviewRef.current)
      addPhotoPreviewRef.current = null
    }
    setAddPhoto(null)
    setAddPhotoPreview(null)
    setAddPhotoError(null)
    setIsDraggingPhoto(false)
    if (addPhotoInputRef.current) {
      addPhotoInputRef.current.value = ""
    }
  }, [])

  const handleAddPhotoSelect = useCallback((selectedFile: File | null) => {
    if (!selectedFile) return

    if (!isValidJpgOrPng(selectedFile)) {
      setAddPhotoError("Please select a JPG or PNG image.")
      return
    }

    if (selectedFile.size > MAX_PHOTO_SIZE_BYTES) {
      setAddPhotoError("Image size must be 10MB or less.")
      return
    }

    if (addPhotoPreviewRef.current) {
      URL.revokeObjectURL(addPhotoPreviewRef.current)
    }
    const nextPreview = URL.createObjectURL(selectedFile)
    addPhotoPreviewRef.current = nextPreview
    setAddPhoto(selectedFile)
    setAddPhotoPreview(nextPreview)
    setAddPhotoError(null)
    setEditForm((prev) =>
      prev.intakeReadiness === "Not Started"
        ? { ...prev, intakeReadiness: "In Progress" }
        : prev
    )
  }, [])

  useEffect(() => {
    return () => {
      if (addPhotoPreviewRef.current) {
        URL.revokeObjectURL(addPhotoPreviewRef.current)
        addPhotoPreviewRef.current = null
      }
    }
  }, [])

  const loadRecords = useCallback(async () => {
    setIsLoading(true)
    setLoadError(null)
    try {
      const fetched = await fetchStudentRecords()
      setRecords(fetched)
    } catch (error) {
      console.error("Failed to load student records:", error)
      setLoadError(
        getApiErrorMessage(error, "Failed to load student records.")
      )
    } finally {
      setIsLoading(false)
    }
  }, [])

  useEffect(() => {
    let cancelled = false

    fetchStudentRecords()
      .then((fetched) => {
        if (!cancelled) {
          setRecords(fetched)
          setLoadError(null)
        }
      })
      .catch((error) => {
        console.error("Failed to load student records:", error)
        if (!cancelled) {
          setLoadError(
            getApiErrorMessage(error, "Failed to load student records.")
          )
        }
      })
      .finally(() => {
        if (!cancelled) {
          setIsLoading(false)
        }
      })

    return () => {
      cancelled = true
    }
  }, [])

  const facultyFilterItems = useMemo(() => {
    const known = new Set<string>(FACULTIES)
    const extra: string[] = []
    for (const record of records) {
      if (record.faculty && record.faculty !== "—" && !known.has(record.faculty)) {
        known.add(record.faculty)
        extra.push(record.faculty)
      }
    }
    return [
      { label: "All Faculties", value: "all" },
      ...[...FACULTIES, ...extra].map((faculty) => ({
        label: faculty,
        value: faculty,
      })),
    ]
  }, [records])

  const editFacultyItems = useMemo(() => {
    const known = new Set<string>(FACULTIES)
    const extra: string[] = []
    for (const record of records) {
      if (record.faculty && record.faculty !== "—" && !known.has(record.faculty)) {
        known.add(record.faculty)
        extra.push(record.faculty)
      }
    }
    if (editForm.faculty && !known.has(editForm.faculty)) {
      extra.push(editForm.faculty)
    }
    return [...FACULTIES, ...extra].map((faculty) => ({
      label: faculty,
      value: faculty,
    }))
  }, [records, editForm.faculty])

  const openAddDrawer = () => {
    setActiveRecord(null)
    setIsAddOpen(true)
    setEditForm({
      studentName: "",
      matricNumber: "",
      programme: "",
      faculty: "",
      intakeReadiness: "Not Started",
    })
    clearAddPhoto()
    setSaveError(null)
  }

  const openEditDrawer = (record: StudentIntakeRecord) => {
    setIsAddOpen(false)
    setActiveRecord(record)
    setEditForm({
      studentName:
        record.studentName === "Unnamed Student" ? "" : record.studentName,
      matricNumber: toEditableField(record.matricNumber),
      programme: toEditableField(record.programme),
      faculty: toEditableField(record.faculty),
      intakeReadiness: record.intakeReadiness,
    })
    clearAddPhoto()
    setSaveError(null)
  }

  const closeEditDrawer = () => {
    setIsAddOpen(false)
    setActiveRecord(null)
    clearAddPhoto()
    setSaveError(null)
  }

  const isDrawerOpen = isAddOpen || activeRecord !== null
  const isSubmittingDrawer = isAddOpen
    ? mutatingId === "__create__"
    : activeRecord !== null && mutatingId === activeRecord.id

  const hasUnsavedChanges = useMemo(() => {
    if (!activeRecord) return false
    const initialName =
      activeRecord.studentName === "Unnamed Student"
        ? ""
        : activeRecord.studentName
    return (
      editForm.studentName.trim() !== initialName.trim() ||
      editForm.matricNumber.trim() !==
        toEditableField(activeRecord.matricNumber).trim() ||
      editForm.programme.trim() !==
        toEditableField(activeRecord.programme).trim() ||
      editForm.faculty.trim() !==
        toEditableField(activeRecord.faculty).trim() ||
      editForm.intakeReadiness !== activeRecord.intakeReadiness
    )
  }, [activeRecord, editForm])

  const handleSaveRecord = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if ((!isAddOpen && !activeRecord) || isSubmittingDrawer) return

    const trimmedName = editForm.studentName.trim()
    const trimmedMatric = editForm.matricNumber.trim()
    const trimmedProgramme = editForm.programme.trim()
    const trimmedFaculty = editForm.faculty.trim()

    if (!trimmedName || !trimmedMatric) {
      setSaveError("Student name and matric number are required.")
      return
    }

    const payload = {
      studentName: trimmedName,
      matricNumber: trimmedMatric,
      programme: trimmedProgramme,
      faculty: trimmedFaculty,
      intakeReadiness: editForm.intakeReadiness,
    }

    if (isAddOpen) {
      setMutatingId("__create__")
      setSaveError(null)
      try {
        let response
        if (addPhoto) {
          const formData = new FormData()
          formData.append("studentName", trimmedName)
          formData.append("matricNumber", trimmedMatric)
          formData.append("programme", trimmedProgramme)
          formData.append("faculty", trimmedFaculty)
          formData.append("intakeReadiness", editForm.intakeReadiness)
          formData.append("file", addPhoto)
          response = await api.post<RawStudentIntakeRecord>(
            "/api/students",
            formData
          )
        } else {
          response = await api.post<RawStudentIntakeRecord>(
            "/api/students",
            payload
          )
        }
        const created = normalizeStudentRecord(response.data)
        setRecords((prev) => [created, ...prev])
        closeEditDrawer()
      } catch (error) {
        console.error("Failed to create student record:", error)
        setSaveError(
          getApiErrorMessage(
            error,
            "Failed to add student record. Please try again."
          )
        )
      } finally {
        setMutatingId(null)
      }
      return
    }

    if (!activeRecord) return

    const id = activeRecord.id

    const profileChanged =
      trimmedName !==
        (activeRecord.studentName === "Unnamed Student"
          ? ""
          : activeRecord.studentName
        ).trim() ||
      trimmedMatric !== toEditableField(activeRecord.matricNumber).trim() ||
      trimmedProgramme !== toEditableField(activeRecord.programme).trim() ||
      trimmedFaculty !== toEditableField(activeRecord.faculty).trim()

    setMutatingId(id)
    setSaveError(null)

    try {
      let updated: StudentIntakeRecord
      try {
        const response = await api.put<RawStudentIntakeRecord>(
          `/api/students/${id}`,
          payload
        )
        updated = response.data
          ? normalizeStudentRecord(response.data)
          : normalizeStudentRecord({ ...activeRecord, ...payload })
      } catch (putError) {
        const status = axios.isAxiosError(putError)
          ? putError.response?.status
          : undefined
        if ((status === 404 || status === 405) && !profileChanged) {
          const response = await api.patch<RawStudentIntakeRecord>(
            `/api/students/${id}/readiness`,
            { intakeReadiness: payload.intakeReadiness }
          )
          updated = normalizeStudentRecord(response.data)
        } else {
          throw putError
        }
      }

      setRecords((prev) =>
        prev.map((record) => (record.id === id ? updated : record))
      )
      closeEditDrawer()
    } catch (error) {
      console.error("Failed to update student record:", error)
      setSaveError(
        getApiErrorMessage(
          error,
          "Failed to save student changes. Please try again."
        )
      )
    } finally {
      setMutatingId(null)
    }
  }

  const hasActiveFilters =
    selectedFaculty !== "all" || selectedReadiness !== "all"

  const filteredRecords = useMemo(() => {
    return records.filter((record) => {
      const matchesFaculty =
        selectedFaculty === "all" || record.faculty === selectedFaculty
      const matchesReadiness =
        selectedReadiness === "all" ||
        record.intakeReadiness === selectedReadiness
      return matchesFaculty && matchesReadiness
    })
  }, [records, selectedFaculty, selectedReadiness])

  const handleResetFilters = () => {
    setSelectedFaculty("all")
    setSelectedReadiness("all")
  }

  const handleUpdateReadiness = async (
    id: string,
    nextStatus: IntakeReadiness
  ) => {
    if (mutatingId === id) return
    setMutatingId(id)
    try {
      const response = await api.patch<RawStudentIntakeRecord>(
        `/api/students/${id}/readiness`,
        { intakeReadiness: nextStatus }
      )
      const updated = normalizeStudentRecord(response.data)
      setRecords((prev) =>
        prev.map((record) => (record.id === id ? updated : record))
      )
      setActiveRecord((prev) => (prev && prev.id === id ? updated : prev))
    } catch (error) {
      console.error("Failed to update intake readiness:", error)
      alert(
        getApiErrorMessage(
          error,
          "Failed to update intake readiness. Please try again."
        )
      )
    } finally {
      setMutatingId(null)
    }
  }

  const handleRemoveRecord = async (id: string) => {
    if (mutatingId === id) return
    setMutatingId(id)
    try {
      await api.delete(`/api/students/${id}`)
      setRecords((prev) => prev.filter((record) => record.id !== id))
      setActiveRecord((prev) => (prev && prev.id === id ? null : prev))
    } catch (error) {
      console.error("Failed to remove student record:", error)
      alert(
        getApiErrorMessage(
          error,
          "Failed to remove student record. Please try again."
        )
      )
    } finally {
      setMutatingId(null)
    }
  }

  return (
    <SidebarProvider>
      <AppSidebar />
      <SidebarInset>
        <SiteHeader
          breadcrumbs={[
            { label: "Admin" },
            { label: "Data Management" },
          ]}
        />
        <main className="flex flex-1 flex-col min-h-[calc(100svh-3.5rem)] px-4 sm:px-6 py-4 sm:py-6 gap-6 overflow-y-auto">
          {/* Top header container */}
          <div className="shrink-0 w-full flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h1 className="text-2xl font-bold py-1">Data Management</h1>
              <p className="text-sm text-muted-foreground">
                Manage master records by faculty and intake readiness.
              </p>
            </div>
          </div>

          {/* Data Management master table container */}
          <div className="shrink-0 w-full flex flex-col lg:flex-row gap-6">
            <div className="flex-1 w-full min-w-0 rounded-xl border bg-card shadow-xs flex flex-col overflow-hidden">
              {/* Top container header + record count + filter dropdowns */}
              <div className="px-5 sm:px-6 pt-5 sm:pt-6 pb-4 flex flex-col gap-5">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <h2 className="text-lg font-semibold">Master Table</h2>
                    <p className="text-sm text-muted-foreground">
                      View and manage faculty intake records.
                    </p>
                  </div>

                  {/* Top right record count */}
                  <div
                    aria-live="polite"
                    className="shrink-0 rounded-full border bg-muted/40 px-3 py-1 text-xs font-medium text-muted-foreground tabular-nums"
                  >
                    {hasActiveFilters ? (
                      <>
                        <span className="font-semibold text-foreground">
                          {filteredRecords.length}
                        </span>{" "}
                        of {records.length}{" "}
                        {records.length === 1 ? "record" : "records"}
                      </>
                    ) : (
                      <>
                        <span className="font-semibold text-foreground">
                          {records.length}
                        </span>{" "}
                        {records.length === 1 ? "record" : "records"}
                      </>
                    )}
                  </div>
                </div>

                {/* Filter dropdowns + Add Student action */}
                <div className="flex flex-col sm:flex-row sm:flex-wrap sm:items-end gap-3">
                  <div className="flex flex-col gap-1.5 w-full sm:w-80">
                    <Label
                      htmlFor="faculty-filter"
                      className="text-xs font-medium text-muted-foreground"
                    >
                      Faculty
                    </Label>
                    <Select
                      value={selectedFaculty}
                      onValueChange={(value) =>
                        setSelectedFaculty(value ?? "all")
                      }
                      items={facultyFilterItems}
                    >
                      <SelectTrigger
                        id="faculty-filter"
                        className="data-[size=default]:h-9 w-full bg-background px-3 text-sm **:data-[slot=select-value]:block **:data-[slot=select-value]:truncate"
                      >
                        <SelectValue placeholder="All Faculties" />
                      </SelectTrigger>
                      <SelectContent
                        align="start"
                        alignItemWithTrigger={false}
                        className="w-auto min-w-(--anchor-width)"
                      >
                        <SelectGroup>
                          {facultyFilterItems.map((item) => (
                            <SelectItem
                              key={item.value}
                              value={item.value}
                              className="py-1.5 text-sm"
                            >
                              {item.label}
                            </SelectItem>
                          ))}
                        </SelectGroup>
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="flex flex-col gap-1.5 w-full sm:w-52">
                    <Label
                      htmlFor="readiness-filter"
                      className="text-xs font-medium text-muted-foreground"
                    >
                      Intake Readiness
                    </Label>
                    <Select
                      value={selectedReadiness}
                      onValueChange={(value) =>
                        setSelectedReadiness(value ?? "all")
                      }
                      items={READINESS_FILTER_ITEMS}
                    >
                      <SelectTrigger
                        id="readiness-filter"
                        className="data-[size=default]:h-9 w-full bg-background px-3 text-sm **:data-[slot=select-value]:block **:data-[slot=select-value]:truncate"
                      >
                        <SelectValue placeholder="All Statuses" />
                      </SelectTrigger>
                      <SelectContent
                        align="start"
                        alignItemWithTrigger={false}
                        className="w-auto min-w-(--anchor-width)"
                      >
                        <SelectGroup>
                          {READINESS_FILTER_ITEMS.map((item) => (
                            <SelectItem
                              key={item.value}
                              value={item.value}
                              className="py-1.5 text-sm"
                            >
                              {item.label}
                            </SelectItem>
                          ))}
                        </SelectGroup>
                      </SelectContent>
                    </Select>
                  </div>

                  {hasActiveFilters && (
                    <Button
                      type="button"
                      variant="ghost"
                      size="lg"
                      onClick={handleResetFilters}
                      className="h-9 self-start sm:self-end text-muted-foreground hover:text-foreground cursor-pointer"
                    >
                      <HugeiconsIcon icon={Cancel01Icon} strokeWidth={2} />
                      Reset filters
                    </Button>
                  )}

                  <Button
                    type="button"
                    size="lg"
                    onClick={openAddDrawer}
                    className="h-9 w-full sm:w-auto sm:ml-auto gap-1.5 px-3.5 bg-[#663DA6] text-white hover:bg-[#55318c] cursor-pointer"
                  >
                    <HugeiconsIcon icon={Add01Icon} strokeWidth={2} />
                    Add Student
                  </Button>
                </div>
              </div>

              {/* Full-width table with gray header spanning the container */}
              <Table>
                <TableHeader className="border-y border-border bg-[#F1F5F9] dark:bg-muted/60">
                  <TableRow className="border-b-0 bg-[#F1F5F9] hover:bg-[#F1F5F9] dark:bg-muted/60 dark:hover:bg-muted/60">
                    <TableHead className="h-11 pl-5 sm:pl-6 pr-4 text-xs font-medium text-[#475569] dark:text-muted-foreground">
                      Student Name
                    </TableHead>
                    <TableHead className="h-11 px-4 text-xs font-medium text-[#475569] dark:text-muted-foreground">
                      Faculty
                    </TableHead>
                    <TableHead className="h-11 px-4 text-xs font-medium text-[#475569] dark:text-muted-foreground">
                      Intake Readiness
                    </TableHead>
                    <TableHead className="h-11 px-4 text-xs font-medium text-[#475569] dark:text-muted-foreground">
                      Last Upload
                    </TableHead>
                    <TableHead className="h-11 pl-4 pr-5 sm:pr-6 text-right text-xs font-medium text-[#475569] dark:text-muted-foreground">
                      Actions
                    </TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {isLoading ? (
                    <TableRow className="hover:bg-transparent">
                      <TableCell
                        colSpan={5}
                        className="px-5 sm:px-6 py-12 text-center text-sm text-muted-foreground"
                      >
                        Loading student records...
                      </TableCell>
                    </TableRow>
                  ) : loadError ? (
                    <TableRow className="hover:bg-transparent">
                      <TableCell
                        colSpan={5}
                        className="px-5 sm:px-6 py-12 text-center"
                      >
                        <div className="flex flex-col items-center gap-2">
                          <p className="text-sm font-medium text-destructive">
                            {loadError}
                          </p>
                          <Button
                            type="button"
                            variant="outline"
                            size="lg"
                            onClick={() => void loadRecords()}
                            className="mt-2 cursor-pointer"
                          >
                            Retry
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  ) : filteredRecords.length === 0 ? (
                    <TableRow className="hover:bg-transparent">
                      <TableCell
                        colSpan={5}
                        className="px-5 sm:px-6 py-12 text-center"
                      >
                        <div className="flex flex-col items-center gap-2">
                          <p className="text-sm font-medium text-foreground">
                            {records.length === 0
                              ? "No student records yet"
                              : "No matching student records"}
                          </p>
                          <p className="text-sm text-muted-foreground">
                            {records.length === 0
                              ? "Import a ZIP archive from File Uploads to populate student records."
                              : "Try selecting a different faculty or intake readiness status."}
                          </p>
                          {hasActiveFilters && (
                            <Button
                              type="button"
                              variant="outline"
                              size="lg"
                              onClick={handleResetFilters}
                              className="mt-2 cursor-pointer"
                            >
                              Reset filters
                            </Button>
                          )}
                        </div>
                      </TableCell>
                    </TableRow>
                  ) : (
                    filteredRecords.map((record) => {
                      const statusStyle =
                        READINESS_BADGE_STYLES[record.intakeReadiness]
                      const isMutating = mutatingId === record.id

                      return (
                        <TableRow key={record.id}>
                          <TableCell className="pl-5 sm:pl-6 pr-4 py-3.5">
                            <div className="flex flex-col">
                              <span className="text-sm font-medium text-foreground">
                                {record.studentName}
                              </span>
                              <span className="text-xs text-muted-foreground tabular-nums">
                                {record.matricNumber}
                              </span>
                            </div>
                          </TableCell>
                          <TableCell className="px-4 py-3.5 text-sm text-foreground/90">
                            {record.faculty}
                          </TableCell>
                          <TableCell className="px-4 py-3.5">
                            <Badge
                              variant="outline"
                              className={cn(
                                "gap-1.5 px-2.5 py-0.5 text-xs font-medium",
                                statusStyle.badge
                              )}
                            >
                              <span
                                aria-hidden="true"
                                className={cn(
                                  "size-1.5 rounded-full",
                                  statusStyle.dot
                                )}
                              />
                              {record.intakeReadiness}
                            </Badge>
                          </TableCell>
                          <TableCell className="px-4 py-3.5 text-sm text-muted-foreground tabular-nums">
                            {formatLastUpload(record.lastUpload)}
                          </TableCell>
                          <TableCell className="pl-4 pr-5 sm:pr-6 py-3.5 text-right">
                            <div className="inline-flex items-center justify-end gap-1.5">
                              <Button
                                type="button"
                                variant="ghost"
                                size="sm"
                                disabled={isMutating}
                                onClick={() => openEditDrawer(record)}
                                className="h-8 gap-1.5 px-2.5 text-xs font-medium text-[#6255D9] hover:text-[#55318c] hover:bg-[#663DA6]/10 cursor-pointer"
                              >
                                <HugeiconsIcon
                                  icon={Edit02Icon}
                                  size={14}
                                  strokeWidth={2}
                                />
                                Edit
                              </Button>

                              <DropdownMenu>
                                <DropdownMenuTrigger
                                  render={
                                    <Button
                                      type="button"
                                      variant="ghost"
                                      size="icon-sm"
                                      disabled={isMutating}
                                      aria-label={`Actions for ${record.studentName}`}
                                      className="h-8 w-8 text-muted-foreground hover:text-foreground cursor-pointer"
                                    />
                                  }
                                >
                                  <HugeiconsIcon
                                    icon={MoreHorizontalIcon}
                                    strokeWidth={2}
                                  />
                                </DropdownMenuTrigger>
                                <DropdownMenuContent
                                  align="end"
                                  className="w-44"
                                >
                                  <DropdownMenuItem
                                    onClick={() => openEditDrawer(record)}
                                  >
                                    <HugeiconsIcon
                                      icon={Edit02Icon}
                                      strokeWidth={2}
                                    />
                                    Edit record
                                  </DropdownMenuItem>
                                  {record.intakeReadiness !== "Ready" && (
                                    <DropdownMenuItem
                                      disabled={isMutating}
                                      onClick={() =>
                                        void handleUpdateReadiness(
                                          record.id,
                                          "Ready"
                                        )
                                      }
                                    >
                                      <HugeiconsIcon
                                        icon={CheckmarkCircle02Icon}
                                        strokeWidth={2}
                                      />
                                      Mark as Ready
                                    </DropdownMenuItem>
                                  )}
                                  {record.intakeReadiness !==
                                    "Needs Review" && (
                                    <DropdownMenuItem
                                      disabled={isMutating}
                                      onClick={() =>
                                        void handleUpdateReadiness(
                                          record.id,
                                          "Needs Review"
                                        )
                                      }
                                    >
                                      <HugeiconsIcon
                                        icon={AlertCircleIcon}
                                        strokeWidth={2}
                                      />
                                      Flag for Review
                                    </DropdownMenuItem>
                                  )}
                                  <DropdownMenuSeparator />
                                  <DropdownMenuItem
                                    variant="destructive"
                                    disabled={isMutating}
                                    onClick={() =>
                                      void handleRemoveRecord(record.id)
                                    }
                                  >
                                    <HugeiconsIcon
                                      icon={Delete02Icon}
                                      strokeWidth={2}
                                    />
                                    Remove record
                                  </DropdownMenuItem>
                                </DropdownMenuContent>
                              </DropdownMenu>
                            </div>
                          </TableCell>
                        </TableRow>
                      )
                    })
                  )}
                </TableBody>
              </Table>
            </div>
          </div>
        </main>

        {/* Slide-out add / edit student drawer */}
        <Sheet
          open={isDrawerOpen}
          onOpenChange={(open) => {
            if (!open) closeEditDrawer()
          }}
        >
          <SheetContent
            side="right"
            className="w-full sm:max-w-md p-0 flex flex-col gap-0"
          >
            {isDrawerOpen && (
              <>
                <SheetHeader className="border-b px-6 py-5 pr-12">
                  <SheetTitle className="text-base font-semibold">
                    {isAddOpen ? "Add Student" : "Edit Student Record"}
                  </SheetTitle>
                  <SheetDescription className="tabular-nums">
                    {isAddOpen
                      ? "Create a new student intake record."
                      : `${activeRecord?.studentName} • ${activeRecord?.matricNumber}`}
                  </SheetDescription>
                </SheetHeader>

                <form
                  id="edit-student-form"
                  onSubmit={(event) => void handleSaveRecord(event)}
                  className="flex-1 overflow-y-auto px-6 py-5 space-y-4"
                >
                  {saveError && (
                    <div
                      role="alert"
                      className="rounded-md border border-destructive/30 bg-destructive/10 px-3 py-2 text-xs text-destructive"
                    >
                      {saveError}
                    </div>
                  )}

                  <div className="flex flex-col gap-1.5">
                    <Label
                      htmlFor="edit-student-name"
                      className="text-xs font-medium text-muted-foreground"
                    >
                      Student Name
                    </Label>
                    <Input
                      id="edit-student-name"
                      type="text"
                      required
                      value={editForm.studentName}
                      onChange={(e) =>
                        setEditForm((prev) => ({
                          ...prev,
                          studentName: e.target.value,
                        }))
                      }
                      placeholder="Full student name"
                      className="h-9 bg-background px-3 text-sm"
                    />
                  </div>

                  <div className="flex flex-col gap-1.5">
                    <Label
                      htmlFor="edit-matric-number"
                      className="text-xs font-medium text-muted-foreground"
                    >
                      Matric Number
                    </Label>
                    <Input
                      id="edit-matric-number"
                      type="text"
                      required
                      value={editForm.matricNumber}
                      onChange={(e) =>
                        setEditForm((prev) => ({
                          ...prev,
                          matricNumber: e.target.value,
                        }))
                      }
                      placeholder="e.g. S76123"
                      className="h-9 bg-background px-3 text-sm tabular-nums"
                    />
                  </div>

                  <div className="flex flex-col gap-1.5">
                    <Label
                      htmlFor="edit-programme"
                      className="text-xs font-medium text-muted-foreground"
                    >
                      Programme
                    </Label>
                    <Input
                      id="edit-programme"
                      type="text"
                      value={editForm.programme}
                      onChange={(e) =>
                        setEditForm((prev) => ({
                          ...prev,
                          programme: e.target.value,
                        }))
                      }
                      placeholder="Programme of study"
                      className="h-9 bg-background px-3 text-sm"
                    />
                  </div>

                  <div className="flex flex-col gap-1.5">
                    <Label
                      htmlFor="edit-faculty"
                      className="text-xs font-medium text-muted-foreground"
                    >
                      Faculty
                    </Label>
                    <Select
                      value={editForm.faculty}
                      onValueChange={(value) =>
                        setEditForm((prev) => ({
                          ...prev,
                          faculty: value ?? "",
                        }))
                      }
                      items={editFacultyItems}
                    >
                      <SelectTrigger
                        id="edit-faculty"
                        className="data-[size=default]:h-9 w-full bg-background px-3 text-sm **:data-[slot=select-value]:block **:data-[slot=select-value]:truncate"
                      >
                        <SelectValue placeholder="Select faculty" />
                      </SelectTrigger>
                      <SelectContent
                        align="start"
                        alignItemWithTrigger={false}
                        className="w-auto min-w-(--anchor-width) max-w-[calc(100vw-3rem)]"
                      >
                        <SelectGroup>
                          {editFacultyItems.map((item) => (
                            <SelectItem
                              key={item.value}
                              value={item.value}
                              className="py-1.5 text-sm"
                            >
                              {item.label}
                            </SelectItem>
                          ))}
                        </SelectGroup>
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="flex flex-col gap-1.5">
                    <Label
                      htmlFor="edit-intake-readiness"
                      className="text-xs font-medium text-muted-foreground"
                    >
                      Intake Readiness
                    </Label>
                    <Select
                      value={editForm.intakeReadiness}
                      onValueChange={(value) =>
                        setEditForm((prev) => ({
                          ...prev,
                          intakeReadiness: normalizeReadiness(value),
                        }))
                      }
                      items={READINESS_SELECT_ITEMS}
                    >
                      <SelectTrigger
                        id="edit-intake-readiness"
                        className="data-[size=default]:h-9 w-full bg-background px-3 text-sm **:data-[slot=select-value]:block **:data-[slot=select-value]:truncate"
                      >
                        <SelectValue placeholder="Select status" />
                      </SelectTrigger>
                      <SelectContent
                        align="start"
                        alignItemWithTrigger={false}
                        className="w-auto min-w-(--anchor-width)"
                      >
                        <SelectGroup>
                          {READINESS_SELECT_ITEMS.map((item) => (
                            <SelectItem
                              key={item.value}
                              value={item.value}
                              className="py-1.5 text-sm"
                            >
                              {item.label}
                            </SelectItem>
                          ))}
                        </SelectGroup>
                      </SelectContent>
                    </Select>
                  </div>

                  {isAddOpen && (
                    <div className="flex flex-col gap-1.5">
                      <div className="flex items-center justify-between">
                        <Label
                          htmlFor="add-student-photo"
                          className="text-xs font-medium text-muted-foreground"
                        >
                          Reference Photo{" "}
                          <span className="font-normal text-muted-foreground/75">
                            (Optional)
                          </span>
                        </Label>
                        <span className="text-[11px] text-muted-foreground">
                          JPG, PNG • Max 10MB
                        </span>
                      </div>

                      <input
                        ref={addPhotoInputRef}
                        id="add-student-photo"
                        type="file"
                        accept=".jpg,.jpeg,.png,image/jpeg,image/png"
                        onChange={(event) => {
                          const selected = event.target.files?.[0] ?? null
                          handleAddPhotoSelect(selected)
                        }}
                        className="sr-only"
                      />

                      {addPhoto && addPhotoPreview ? (
                        <div className="flex items-center justify-between gap-3 rounded-lg border bg-muted/30 p-2.5">
                          <div className="flex items-center gap-2.5 min-w-0">
                            <img
                              src={addPhotoPreview}
                              alt="Selected student reference"
                              className="size-11 shrink-0 rounded-md border object-cover"
                            />
                            <div className="min-w-0">
                              <p className="truncate text-xs font-medium text-foreground">
                                {addPhoto.name}
                              </p>
                              <p className="text-[11px] text-muted-foreground tabular-nums">
                                {formatPhotoSize(addPhoto.size)}
                              </p>
                            </div>
                          </div>
                          <div className="flex items-center gap-1 shrink-0">
                            <Button
                              type="button"
                              variant="outline"
                              size="sm"
                              onClick={() => addPhotoInputRef.current?.click()}
                              className="h-7 px-2 text-xs cursor-pointer"
                            >
                              Change
                            </Button>
                            <Button
                              type="button"
                              variant="ghost"
                              size="icon"
                              onClick={clearAddPhoto}
                              aria-label="Remove reference photo"
                              className="size-7 text-muted-foreground hover:text-destructive cursor-pointer"
                            >
                              <HugeiconsIcon
                                icon={Delete02Icon}
                                strokeWidth={2}
                                className="size-3.5"
                              />
                            </Button>
                          </div>
                        </div>
                      ) : (
                        <div
                          role="button"
                          tabIndex={0}
                          onClick={() => addPhotoInputRef.current?.click()}
                          onKeyDown={(event) => {
                            if (event.key === "Enter" || event.key === " ") {
                              event.preventDefault()
                              addPhotoInputRef.current?.click()
                            }
                          }}
                          onDragOver={(event) => {
                            event.preventDefault()
                            setIsDraggingPhoto(true)
                          }}
                          onDragLeave={() => setIsDraggingPhoto(false)}
                          onDrop={(event) => {
                            event.preventDefault()
                            setIsDraggingPhoto(false)
                            const dropped = event.dataTransfer.files?.[0] ?? null
                            handleAddPhotoSelect(dropped)
                          }}
                          className={cn(
                            "flex items-center gap-3 rounded-lg border border-dashed px-3.5 py-3 transition-colors cursor-pointer",
                            isDraggingPhoto
                              ? "border-[#663DA6] bg-[#BFAAD9]/25"
                              : "border-[#BFAAD9] bg-[#BFAAD9]/10 hover:border-[#663DA6] hover:bg-[#BFAAD9]/15"
                          )}
                        >
                          <div className="flex size-9 shrink-0 items-center justify-center rounded-md bg-[#BFAAD9]/40 text-[#663DA6]">
                            <HugeiconsIcon
                              icon={Camera01Icon}
                              strokeWidth={2}
                              className="size-4"
                            />
                          </div>
                          <div className="min-w-0 text-left">
                            <p className="text-xs font-medium text-foreground">
                              Drop a photo here or{" "}
                              <span className="text-[#663DA6] underline">
                                browse
                              </span>
                            </p>
                            <p className="text-[11px] text-muted-foreground">
                              Saves JPG/PNG reference photo to storage
                            </p>
                          </div>
                        </div>
                      )}

                      {addPhotoError && (
                        <p role="alert" className="text-xs text-destructive">
                          {addPhotoError}
                        </p>
                      )}
                    </div>
                  )}

                  {activeRecord && (
                    <div className="rounded-lg border bg-muted/30 p-3.5 space-y-2.5 text-xs">
                      <p className="font-medium text-foreground">
                        Intake Submission Status
                      </p>
                      <div className="flex items-center justify-between gap-4">
                        <span className="text-muted-foreground">
                          Reference Photos
                        </span>
                        <span className="font-medium text-foreground">
                          {activeRecord.hasReferencePhotos
                            ? "Uploaded"
                            : "Missing"}
                        </span>
                      </div>
                      <div className="flex items-center justify-between gap-4">
                        <span className="text-muted-foreground">
                          Name Pronunciation
                        </span>
                        <span className="font-medium text-foreground">
                          {activeRecord.hasPronunciation
                            ? "Submitted"
                            : "Missing"}
                        </span>
                      </div>
                      <div className="flex items-center justify-between gap-4">
                        <span className="text-muted-foreground">
                          Last Upload
                        </span>
                        <span className="text-muted-foreground tabular-nums">
                          {formatLastUpload(activeRecord.lastUpload)}
                        </span>
                      </div>
                    </div>
                  )}
                </form>

                <SheetFooter className="border-t px-6 py-4 flex-row justify-end gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    size="lg"
                    disabled={isSubmittingDrawer}
                    onClick={closeEditDrawer}
                    className="cursor-pointer"
                  >
                    Cancel
                  </Button>
                  <Button
                    type="submit"
                    form="edit-student-form"
                    size="lg"
                    disabled={
                      isSubmittingDrawer ||
                      (isAddOpen
                        ? !editForm.studentName.trim() ||
                          !editForm.matricNumber.trim()
                        : !hasUnsavedChanges)
                    }
                    className="bg-[#663DA6] text-white hover:bg-[#55318c] cursor-pointer"
                  >
                    {isAddOpen
                      ? isSubmittingDrawer
                        ? "Adding..."
                        : "Add Student"
                      : isSubmittingDrawer
                        ? "Saving..."
                        : "Save Changes"}
                  </Button>
                </SheetFooter>
              </>
            )}
          </SheetContent>
        </Sheet>
      </SidebarInset>
    </SidebarProvider>
  )
}
