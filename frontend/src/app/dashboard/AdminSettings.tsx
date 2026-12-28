import { useCallback, useEffect, useRef, useState } from "react"
import { HugeiconsIcon } from "@hugeicons/react"
import {
  AlertCircleIcon,
  AudioWave01Icon,
  CheckmarkCircle02Icon,
  Copy01Icon,
  EyeIcon,
  EyeOffIcon,
  LockPasswordIcon,
  PauseIcon,
  PlayIcon,
  RefreshIcon,
  SparklesIcon,
  Tick02Icon,
} from "@hugeicons/core-free-icons"

import { AppSidebar } from "@/components/app-sidebar"
import { SiteHeader } from "@/components/site-header"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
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
import {
  extractPhoneticError,
  fetchOllamaStatus,
  generatePhonetic,
  splitPhoneticSegments,
  type OllamaStatus,
} from "@/lib/phonetics"
import { cn } from "@/lib/utils"

interface ProviderConnectionState {
  connected: boolean
  keySuffix: string
  draftKey: string
  showKey: boolean
  justSaved: boolean
}

const VOICE_OPTIONS = [
  { label: "Default voice", value: "default" },
  { label: "Ceremony Announcer (Female)", value: "announcer-female" },
  { label: "Ceremony Announcer (Male)", value: "announcer-male" },
  { label: "Formal Bahasa / English", value: "formal-bilingual" },
]

const EXAMPLE_NAME = "Nurul Ain binti Mohd Fauzi"
const EXAMPLE_OPTIONS = [
  "NOO-rool AYN BIN-tee moh-HAM-mad FOW-zee",
  "noo-ROOL AH-een bin-TEE moh-HAH-mad FOW-zee",
  "Noorul Ayn Binti Mohammad Fowzee",
] as const
const SAMPLE_DURATION_SECONDS = 2

const WAVEFORM_BARS = [
  20, 38, 26, 62, 86, 48, 72, 34, 56, 82, 42, 68, 92, 54, 78, 38, 64, 88, 46,
  30, 58, 84, 50, 74, 96, 62, 40, 76, 52, 86, 44, 68, 32, 56, 80, 48, 66, 36,
  74, 50, 30, 62, 44, 28, 52, 36, 24, 42, 30, 22, 18, 16, 14, 14, 14, 14,
] as const

function formatDuration(seconds: number): string {
  const clamped = Math.max(0, Math.round(seconds))
  const mins = Math.floor(clamped / 60)
  const secs = clamped % 60
  return `${mins}:${secs.toString().padStart(2, "0")}`
}

export default function AdminSettings() {
  const [ollamaStatus, setOllamaStatus] = useState<OllamaStatus | null>(null)
  const [isCheckingOllama, setIsCheckingOllama] = useState<boolean>(true)

  const [voiceStudio, setVoiceStudio] = useState<ProviderConnectionState>({
    connected: true,
    keySuffix: "",
    draftKey: "",
    showKey: false,
    justSaved: false,
  })

  const [testName, setTestName] = useState<string>(EXAMPLE_NAME)
  const [selectedVoice, setSelectedVoice] = useState<string>("default")
  const [phoneticOptions, setPhoneticOptions] = useState<string[]>([
    ...EXAMPLE_OPTIONS,
  ])
  const [selectedOptionIndex, setSelectedOptionIndex] = useState<number>(0)
  const [generatedModel, setGeneratedModel] = useState<string | null>(null)
  const [resultMode, setResultMode] = useState<"example" | "generated">(
    "example"
  )
  const [isGenerating, setIsGenerating] = useState<boolean>(false)
  const [generateError, setGenerateError] = useState<string | null>(null)
  const [copiedPhonetic, setCopiedPhonetic] = useState<boolean>(false)

  const [isPlaying, setIsPlaying] = useState<boolean>(false)
  const [playbackProgress, setPlaybackProgress] = useState<number>(0)
  const [durationSeconds, setDurationSeconds] = useState<number>(
    SAMPLE_DURATION_SECONDS
  )

  const playbackRafRef = useRef<number | null>(null)
  const playbackStartRef = useRef<number | null>(null)
  const playbackOffsetRef = useRef<number>(0)
  const timeoutsRef = useRef<Record<string, number>>({})

  const activePhonetic =
    phoneticOptions[selectedOptionIndex] || phoneticOptions[0] || ""

  const checkOllama = useCallback(async () => {
    setIsCheckingOllama(true)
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
          "Could not check Ollama status. Make sure the Spring Boot backend is running."
        ),
      })
    } finally {
      setIsCheckingOllama(false)
    }
  }, [])

  useEffect(() => {
    void checkOllama()
  }, [checkOllama])

  const scheduleTimeout = useCallback(
    (key: string, fn: () => void, delayMs: number) => {
      const existing = timeoutsRef.current[key]
      if (existing !== undefined) {
        window.clearTimeout(existing)
      }
      timeoutsRef.current[key] = window.setTimeout(() => {
        delete timeoutsRef.current[key]
        fn()
      }, delayMs)
    },
    []
  )

  const stopPlayback = useCallback((resetPosition = false) => {
    if (playbackRafRef.current !== null) {
      window.cancelAnimationFrame(playbackRafRef.current)
      playbackRafRef.current = null
    }
    playbackStartRef.current = null
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      window.speechSynthesis.cancel()
    }
    setIsPlaying(false)
    if (resetPosition) {
      setPlaybackProgress(0)
      playbackOffsetRef.current = 0
    }
  }, [])

  useEffect(() => {
    const timeouts = timeoutsRef.current
    return () => {
      stopPlayback(false)
      Object.values(timeouts).forEach((id) => window.clearTimeout(id))
    }
  }, [stopPlayback])

  const handleSaveVoiceStudioKey = () => {
    const trimmed = voiceStudio.draftKey.trim()
    if (!trimmed) return

    const suffix = trimmed.slice(-4).toUpperCase()
    setVoiceStudio((prev) => ({
      ...prev,
      connected: true,
      keySuffix: suffix,
      draftKey: "",
      showKey: false,
      justSaved: true,
    }))

    scheduleTimeout(
      "voiceStudio",
      () => setVoiceStudio((prev) => ({ ...prev, justSaved: false })),
      2000
    )
  }

  const handleGeneratePreview = async (
    event: React.FormEvent<HTMLFormElement>
  ) => {
    event.preventDefault()
    const trimmedName = testName.trim()
    if (!trimmedName || isGenerating) return

    stopPlayback(true)
    setIsGenerating(true)
    setGenerateError(null)

    try {
      const response = await generatePhonetic(trimmedName)
      const options = Array.isArray(response.phoneticOptions)
        ? response.phoneticOptions.map((o) => o.trim()).filter(Boolean)
        : response.phoneticSpelling?.trim()
          ? [response.phoneticSpelling.trim()]
          : []

      if (options.length === 0) {
        throw new Error("Ollama returned no phonetic spelling options.")
      }

      setPhoneticOptions(options)
      setSelectedOptionIndex(0)
      setGeneratedModel(response.model || ollamaStatus?.configuredModel || null)
      setResultMode("generated")

      const wordCount = trimmedName.split(/\s+/).filter(Boolean).length
      setDurationSeconds(Math.max(2, Math.min(6, wordCount)))
    } catch (error) {
      setGenerateError(
        extractPhoneticError(
          error,
          "Failed to generate phonetic spellings. Ensure Ollama and the Spring Boot backend are running."
        )
      )
    } finally {
      setIsGenerating(false)
    }
  }

  const handleCopyPhonetic = async () => {
    if (!activePhonetic) return
    try {
      await navigator.clipboard.writeText(activePhonetic)
      setCopiedPhonetic(true)
      scheduleTimeout("copy", () => setCopiedPhonetic(false), 2000)
    } catch {
      // Clipboard API unavailable
    }
  }

  const handleTogglePlayback = () => {
    if (isPlaying) {
      playbackOffsetRef.current = playbackProgress
      stopPlayback(false)
      return
    }

    const startRatio = playbackProgress >= 0.99 ? 0 : playbackProgress
    playbackOffsetRef.current = startRatio
    playbackStartRef.current = null
    setIsPlaying(true)

    if (
      startRatio === 0 &&
      typeof window !== "undefined" &&
      "speechSynthesis" in window
    ) {
      try {
        window.speechSynthesis.cancel()
        const utterance = new SpeechSynthesisUtterance(
          activePhonetic || testName.trim() || EXAMPLE_NAME
        )
        utterance.rate = selectedVoice === "formal-bilingual" ? 0.9 : 0.95
        window.speechSynthesis.speak(utterance)
      } catch {
        // Ignore browser speech synthesis errors
      }
    }

    const totalMs = durationSeconds * 1000
    const tick = (now: number) => {
      if (playbackStartRef.current === null) {
        playbackStartRef.current = now
      }
      const elapsedMs = now - playbackStartRef.current
      const nextProgress = Math.min(
        1,
        playbackOffsetRef.current + elapsedMs / totalMs
      )
      setPlaybackProgress(nextProgress)

      if (nextProgress >= 1) {
        playbackRafRef.current = null
        playbackStartRef.current = null
        playbackOffsetRef.current = 0
        setIsPlaying(false)
        setPlaybackProgress(0)
        return
      }

      playbackRafRef.current = window.requestAnimationFrame(tick)
    }

    playbackRafRef.current = window.requestAnimationFrame(tick)
  }

  const handleSeekWaveform = (barIndex: number) => {
    const ratio = (barIndex + 1) / WAVEFORM_BARS.length
    setPlaybackProgress(ratio)
    playbackOffsetRef.current = ratio
    playbackStartRef.current = null
  }

  const elapsedSeconds = playbackProgress * durationSeconds
  const ollamaReady = Boolean(
    ollamaStatus?.reachable && ollamaStatus?.modelAvailable
  )

  return (
    <SidebarProvider>
      <AppSidebar />
      <SidebarInset>
        <SiteHeader
          breadcrumbs={[
            { label: "Admin" },
            { label: "Settings" },
          ]}
        />
        <main className="flex flex-1 flex-col min-h-[calc(100svh-3.5rem)] px-4 sm:px-6 lg:px-8 py-5 sm:py-7 gap-7 overflow-y-auto">
          {/* Page header */}
          <div className="shrink-0 w-full flex flex-col gap-1">
            <h1 className="text-2xl sm:text-[26px] font-bold tracking-tight text-foreground">
              Pronunciation integrations
            </h1>
            <p className="text-sm text-muted-foreground">
              Verify your local Ollama phonetic engine and voice provider, then
              test 3 phonetic spelling options per graduate name before running
              batch generation.
            </p>
          </div>

          {/* API connections section */}
          <section className="shrink-0 w-full flex flex-col gap-3.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-[15px] font-semibold text-foreground">
                Provider connections
              </h2>
              <div className="inline-flex items-center gap-1.5 text-xs text-muted-foreground">
                <HugeiconsIcon
                  icon={LockPasswordIcon}
                  size={14}
                  strokeWidth={2}
                />
                <span>API keys stay server-side and are never displayed</span>
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 sm:gap-5">
              {/* Local Ollama card */}
              <div className="rounded-xl border bg-card p-5 shadow-xs flex flex-col gap-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-start gap-3 min-w-0">
                    <div className="size-10 shrink-0 rounded-lg bg-[#F1EEFD] dark:bg-[#5B4CE6]/20 text-[#5B4CE6] dark:text-purple-300 flex items-center justify-center">
                      <HugeiconsIcon
                        icon={SparklesIcon}
                        size={20}
                        strokeWidth={2}
                      />
                    </div>
                    <div className="min-w-0">
                      <h3 className="text-sm font-semibold text-foreground leading-snug">
                        Ollama (Local LLM)
                      </h3>
                      <p className="text-xs text-muted-foreground mt-0.5">
                        Generates 3 phonetic spelling options per graduate name.
                      </p>
                    </div>
                  </div>

                  <Badge
                    variant="outline"
                    className={cn(
                      "shrink-0 rounded-md gap-1 px-2.5 py-1 text-xs font-medium",
                      isCheckingOllama
                        ? "border-border bg-muted/60 text-muted-foreground"
                        : ollamaReady
                          ? "border-emerald-200/80 bg-emerald-50 text-emerald-700 dark:border-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300"
                          : ollamaStatus?.reachable
                            ? "border-amber-200/80 bg-amber-50 text-amber-700 dark:border-amber-800 dark:bg-amber-950/60 dark:text-amber-300"
                            : "border-destructive/30 bg-destructive/10 text-destructive"
                    )}
                  >
                    {ollamaReady && !isCheckingOllama && (
                      <HugeiconsIcon
                        icon={Tick02Icon}
                        size={12}
                        strokeWidth={2.5}
                      />
                    )}
                    {isCheckingOllama
                      ? "Checking..."
                      : ollamaReady
                        ? "Connected"
                        : ollamaStatus?.reachable
                          ? "Model missing"
                          : "Offline"}
                  </Badge>
                </div>

                <div className="rounded-lg border bg-muted/30 p-3.5 flex flex-col gap-2 text-xs">
                  <div className="flex items-center justify-between gap-3">
                    <span className="text-muted-foreground">Endpoint</span>
                    <span className="font-mono text-foreground">
                      {ollamaStatus?.baseUrl || "http://localhost:11434"}
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-3">
                    <span className="text-muted-foreground">Active model</span>
                    <Badge variant="secondary" className="font-mono text-[11px]">
                      {ollamaStatus?.configuredModel || "qwen2.5:7b"}
                    </Badge>
                  </div>
                  <div className="flex items-center justify-between gap-3">
                    <span className="text-muted-foreground">
                      Installed models
                    </span>
                    <span className="text-foreground text-right truncate max-w-[60%]">
                      {ollamaStatus?.availableModels?.length
                        ? ollamaStatus.availableModels.join(", ")
                        : "None detected"}
                    </span>
                  </div>
                </div>

                <div className="flex items-center justify-between gap-3 mt-auto">
                  <p className="text-xs text-muted-foreground">
                    {isCheckingOllama
                      ? "Checking Ollama availability..."
                      : ollamaStatus?.message || "Status unavailable."}
                  </p>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={isCheckingOllama}
                    onClick={() => void checkOllama()}
                    className="h-9 px-3 text-xs font-semibold shrink-0 cursor-pointer"
                  >
                    <HugeiconsIcon
                      icon={RefreshIcon}
                      size={14}
                      strokeWidth={2}
                    />
                    Refresh
                  </Button>
                </div>
              </div>

              {/* VoiceStudio / ElevenLabs card */}
              <div className="rounded-xl border bg-card p-5 shadow-xs flex flex-col gap-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-start gap-3 min-w-0">
                    <div className="size-10 shrink-0 rounded-lg bg-[#F1EEFD] dark:bg-[#5B4CE6]/20 text-[#5B4CE6] dark:text-purple-300 flex items-center justify-center">
                      <HugeiconsIcon
                        icon={AudioWave01Icon}
                        size={20}
                        strokeWidth={2}
                      />
                    </div>
                    <div className="min-w-0">
                      <h3 className="text-sm font-semibold text-foreground leading-snug">
                        VoiceStudio / ElevenLabs
                      </h3>
                      <p className="text-xs text-muted-foreground mt-0.5">
                        Turns the selected phonetic spelling into a voice
                        sample.
                      </p>
                    </div>
                  </div>

                  <Badge
                    variant="outline"
                    className={cn(
                      "shrink-0 rounded-md gap-1 px-2.5 py-1 text-xs font-medium",
                      voiceStudio.connected
                        ? "border-emerald-200/80 bg-emerald-50 text-emerald-700 dark:border-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300"
                        : "border-border bg-muted/60 text-muted-foreground"
                    )}
                  >
                    {voiceStudio.connected && (
                      <HugeiconsIcon
                        icon={Tick02Icon}
                        size={12}
                        strokeWidth={2.5}
                      />
                    )}
                    {voiceStudio.connected ? "Connected" : "Not connected"}
                  </Badge>
                </div>

                <form
                  onSubmit={(event) => {
                    event.preventDefault()
                    handleSaveVoiceStudioKey()
                  }}
                  className="flex flex-col gap-1.5"
                >
                  <Label
                    htmlFor="voice-studio-key"
                    className="text-xs font-semibold text-foreground"
                  >
                    API key
                  </Label>
                  <div className="flex items-center gap-2.5">
                    <div className="relative flex-1 min-w-0">
                      <Input
                        id="voice-studio-key"
                        type={voiceStudio.showKey ? "text" : "password"}
                        value={voiceStudio.draftKey}
                        onChange={(event) =>
                          setVoiceStudio((prev) => ({
                            ...prev,
                            draftKey: event.target.value,
                          }))
                        }
                        placeholder="Enter new API key"
                        autoComplete="off"
                        className="h-10 bg-background pr-10 text-sm"
                      />
                      <button
                        type="button"
                        onClick={() =>
                          setVoiceStudio((prev) => ({
                            ...prev,
                            showKey: !prev.showKey,
                          }))
                        }
                        aria-label={
                          voiceStudio.showKey
                            ? "Hide VoiceStudio API key"
                            : "Show VoiceStudio API key"
                        }
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground transition-colors cursor-pointer"
                      >
                        <HugeiconsIcon
                          icon={voiceStudio.showKey ? EyeOffIcon : EyeIcon}
                          size={16}
                          strokeWidth={1.8}
                        />
                      </button>
                    </div>
                    <Button
                      type="submit"
                      variant="outline"
                      disabled={!voiceStudio.draftKey.trim()}
                      className="h-10 px-4 text-sm font-semibold shrink-0 cursor-pointer disabled:cursor-not-allowed"
                    >
                      {voiceStudio.justSaved ? "Saved" : "Save key"}
                    </Button>
                  </div>
                  <p className="text-xs text-muted-foreground mt-0.5 tabular-nums">
                    {voiceStudio.keySuffix
                      ? `Updated key ends in ${voiceStudio.keySuffix}`
                      : "Configured server-side via ELEVENLABS_API_KEY in .env"}
                  </p>
                </form>
              </div>
            </div>
          </section>

          {/* Test generation section */}
          <section className="shrink-0 w-full flex flex-col gap-3.5">
            <div className="flex flex-col gap-1">
              <h2 className="text-[15px] font-semibold text-foreground">
                Test generation
              </h2>
              <p className="text-sm text-muted-foreground">
                Enter a graduate name to test all 3 Ollama phonetic spelling
                options without modifying any student records.
              </p>
            </div>

            <div className="rounded-xl border bg-card p-5 sm:p-6 shadow-xs">
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                {/* Left column: Test input */}
                <form
                  onSubmit={(event) => void handleGeneratePreview(event)}
                  className="lg:col-span-5 flex flex-col gap-4"
                >
                  <h3 className="text-sm font-semibold text-foreground">
                    Test input
                  </h3>

                  <div className="flex flex-col gap-1.5">
                    <Label
                      htmlFor="test-name-input"
                      className="text-xs font-semibold text-foreground"
                    >
                      Graduate name
                    </Label>
                    <Input
                      id="test-name-input"
                      type="text"
                      value={testName}
                      onChange={(event) => setTestName(event.target.value)}
                      placeholder="Enter a graduate name"
                      className="h-10 bg-background text-sm"
                    />
                  </div>

                  <div className="flex flex-col gap-1.5">
                    <Label
                      htmlFor="test-voice-select"
                      className="text-xs font-semibold text-foreground"
                    >
                      Preview voice
                    </Label>
                    <Select
                      value={selectedVoice}
                      onValueChange={(value) =>
                        setSelectedVoice(value ?? "default")
                      }
                      items={VOICE_OPTIONS}
                    >
                      <SelectTrigger
                        id="test-voice-select"
                        className="data-[size=default]:h-10 w-full bg-background px-3 text-sm **:data-[slot=select-value]:block **:data-[slot=select-value]:truncate"
                      >
                        <SelectValue placeholder="Default voice" />
                      </SelectTrigger>
                      <SelectContent
                        align="start"
                        alignItemWithTrigger={false}
                        className="w-auto min-w-(--anchor-width)"
                      >
                        <SelectGroup>
                          {VOICE_OPTIONS.map((option) => (
                            <SelectItem
                              key={option.value}
                              value={option.value}
                              className="py-1.5 text-sm"
                            >
                              {option.label}
                            </SelectItem>
                          ))}
                        </SelectGroup>
                      </SelectContent>
                    </Select>
                  </div>

                  {generateError && (
                    <div
                      role="alert"
                      className="rounded-lg border border-destructive/30 bg-destructive/10 px-3.5 py-2.5 text-xs text-destructive flex items-start gap-2"
                    >
                      <HugeiconsIcon
                        icon={AlertCircleIcon}
                        size={15}
                        strokeWidth={2}
                        className="shrink-0 mt-0.5"
                      />
                      <span>{generateError}</span>
                    </div>
                  )}

                  <div className="pt-1">
                    <Button
                      type="submit"
                      disabled={
                        !testName.trim() || isGenerating || !ollamaReady
                      }
                      className="h-10 px-4 gap-2 bg-[#5B4CE6] text-white hover:bg-[#4C3DD4] font-medium cursor-pointer"
                    >
                      <HugeiconsIcon
                        icon={SparklesIcon}
                        size={16}
                        strokeWidth={2}
                      />
                      {isGenerating
                        ? "Generating 3 options..."
                        : "Generate 3 options"}
                    </Button>
                  </div>
                </form>

                {/* Right column: Generation results */}
                <div className="lg:col-span-7 rounded-xl border border-border/80 bg-muted/30 dark:bg-muted/20 p-4 sm:p-5 flex flex-col gap-3.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="text-sm font-semibold text-foreground">
                      Generation results (3 options)
                    </h3>
                    <div className="flex items-center gap-2">
                      {generatedModel && resultMode === "generated" && (
                        <Badge
                          variant="secondary"
                          className="font-mono text-[11px]"
                        >
                          {generatedModel}
                        </Badge>
                      )}
                      <span className="shrink-0 rounded-md bg-[#F1EEFD] dark:bg-[#5B4CE6]/25 px-2.5 py-1 text-xs font-medium text-[#5B4CE6] dark:text-purple-200">
                        {resultMode === "example"
                          ? "Example result"
                          : "Live Ollama result"}
                      </span>
                    </div>
                  </div>

                  {/* 3 Phonetic spelling options card */}
                  <div className="rounded-xl border bg-card p-4 flex flex-col gap-3">
                    <div className="flex items-center justify-between gap-3">
                      <p className="text-xs font-medium text-muted-foreground">
                        Phonetic spelling options — select one to preview or
                        copy
                      </p>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        disabled={!activePhonetic}
                        onClick={() => void handleCopyPhonetic()}
                        className="h-7 shrink-0 gap-1.5 px-2.5 text-xs font-medium cursor-pointer"
                      >
                        <HugeiconsIcon
                          icon={copiedPhonetic ? Tick02Icon : Copy01Icon}
                          size={13}
                          strokeWidth={2}
                        />
                        {copiedPhonetic ? "Copied" : "Copy selected"}
                      </Button>
                    </div>

                    <div className="flex flex-col gap-2">
                      {phoneticOptions.map((option, index) => {
                        const isSelected = index === selectedOptionIndex
                        return (
                          <button
                            key={`${index}-${option}`}
                            type="button"
                            onClick={() => {
                              stopPlayback(true)
                              setSelectedOptionIndex(index)
                            }}
                            className={cn(
                              "w-full text-left rounded-lg border px-3.5 py-2.5 transition-colors flex items-center justify-between gap-3 cursor-pointer",
                              isSelected
                                ? "border-[#5B4CE6] bg-[#F1EEFD]/60 dark:bg-[#5B4CE6]/15"
                                : "border-border bg-background hover:border-[#5B4CE6]/50 hover:bg-muted/40"
                            )}
                          >
                            <div className="flex items-center gap-2.5 min-w-0">
                              <span
                                className={cn(
                                  "inline-flex size-5 shrink-0 items-center justify-center rounded-full text-[11px] font-semibold",
                                  isSelected
                                    ? "bg-[#5B4CE6] text-white"
                                    : "bg-muted text-muted-foreground"
                                )}
                              >
                                {index + 1}
                              </span>
                              <span className="text-sm sm:text-[15px] tracking-wide text-foreground break-words">
                                {splitPhoneticSegments(option).map(
                                  (seg, sIdx) =>
                                    seg.stressed ? (
                                      <strong
                                        key={sIdx}
                                        className="font-bold text-[#5B4CE6] dark:text-purple-300"
                                      >
                                        {seg.text}
                                      </strong>
                                    ) : (
                                      <span key={sIdx}>{seg.text}</span>
                                    )
                                )}
                              </span>
                            </div>
                            {isSelected && (
                              <HugeiconsIcon
                                icon={CheckmarkCircle02Icon}
                                size={16}
                                strokeWidth={2}
                                className="shrink-0 text-[#5B4CE6]"
                              />
                            )}
                          </button>
                        )
                      })}
                    </div>
                  </div>

                  {/* Voice sample card */}
                  <div className="rounded-xl border bg-card px-4 py-3.5 flex flex-col gap-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-xs text-muted-foreground">
                        Voice sample (Option {selectedOptionIndex + 1})
                      </p>
                      <span className="text-[11px] text-muted-foreground truncate max-w-[60%]">
                        {activePhonetic}
                      </span>
                    </div>
                    <div className="flex items-center gap-3.5">
                      <button
                        type="button"
                        onClick={handleTogglePlayback}
                        aria-label={
                          isPlaying
                            ? "Pause voice sample"
                            : "Play voice sample"
                        }
                        className="size-9 shrink-0 rounded-full bg-[#5B4CE6] hover:bg-[#4C3DD4] text-white flex items-center justify-center transition-colors cursor-pointer"
                      >
                        <HugeiconsIcon
                          icon={isPlaying ? PauseIcon : PlayIcon}
                          size={15}
                          strokeWidth={2.2}
                          className={cn(!isPlaying && "translate-x-[1px]")}
                        />
                      </button>

                      <div
                        role="group"
                        aria-label="Voice sample waveform"
                        className="flex-1 min-w-0 h-8 flex items-center justify-between gap-[2px] sm:gap-[3px]"
                      >
                        {WAVEFORM_BARS.map((level, index) => {
                          const barPosition =
                            (index + 1) / WAVEFORM_BARS.length
                          const isPlayed =
                            playbackProgress > 0 &&
                            barPosition <= playbackProgress
                          const heightPx = Math.max(
                            3,
                            Math.round((level / 100) * 26)
                          )

                          return (
                            <button
                              key={index}
                              type="button"
                              onClick={() => handleSeekWaveform(index)}
                              aria-label={`Seek to ${Math.round(barPosition * 100)}%`}
                              className="flex-1 h-full flex items-center justify-center group cursor-pointer"
                            >
                              <span
                                style={{ height: `${heightPx}px` }}
                                className={cn(
                                  "w-[2.5px] sm:w-[3px] rounded-full transition-colors",
                                  isPlayed
                                    ? "bg-[#5B4CE6]"
                                    : "bg-slate-400/70 group-hover:bg-slate-500 dark:bg-muted-foreground/45 dark:group-hover:bg-muted-foreground/70"
                                )}
                              />
                            </button>
                          )
                        })}
                      </div>

                      <span className="shrink-0 text-xs text-muted-foreground tabular-nums">
                        {formatDuration(elapsedSeconds)} /{" "}
                        {formatDuration(durationSeconds)}
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </section>
        </main>
      </SidebarInset>
    </SidebarProvider>
  )
}
