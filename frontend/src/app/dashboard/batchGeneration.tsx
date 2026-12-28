import { useCallback, useEffect, useMemo, useState } from "react"
import { HugeiconsIcon } from "@hugeicons/react"
import {
  CheckmarkCircle02Icon,
  CloudOffIcon,
  RefreshIcon,
  SparkleIcon,
} from "@hugeicons/core-free-icons"

import { AppSidebar } from "@/components/app-sidebar"
import { SiteHeader } from "@/components/site-header"
import { Button } from "@/components/ui/button"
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
import {
  batchGeneratePhonetics,
  extractPhoneticError,
  fetchOllamaStatus,
  type OllamaStatus,
  type PhoneticBatchItemResult,
  type PhoneticBatchResponse,
  type StudentPhoneticRecord,
} from "@/lib/phonetics"
import { UMT_FACULTIES } from "@/lib/umt-programs"
import { cn } from "@/lib/utils"

interface StudentRow {
  id: number
  matricNumber: string
  studentName: string
  faculty: string
  hasPronunciation: boolean
  phoneticSpelling: string
  phoneticOptions: string[]
}

type GenerationMode = "all" | "phonetics" | "voice" | "overwrite"

const GENERATION_MODE_ITEMS: { label: string; value: GenerationMode }[] = [
  { label: "All Phonetic & MP3 Assets", value: "all" },
  { label: "Phonetic Spellings Only (3 per graduate)", value: "phonetics" },
  { label: "Voice Synthesis Only (3 .mp3 per graduate)", value: "voice" },
  { label: "Overwrite Existing Assets", value: "overwrite" },
]

const ASSETS_PER_GRADUATE = 3

function normalizeStudentRow(raw: StudentPhoneticRecord): StudentRow {
  const phonetic = raw.phoneticSpelling?.trim() || ""
  const options = Array.isArray(raw.phoneticOptions)
    ? raw.phoneticOptions.map((item) => item.trim()).filter(Boolean)
    : []
  return {
    id: Number(raw.id),
    matricNumber: raw.matricNumber?.trim() || "—",
    studentName: raw.studentName?.trim() || "Unnamed Student",
    faculty: raw.faculty?.trim() || "—",
    hasPronunciation: Boolean(raw.hasPronunciation || phonetic),
    phoneticSpelling: phonetic,
    phoneticOptions: options,
  }
}

function formatRetryTime(date: Date): string {
  return new Intl.DateTimeFormat("en-US", {
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
  }).format(date)
}

export default function BatchGeneration() {
  const [students, setStudents] = useState<StudentRow[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [loadError, setLoadError] = useState<string | null>(null)

  const [ollamaStatus, setOllamaStatus] = useState<OllamaStatus | null>(null)
  const [isTestingConnection, setIsTestingConnection] = useState(true)

  const [voiceApiConnected, setVoiceApiConnected] = useState(false)
  const [voiceApiError, setVoiceApiError] = useState<string>(
    "Unable to reach VoiceStudio/ElevenLabs synthesis API. Verify API credentials in Settings or test connection again."
  )
  const [lastFailedAt, setLastFailedAt] = useState<Date>(() => new Date())

  const [selectedFaculty, setSelectedFaculty] = useState("all")
  const [activeBatchFaculty, setActiveBatchFaculty] = useState("all")
  const [generationMode, setGenerationMode] = useState<GenerationMode>("all")

  const [isBatchRunning, setIsBatchRunning] = useState(false)
  const [isRetrying, setIsRetrying] = useState(false)
  const [actionError, setActionError] = useState<string | null>(null)
  const [batchSummary, setBatchSummary] = useState<PhoneticBatchResponse | null>(
    null
  )
  const [batchResultsById, setBatchResultsById] = useState<
    Record<number, PhoneticBatchItemResult>
  >({})

  // Track voice synthesis progress (.mp3 files) per graduate ID
  const [voiceCompletedIds, setVoiceCompletedIds] = useState<Set<number>>(
    () => new Set()
  )
  const [voiceFailedIds, setVoiceFailedIds] = useState<Set<number>>(
    () => new Set()
  )

  const loadStudents = useCallback(async () => {
    setIsLoading(true)
    setLoadError(null)
    try {
      const response = await api.get<StudentPhoneticRecord[]>("/api/students")
      const rows = Array.isArray(response.data)
        ? response.data.map(normalizeStudentRow)
        : []
      setStudents(rows)
    } catch (error) {
      setLoadError(
        extractPhoneticError(error, "Failed to load graduate records.")
      )
    } finally {
      setIsLoading(false)
    }
  }, [])

  const checkConnections = useCallback(async () => {
    setIsTestingConnection(true)
    try {
      const status = await fetchOllamaStatus()
      setOllamaStatus(status)
    } catch (error) {
      setOllamaStatus({
        reachable: false,
        baseUrl: "",
        configuredModel: "qwen2.5:7b",
        modelAvailable: false,
        availableModels: [],
        message: extractPhoneticError(
          error,
          "Could not check Ollama status from backend."
        ),
      })
    } finally {
      setVoiceApiConnected(false)
      setVoiceApiError(
        "VoiceStudio/ElevenLabs synthesis service is currently unreachable. Verify ELEVENLABS_API_KEY in Settings and retry."
      )
      setLastFailedAt(new Date())
      setIsTestingConnection(false)
    }
  }, [])

  useEffect(() => {
    let cancelled = false

    const init = async () => {
      const [studentsResult, ollamaResult] = await Promise.allSettled([
        api.get<StudentPhoneticRecord[]>("/api/students"),
        fetchOllamaStatus(),
      ])

      if (cancelled) return

      if (studentsResult.status === "fulfilled") {
        const rows = Array.isArray(studentsResult.value.data)
          ? studentsResult.value.data.map(normalizeStudentRow)
          : []
        setStudents(rows)
        setLoadError(null)
      } else {
        setLoadError(
          extractPhoneticError(
            studentsResult.reason,
            "Failed to load graduate records."
          )
        )
      }
      setIsLoading(false)

      if (ollamaResult.status === "fulfilled") {
        setOllamaStatus(ollamaResult.value)
      } else {
        setOllamaStatus({
          reachable: false,
          baseUrl: "",
          configuredModel: "qwen2.5:7b",
          modelAvailable: false,
          availableModels: [],
          message: extractPhoneticError(
            ollamaResult.reason,
            "Could not check Ollama status from backend."
          ),
        })
      }
      setVoiceApiConnected(false)
      setVoiceApiError(
        "VoiceStudio/ElevenLabs synthesis service is currently unreachable. Verify ELEVENLABS_API_KEY in Settings and retry."
      )
      setLastFailedAt(new Date())
      setIsTestingConnection(false)
    }

    void init()

    return () => {
      cancelled = true
    }
  }, [])

  const facultyItems = useMemo(() => {
    const known = new Set<string>(UMT_FACULTIES)
    const extra: string[] = []
    for (const student of students) {
      if (
        student.faculty &&
        student.faculty !== "—" &&
        !known.has(student.faculty)
      ) {
        known.add(student.faculty)
        extra.push(student.faculty)
      }
    }
    return [
      { label: "All faculties", value: "all" },
      ...[...UMT_FACULTIES, ...extra.sort()].map((faculty) => ({
        label: faculty,
        value: faculty,
      })),
    ]
  }, [students])

  const scopedStudents = useMemo(() => {
    if (activeBatchFaculty === "all") return students
    return students.filter((student) => student.faculty === activeBatchFaculty)
  }, [students, activeBatchFaculty])

  const selectedFacultyStudents = useMemo(() => {
    if (selectedFaculty === "all") return students
    return students.filter((student) => student.faculty === selectedFaculty)
  }, [students, selectedFaculty])

  const scopedTotalGraduates = scopedStudents.length
  const totalPhoneticAssets = scopedTotalGraduates * ASSETS_PER_GRADUATE
  const completedPhoneticGraduates = useMemo(
    () => scopedStudents.filter((s) => s.hasPronunciation).length,
    [scopedStudents]
  )
  const completedPhoneticAssets =
    completedPhoneticGraduates * ASSETS_PER_GRADUATE
  const remainingPhoneticGraduates =
    scopedTotalGraduates - completedPhoneticGraduates
  const phoneticPercent =
    scopedTotalGraduates > 0
      ? Math.round((completedPhoneticGraduates / scopedTotalGraduates) * 100)
      : 0

  const phoneticFailedIds = useMemo(
    () =>
      scopedStudents
        .filter((student) => batchResultsById[student.id]?.status === "FAILED")
        .map((student) => student.id),
    [scopedStudents, batchResultsById]
  )

  const totalVoiceAssets = scopedTotalGraduates * ASSETS_PER_GRADUATE
  const completedVoiceGraduates = useMemo(
    () => scopedStudents.filter((s) => voiceCompletedIds.has(s.id)).length,
    [scopedStudents, voiceCompletedIds]
  )
  const completedVoiceAssets = completedVoiceGraduates * ASSETS_PER_GRADUATE
  const failedVoiceGraduates = useMemo(
    () => scopedStudents.filter((s) => voiceFailedIds.has(s.id)).length,
    [scopedStudents, voiceFailedIds]
  )
  const remainingVoiceGraduates = Math.max(
    0,
    scopedTotalGraduates - completedVoiceGraduates
  )
  const voicePercent =
    scopedTotalGraduates > 0
      ? Math.round((completedVoiceGraduates / scopedTotalGraduates) * 100)
      : 0

  const ollamaReady = Boolean(
    ollamaStatus?.reachable && ollamaStatus?.modelAvailable
  )

  const runBatchForTargets = async (
    targets: StudentRow[],
    mode: GenerationMode,
    isRetryRun: boolean
  ) => {
    if (isBatchRunning || isRetrying) return

    if (targets.length === 0) {
      setActionError(
        isRetryRun
          ? "There are no failed or remaining graduates to retry for the selected faculty."
          : "No eligible graduates found for the selected faculty and mode."
      )
      return
    }

    if (isRetryRun) {
      setIsRetrying(true)
    } else {
      setIsBatchRunning(true)
    }
    setActionError(null)
    setBatchSummary(null)

    const shouldRunPhonetics =
      mode === "all" || mode === "phonetics" || mode === "overwrite"
    const shouldRunVoice =
      mode === "all" || mode === "voice" || mode === "overwrite"
    const overwriteExisting = mode === "overwrite" || isRetryRun

    try {
      if (shouldRunPhonetics) {
        const phoneticTargets = overwriteExisting
          ? targets
          : targets.filter((s) => !s.hasPronunciation)

        if (phoneticTargets.length > 0) {
          if (!ollamaReady) {
            setActionError(
              ollamaStatus?.message ||
                "Ollama phonetic engine is unavailable. Start Ollama and click Test Connection."
            )
            setLastFailedAt(new Date())
          } else {
            const response = await batchGeneratePhonetics({
              studentIds: phoneticTargets.map((s) => s.id),
              overwriteExisting,
            })
            setBatchSummary(response)
            const byId: Record<number, PhoneticBatchItemResult> = {}
            for (const item of response.results) {
              byId[item.id] = item
            }
            setBatchResultsById((prev) => ({ ...prev, ...byId }))
            if (response.failedCount > 0) {
              setLastFailedAt(new Date())
            }
            await loadStudents()
          }
        }
      }

      if (shouldRunVoice) {
        const voiceTargets = targets.filter(
          (s) => overwriteExisting || !voiceCompletedIds.has(s.id)
        )
        if (voiceTargets.length > 0) {
          if (!voiceApiConnected) {
            setVoiceFailedIds((prev) => {
              const next = new Set(prev)
              for (const student of voiceTargets) {
                next.add(student.id)
              }
              return next
            })
            setVoiceApiError(
              `VoiceStudio/ElevenLabs API connection failed while queuing ${voiceTargets.length * ASSETS_PER_GRADUATE} .mp3 voice samples (${voiceTargets.length} graduates).`
            )
            setLastFailedAt(new Date())
          } else {
            setVoiceCompletedIds((prev) => {
              const next = new Set(prev)
              for (const student of voiceTargets) {
                next.add(student.id)
              }
              return next
            })
            setVoiceFailedIds((prev) => {
              const next = new Set(prev)
              for (const student of voiceTargets) {
                next.delete(student.id)
              }
              return next
            })
          }
        }
      }
    } catch (error) {
      setActionError(
        extractPhoneticError(
          error,
          "Batch generation failed. Please verify provider connections and try again."
        )
      )
      setLastFailedAt(new Date())
    } finally {
      setIsBatchRunning(false)
      setIsRetrying(false)
    }
  }

  const handleRunBatch = async () => {
    setActiveBatchFaculty(selectedFaculty)
    await runBatchForTargets(selectedFacultyStudents, generationMode, false)
  }

  const handleRetryFailed = async () => {
    const failedIdSet = new Set<number>([
      ...phoneticFailedIds,
      ...Array.from(voiceFailedIds),
    ])

    const retryTargets =
      failedIdSet.size > 0
        ? scopedStudents.filter((s) => failedIdSet.has(s.id))
        : scopedStudents.filter(
            (s) => !s.hasPronunciation || !voiceCompletedIds.has(s.id)
          )

    await runBatchForTargets(retryTargets, generationMode, true)
  }

  const handleFacultyChange = (value: string | null) => {
    const next = value ?? "all"
    setSelectedFaculty(next)
    setActiveBatchFaculty(next)
  }

  const activeFacultyLabel =
    activeBatchFaculty === "all" ? "All Faculties" : activeBatchFaculty

  const showErrorBanner =
    !voiceApiConnected ||
    (ollamaStatus !== null && !ollamaReady) ||
    Boolean(actionError) ||
    Boolean(loadError)

  const bannerTitle = !voiceApiConnected
    ? "VoiceStudio/ElevenLabs API connection failed"
    : !ollamaReady
      ? "Ollama phonetic engine connection failed"
      : "Batch generation encountered an error"

  const bannerErrorText =
    actionError ||
    loadError ||
    (!voiceApiConnected ? voiceApiError : ollamaStatus?.message) ||
    "Unable to connect to the generation provider."

  const retryTimeLabel = formatRetryTime(lastFailedAt)

  return (
    <SidebarProvider>
      <AppSidebar />
      <SidebarInset>
        <SiteHeader
          breadcrumbs={[
            { label: "Administration" },
            { label: "Batch Phonetic & Voice Generation" },
          ]}
        />
        <main className="flex flex-1 flex-col min-h-[calc(100svh-3.5rem)] px-4 sm:px-6 lg:px-8 py-5 sm:py-7 gap-6 overflow-y-auto">
          {/* Page title & subtitle */}
          <div className="shrink-0 w-full flex flex-col gap-1">
            <h1 className="text-2xl sm:text-[28px] font-bold tracking-tight text-foreground">
              Batch Phonetic &amp; Voice Generation
            </h1>
            <p className="text-sm text-muted-foreground">
              Generate 3 phonetic spellings, and 3 .mp3 voice samples per
              graduate across a faculty or convocation session.
            </p>
          </div>

          {/* API Connection Error Banner */}
          {showErrorBanner && (
            <section
              role="alert"
              className="shrink-0 w-full rounded-xl border border-[#E6B3B3] bg-[#FBECEC] dark:border-red-900/60 dark:bg-red-950/35 p-5 sm:p-6 flex flex-col gap-4"
            >
              <div className="flex items-center gap-4">
                <div className="size-12 shrink-0 rounded-full bg-[#B41C1C] text-white flex items-center justify-center">
                  <HugeiconsIcon
                    icon={CloudOffIcon}
                    size={22}
                    strokeWidth={1.8}
                  />
                </div>
                <div className="min-w-0 flex-1">
                  <h2 className="text-[15px] sm:text-base font-semibold text-[#B41C1C] dark:text-red-300 leading-snug">
                    {bannerTitle}
                  </h2>
                  <p className="text-xs sm:text-sm text-[#64748B] dark:text-red-200/80 mt-0.5 break-words">
                    {bannerErrorText}
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-3">
                <Button
                  type="button"
                  variant="outline"
                  disabled={isTestingConnection}
                  onClick={() => void checkConnections()}
                  className="h-10 rounded-lg border-slate-200 bg-white px-4 text-sm font-semibold text-foreground shadow-2xs hover:bg-slate-50 dark:border-border dark:bg-background dark:hover:bg-muted cursor-pointer"
                >
                  {isTestingConnection ? "Testing..." : "Test Connection"}
                </Button>
                <Button
                  type="button"
                  disabled={isBatchRunning || isRetrying}
                  onClick={() => void handleRetryFailed()}
                  className="h-10 gap-2 rounded-lg bg-[#B41C1C] px-4 text-sm font-semibold text-white hover:bg-[#991B1B] cursor-pointer"
                >
                  <HugeiconsIcon
                    icon={RefreshIcon}
                    size={16}
                    strokeWidth={2.2}
                    className={cn(isRetrying && "animate-spin")}
                  />
                  {isRetrying
                    ? "Retrying..."
                    : `Retry Failed (${retryTimeLabel})`}
                </Button>
              </div>
            </section>
          )}

          {/* Batch Generation Trigger Card */}
          <section className="shrink-0 w-full rounded-xl border border-border bg-card p-5 sm:p-6 shadow-xs flex flex-col gap-5">
            <div>
              <h2 className="text-base sm:text-[17px] font-semibold text-foreground">
                Batch Generation Trigger
              </h2>
              <p className="text-xs sm:text-sm text-muted-foreground mt-1">
                Select a faculty or convocation session to queue 3 phonetic
                variations and 3 .mp3 audio previews per graduate
              </p>
            </div>

            <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 w-full lg:max-w-[600px]">
                <div className="flex flex-col gap-1.5">
                  <Label
                    htmlFor="target-faculty-select"
                    className="text-xs font-semibold text-foreground"
                  >
                    Target Faculty
                  </Label>
                  <Select
                    value={selectedFaculty}
                    onValueChange={handleFacultyChange}
                    items={facultyItems}
                  >
                    <SelectTrigger
                      id="target-faculty-select"
                      className="data-[size=default]:h-10 w-full rounded-lg bg-background px-3.5 text-sm **:data-[slot=select-value]:block **:data-[slot=select-value]:truncate"
                    >
                      <SelectValue placeholder="All faculties" />
                    </SelectTrigger>
                    <SelectContent
                      align="start"
                      alignItemWithTrigger={false}
                      className="w-auto min-w-(--anchor-width)"
                    >
                      <SelectGroup>
                        {facultyItems.map((item) => (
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
                    htmlFor="generation-mode-select"
                    className="text-xs font-semibold text-foreground"
                  >
                    Generation Mode
                  </Label>
                  <Select
                    value={generationMode}
                    onValueChange={(value) => {
                      if (
                        value === "all" ||
                        value === "phonetics" ||
                        value === "voice" ||
                        value === "overwrite"
                      ) {
                        setGenerationMode(value)
                      }
                    }}
                    items={GENERATION_MODE_ITEMS}
                  >
                    <SelectTrigger
                      id="generation-mode-select"
                      className="data-[size=default]:h-10 w-full rounded-lg bg-background px-3.5 text-sm **:data-[slot=select-value]:block **:data-[slot=select-value]:truncate"
                    >
                      <SelectValue placeholder="All Phonetic & MP3 Assets" />
                    </SelectTrigger>
                    <SelectContent
                      align="start"
                      alignItemWithTrigger={false}
                      className="w-auto min-w-(--anchor-width)"
                    >
                      <SelectGroup>
                        {GENERATION_MODE_ITEMS.map((item) => (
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
              </div>

              <Button
                type="button"
                disabled={isBatchRunning || isRetrying || isLoading}
                onClick={() => void handleRunBatch()}
                className="h-10 w-fit gap-2 rounded-lg bg-[#5B4CE6] px-5 text-sm font-semibold text-white hover:bg-[#4C3DD4] shrink-0 cursor-pointer"
              >
                <HugeiconsIcon icon={SparkleIcon} size={16} strokeWidth={2} />
                {isBatchRunning ? "Running Batch..." : "Run Batch"}
              </Button>
            </div>
          </section>

          {/* Batch Progress Tracker Card */}
          <section className="shrink-0 w-full rounded-xl border border-border bg-card p-5 sm:p-6 shadow-xs flex flex-col gap-5">
            <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
              <div className="min-w-0">
                <h2 className="text-base sm:text-[17px] font-semibold text-foreground">
                  Batch Progress Tracker
                </h2>
                <p className="text-xs sm:text-sm text-muted-foreground mt-1">
                  <span>{activeFacultyLabel}</span>
                  {"  "}
                  <span>
                    3 phonetic spellings + 3 .mp3 voice files per graduate
                  </span>
                </p>
              </div>

              <Button
                type="button"
                disabled={isBatchRunning || isRetrying}
                onClick={() => void handleRetryFailed()}
                className="h-10 w-fit gap-2 rounded-lg bg-[#B41C1C] px-4 text-sm font-semibold text-white hover:bg-[#991B1B] shrink-0 cursor-pointer"
              >
                <HugeiconsIcon
                  icon={RefreshIcon}
                  size={16}
                  strokeWidth={2.2}
                  className={cn(isRetrying && "animate-spin")}
                />
                {isRetrying ? "Retrying..." : "Retry Failed"}
              </Button>
            </div>

            {batchSummary && (
              <div
                role="status"
                className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-4 py-2.5 text-xs sm:text-sm text-emerald-800 dark:text-emerald-200 flex flex-wrap items-center justify-between gap-3"
              >
                <div className="flex items-center gap-2">
                  <HugeiconsIcon
                    icon={CheckmarkCircle02Icon}
                    size={16}
                    strokeWidth={2}
                  />
                  <span>
                    Batch finished with <strong>{batchSummary.model}</strong>:{" "}
                    <strong>{batchSummary.generatedCount}</strong> generated (3
                    options each), <strong>{batchSummary.skippedCount}</strong>{" "}
                    skipped, <strong>{batchSummary.failedCount}</strong> failed.
                  </span>
                </div>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => setBatchSummary(null)}
                  className="h-7 px-2 text-xs cursor-pointer"
                >
                  Dismiss
                </Button>
              </div>
            )}

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 sm:gap-5">
              {/* Phonetic Spelling Progress Sub-card */}
              <div className="rounded-xl border border-border/80 bg-card p-5 shadow-2xs flex flex-col gap-3">
                <div className="flex items-center justify-between gap-3">
                  <h3 className="text-sm font-medium text-foreground">
                    Phonetic Spelling (3 per graduate)
                  </h3>
                  <span className="text-sm font-semibold text-[#2563EB] dark:text-blue-400 tabular-nums shrink-0">
                    {completedPhoneticAssets} / {totalPhoneticAssets} ·{" "}
                    {phoneticPercent}%
                  </span>
                </div>

                <div
                  role="progressbar"
                  aria-label="Phonetic spelling batch progress"
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-valuenow={phoneticPercent}
                  className="h-2 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-muted"
                >
                  <div
                    className="h-full rounded-full bg-[#2563EB] transition-all duration-500"
                    style={{ width: `${phoneticPercent}%` }}
                  />
                </div>

                <div className="flex items-center justify-between gap-3 text-xs">
                  <span
                    className={cn(
                      phoneticFailedIds.length > 0
                        ? "text-[#B41C1C] dark:text-red-400 font-medium"
                        : "text-muted-foreground"
                    )}
                  >
                    {isLoading
                      ? "Loading graduate records..."
                      : phoneticFailedIds.length > 0
                        ? `${phoneticFailedIds.length} graduates failed (${phoneticFailedIds.length * ASSETS_PER_GRADUATE} spellings) · ${remainingPhoneticGraduates} graduates remaining`
                        : scopedTotalGraduates === 0
                          ? "No graduates found in this faculty"
                          : remainingPhoneticGraduates === 0
                            ? `Generative AI has completed all ${scopedTotalGraduates} graduates`
                            : `Generative AI has completed ${completedPhoneticGraduates} of ${scopedTotalGraduates} graduates`}
                  </span>
                  <span className="text-muted-foreground tabular-nums shrink-0">
                    {scopedTotalGraduates > 0 &&
                    remainingPhoneticGraduates === 0
                      ? "Completed"
                      : `${remainingPhoneticGraduates} to go`}
                  </span>
                </div>
              </div>

              {/* Voice Synthesis Progress Sub-card */}
              <div className="rounded-xl border border-border/80 bg-card p-5 shadow-2xs flex flex-col gap-3">
                <div className="flex items-center justify-between gap-3">
                  <h3 className="text-sm font-medium text-foreground">
                    Voice Synthesis (.mp3 · 3 per graduate)
                  </h3>
                  <span className="text-sm font-semibold text-[#2563EB] dark:text-blue-400 tabular-nums shrink-0">
                    {completedVoiceAssets} / {totalVoiceAssets} ·{" "}
                    {voicePercent}%
                  </span>
                </div>

                <div
                  role="progressbar"
                  aria-label="Voice synthesis batch progress"
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-valuenow={voicePercent}
                  className="h-2 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-muted"
                >
                  <div
                    className="h-full rounded-full bg-[#2563EB] transition-all duration-500"
                    style={{ width: `${voicePercent}%` }}
                  />
                </div>

                <div className="flex items-center justify-between gap-3 text-xs">
                  <span
                    className={cn(
                      failedVoiceGraduates > 0
                        ? "text-[#B41C1C] dark:text-red-400 font-medium"
                        : "text-muted-foreground"
                    )}
                  >
                    {isLoading
                      ? "Loading graduate records..."
                      : failedVoiceGraduates > 0
                        ? `${failedVoiceGraduates} graduates failed (${failedVoiceGraduates * ASSETS_PER_GRADUATE} .mp3 files) · ${remainingVoiceGraduates} graduates remaining`
                        : scopedTotalGraduates === 0
                          ? "No graduates found in this faculty"
                          : remainingVoiceGraduates === 0
                            ? `Voice synthesis completed for all ${scopedTotalGraduates} graduates`
                            : `${completedVoiceGraduates} of ${scopedTotalGraduates} graduates synthesized · ${remainingVoiceGraduates} graduates remaining`}
                  </span>
                  <span className="text-muted-foreground tabular-nums shrink-0">
                    {scopedTotalGraduates > 0 && remainingVoiceGraduates === 0
                      ? "Completed"
                      : `${remainingVoiceGraduates} to go`}
                  </span>
                </div>
              </div>
            </div>
          </section>
        </main>
      </SidebarInset>
    </SidebarProvider>
  )
}
