import { useEffect, useRef, useState } from "react"
import axios from "axios"
import { HugeiconsIcon } from "@hugeicons/react"
import {
  Camera01Icon,
  CheckmarkCircle02Icon,
  Delete02Icon,
  RefreshIcon,
  SparklesIcon,
} from "@hugeicons/core-free-icons"

import { AppSidebar } from "@/components/app-sidebar"
import { SiteHeader } from "@/components/site-header"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { SidebarInset, SidebarProvider } from "@/components/ui/sidebar"
import UploadPhoto from "@/components/ui/uploadPhoto"
import { WebcamCaptureDialog } from "@/components/webcam-capture"
import { useAuth } from "@/context/auth-context"
import { api } from "@/lib/api"
import {
  extractPhoneticError,
  generatePhonetic,
  splitPhoneticSegments,
  type StudentPhoneticRecord,
} from "@/lib/phonetics"
import { cn } from "@/lib/utils"

function getIntakeErrorMessage(error: unknown): string {
  if (axios.isAxiosError(error)) {
    const data = error.response?.data
    if (typeof data === "string" && data.trim()) {
      return data.trim()
    }
    if (data && typeof data === "object") {
      const record = data as Record<string, unknown>
      for (const field of [record.message, record.detail, record.error]) {
        if (typeof field === "string" && field.trim()) {
          return field.trim()
        }
      }
    }
    return error.message || "Failed to submit intake materials."
  }
  return error instanceof Error
    ? error.message
    : "Failed to submit intake materials."
}

export default function Intake() {
  const { studentId: authStudentId, studentName: authStudentName } = useAuth()
  const [cameraOpen, setCameraOpen] = useState(false)
  const [uploadedPhoto, setUploadedPhoto] = useState<File | null>(null)
  const [uploadResetKey, setUploadResetKey] = useState(0)
  const [capturedPhoto, setCapturedPhoto] = useState<File | null>(null)
  const [capturedPreview, setCapturedPreview] = useState<string | null>(null)

  const [legalName, setLegalName] = useState<string>(authStudentName || "")
  const [phoneticSpelling, setPhoneticSpelling] = useState<string>("")
  const [phoneticOptions, setPhoneticOptions] = useState<string[]>([])
  const [savedPhoneticSpelling, setSavedPhoneticSpelling] = useState<string>("")
  const [hasExistingPhoto, setHasExistingPhoto] = useState<boolean>(false)
  const [isGeneratingPhonetic, setIsGeneratingPhonetic] = useState(false)
  const [phoneticModel, setPhoneticModel] = useState<string | null>(null)
  const [phoneticError, setPhoneticError] = useState<string | null>(null)

  const [isSubmitting, setIsSubmitting] = useState(false)
  const [submitStatus, setSubmitStatus] = useState<{
    type: "success" | "error"
    message: string
  } | null>(null)
  const capturedPreviewRef = useRef<string | null>(null)

  useEffect(() => {
    let cancelled = false

    api
      .get<StudentPhoneticRecord>("/api/students/me/intake")
      .then((response) => {
        if (cancelled || !response.data) return
        if (response.data.studentName?.trim()) {
          setLegalName(response.data.studentName.trim())
        }
        const existingPhonetic = response.data.phoneticSpelling?.trim() || ""
        setPhoneticSpelling(existingPhonetic)
        setSavedPhoneticSpelling(existingPhonetic)
        setPhoneticOptions(
          Array.isArray(response.data.phoneticOptions)
            ? response.data.phoneticOptions.filter(Boolean)
            : []
        )
        setHasExistingPhoto(Boolean(response.data.hasReferencePhotos))
      })
      .catch(() => {
        // Fallback silently to auth context values
      })

    return () => {
      cancelled = true
    }
  }, [])

  const handleGeneratePhonetic = async () => {
    const nameToUse = legalName.trim() || authStudentName?.trim() || ""
    if (!nameToUse) {
      setPhoneticError("Unable to determine your legal name. Please sign in again.")
      return
    }

    setIsGeneratingPhonetic(true)
    setPhoneticError(null)
    try {
      const result = await generatePhonetic(nameToUse)
      const options = Array.isArray(result.phoneticOptions)
        ? result.phoneticOptions.filter(Boolean)
        : result.phoneticSpelling
          ? [result.phoneticSpelling]
          : []
      setPhoneticOptions(options)
      setPhoneticSpelling(options[0] || result.phoneticSpelling || "")
      setPhoneticModel(result.model)
    } catch (error) {
      setPhoneticError(
        extractPhoneticError(
          error,
          "Failed to generate phonetic spellings. Make sure Ollama is running."
        )
      )
    } finally {
      setIsGeneratingPhonetic(false)
    }
  }

  const handleSubmit: React.MouseEventHandler<HTMLButtonElement> = async () => {
    const photoToSend = capturedPhoto || uploadedPhoto
    const trimmedPhonetic = phoneticSpelling.trim()
    const studentId = authStudentId || localStorage.getItem("studentId")

    if (!photoToSend && !trimmedPhonetic) {
      setSubmitStatus({
        type: "error",
        message:
          "Please upload a reference photo or enter your phonetic spelling before submitting.",
      })
      return
    }

    if (!studentId) {
      setSubmitStatus({
        type: "error",
        message: "Student ID is missing. Please sign in again.",
      })
      return
    }

    const formData = new FormData()
    if (photoToSend) {
      formData.append("file", photoToSend)
    }
    if (trimmedPhonetic) {
      formData.append("phoneticSpelling", trimmedPhonetic)
    }
    if (phoneticOptions.length > 0) {
      formData.append("phoneticOptions", JSON.stringify(phoneticOptions))
    }
    formData.append("studentId", studentId)

    setIsSubmitting(true)
    setSubmitStatus(null)

    try {
      const response = await api.post("/api/students/intake", formData)
      const successMessage =
        typeof response.data === "string" && response.data.trim()
          ? response.data
          : "Intake materials submitted successfully."
      if (photoToSend) {
        handleRemoveCaptured()
        setUploadedPhoto(null)
        setUploadResetKey((prev) => prev + 1)
        setHasExistingPhoto(true)
      }
      if (trimmedPhonetic) {
        setSavedPhoneticSpelling(trimmedPhonetic)
      }
      setSubmitStatus({ type: "success", message: successMessage })
    } catch (error: unknown) {
      const message = getIntakeErrorMessage(error)
      console.error("Error submitting materials:", message)
      setSubmitStatus({ type: "error", message })
    } finally {
      setIsSubmitting(false)
    }
  }

  const handleWebcamConfirm = (file: File, previewUrl: string) => {
    if (capturedPreviewRef.current) {
      URL.revokeObjectURL(capturedPreviewRef.current)
    }
    capturedPreviewRef.current = previewUrl
    setCapturedPhoto(file)
    setCapturedPreview(previewUrl)
  }

  const handleRemoveCaptured = () => {
    if (capturedPreviewRef.current) {
      URL.revokeObjectURL(capturedPreviewRef.current)
      capturedPreviewRef.current = null
    }
    setCapturedPhoto(null)
    setCapturedPreview(null)
  }

  useEffect(() => {
    return () => {
      if (capturedPreviewRef.current) {
        URL.revokeObjectURL(capturedPreviewRef.current)
        capturedPreviewRef.current = null
      }
    }
  }, [])

  const phoneticPreviewSegments = splitPhoneticSegments(phoneticSpelling.trim())

  return (
    <SidebarProvider>
      <AppSidebar />
      <SidebarInset>
        <SiteHeader
          breadcrumbs={[
            { label: "Student intake" },
            { label: "Intake" },
          ]}
        />
        <main className="flex flex-1 flex-col min-h-[calc(100svh-3.5rem)] lg:h-[calc(100svh-3.5rem)] px-4 sm:px-6 overflow-y-auto">
          {/* Top header container */}
          <div className="shrink-0 lg:flex-[1] w-full min-h-0 flex flex-col sm:flex-row sm:items-center justify-between gap-4 py-4 lg:py-0">
            <div>
              <p className="text-xs font-semibold tracking-wider text-[#663D6A]">
                LET&apos;S GET TO KNOW YOU
              </p>
              <h1 className="text-2xl font-bold py-1">Your Name. Your Moment.</h1>
              <p className="text-sm text-muted-foreground">
                Add your reference photos and tell us how to say your name, just
                right.
              </p>
            </div>
            <div className="shrink-0 self-end sm:self-center">
              <Button
                type="button"
                size="xl"
                aria-label="Submit"
                disabled={isSubmitting}
                onClick={handleSubmit}
                className="bg-[#663DA6] text-white hover:bg-[#55318c]"
              >
                {isSubmitting ? "Submitting..." : "Submit All Materials"}
              </Button>
            </div>
          </div>

          {submitStatus && (
            <div
              role="alert"
              aria-live="polite"
              className={`mb-4 rounded-lg border px-4 py-3 text-sm ${
                submitStatus.type === "success"
                  ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300"
                  : "border-destructive/30 bg-destructive/10 text-destructive"
              }`}
            >
              {submitStatus.message}
            </div>
          )}

          {/* Bottom container: side-by-side on desktop, stacked on mobile/tablet */}
          <div className="flex-1 lg:flex-[3] w-full min-h-0 flex flex-col lg:flex-row gap-6 mb-6">
            {/* Left vertical container */}
            <div className="flex-1 w-full lg:w-1/2 rounded-xl border bg-card p-5 sm:p-6 flex flex-col shadow-xs min-h-0 gap-4">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h2 className="text-lg font-semibold">Reference Photos</h2>
                  <p className="text-sm text-muted-foreground">
                    Upload your photos here.
                  </p>
                </div>
                {hasExistingPhoto && (
                  <Badge
                    variant="secondary"
                    className="gap-1 bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
                  >
                    <HugeiconsIcon
                      icon={CheckmarkCircle02Icon}
                      strokeWidth={2}
                    />
                    On file
                  </Badge>
                )}
              </div>

              <UploadPhoto
                key={uploadResetKey}
                className="mt-1"
                onFileSelect={setUploadedPhoto}
              />

              <div className="w-full rounded-xl border bg-card p-4 flex flex-col gap-3 shadow-xs shrink-0">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="space-y-0.5">
                    <div className="flex items-center gap-2">
                      <h2 className="text-base font-semibold">
                        Take a Picture of Your Face
                      </h2>
                      {capturedPhoto && (
                        <Badge
                          variant="secondary"
                          className="gap-1 bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
                        >
                          <HugeiconsIcon
                            icon={CheckmarkCircle02Icon}
                            strokeWidth={2}
                          />
                          Captured
                        </Badge>
                      )}
                    </div>
                    <p className="text-xs text-muted-foreground">
                      Ensure your face is clearly visible in a bright, plain
                      background.
                    </p>
                  </div>

                  {!capturedPreview && (
                    <Button
                      type="button"
                      size="lg"
                      onClick={() => setCameraOpen(true)}
                      className="bg-[#663DA6] text-white hover:bg-[#55318c]"
                    >
                      <HugeiconsIcon icon={Camera01Icon} strokeWidth={2} />
                      Open Camera
                    </Button>
                  )}
                </div>

                {capturedPreview && capturedPhoto && (
                  <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border bg-muted/30 p-2.5">
                    <div className="flex items-center gap-3 min-w-0">
                      <img
                        src={capturedPreview}
                        alt="Captured face photo"
                        className="size-14 shrink-0 rounded-md border object-cover"
                      />
                      <div className="min-w-0">
                        <p className="truncate text-xs font-medium text-foreground">
                          {capturedPhoto.name}
                        </p>
                        <p className="text-[11px] text-muted-foreground">
                          {(capturedPhoto.size / 1024).toFixed(1)} KB
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => setCameraOpen(true)}
                      >
                        <HugeiconsIcon icon={RefreshIcon} strokeWidth={2} />
                        Retake
                      </Button>
                      <Button
                        type="button"
                        variant="destructive"
                        size="sm"
                        onClick={handleRemoveCaptured}
                      >
                        <HugeiconsIcon icon={Delete02Icon} strokeWidth={2} />
                        Remove
                      </Button>
                    </div>
                  </div>
                )}

                <WebcamCaptureDialog
                  open={cameraOpen}
                  onOpenChange={setCameraOpen}
                  onConfirm={handleWebcamConfirm}
                  title="Take a Picture of Your Face"
                  description="Ensure your face is clearly visible in a bright, plain background."
                />
              </div>
            </div>

            {/* Right vertical container */}
            <div className="flex-1 w-full lg:w-1/2 rounded-xl border bg-card p-5 sm:p-6 flex flex-col shadow-xs min-h-0 gap-4 overflow-y-auto">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h2 className="text-lg font-semibold">Name Pronunciation</h2>
                  <p className="text-sm text-muted-foreground">
                    Generate 3 phonetic spelling options from your graduate
                    name, choose the closest one, or edit it directly.
                  </p>
                </div>
                {savedPhoneticSpelling && (
                  <Badge
                    variant="secondary"
                    className="gap-1 shrink-0 bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
                  >
                    <HugeiconsIcon
                      icon={CheckmarkCircle02Icon}
                      strokeWidth={2}
                    />
                    Saved
                  </Badge>
                )}
              </div>

              <div className="rounded-lg border bg-muted/30 px-4 py-3 flex flex-wrap items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
                    Graduate Name
                  </p>
                  <p className="text-sm font-semibold text-foreground truncate">
                    {legalName || "Not available"}
                  </p>
                </div>
                <Button
                  type="button"
                  size="lg"
                  disabled={isGeneratingPhonetic || !legalName.trim()}
                  onClick={() => void handleGeneratePhonetic()}
                  className="bg-[#663DA6] text-white hover:bg-[#55318c] cursor-pointer"
                >
                  <HugeiconsIcon icon={SparklesIcon} strokeWidth={2} />
                  {isGeneratingPhonetic ? "Generating 3 options..." : "Generate 3 Options"}
                </Button>
              </div>

              {phoneticError && (
                <div
                  role="alert"
                  className="rounded-lg border border-destructive/30 bg-destructive/10 px-3.5 py-2.5 text-xs text-destructive"
                >
                  {phoneticError}
                </div>
              )}

              {phoneticOptions.length > 0 && (
                <div className="flex flex-col gap-2">
                  <div className="flex items-center justify-between gap-2">
                    <Label className="text-xs font-medium text-muted-foreground">
                      Choose from {phoneticOptions.length} Generated Options
                    </Label>
                    {phoneticModel && (
                      <span className="text-[11px] text-muted-foreground">
                        Model: {phoneticModel}
                      </span>
                    )}
                  </div>
                  <div className="flex flex-col gap-2">
                    {phoneticOptions.map((option, index) => {
                      const isSelected = phoneticSpelling.trim() === option
                      return (
                        <button
                          key={`${index}-${option}`}
                          type="button"
                          onClick={() => setPhoneticSpelling(option)}
                          className={cn(
                            "w-full text-left rounded-lg border px-3.5 py-2.5 transition-colors flex items-center justify-between gap-3 cursor-pointer",
                            isSelected
                              ? "border-[#663DA6] bg-[#663DA6]/10"
                              : "border-border bg-background hover:border-[#663DA6]/50 hover:bg-muted/40"
                          )}
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            <span
                              className={cn(
                                "inline-flex size-5 shrink-0 items-center justify-center rounded-full text-[11px] font-semibold",
                                isSelected
                                  ? "bg-[#663DA6] text-white"
                                  : "bg-muted text-muted-foreground"
                              )}
                            >
                              {index + 1}
                            </span>
                            <span className="text-sm text-foreground break-words">
                              {splitPhoneticSegments(option).map((seg, sIdx) =>
                                seg.stressed ? (
                                  <strong
                                    key={sIdx}
                                    className="font-semibold text-[#663DA6] dark:text-purple-300"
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
                              className="shrink-0 text-[#663DA6]"
                            />
                          )}
                        </button>
                      )
                    })}
                  </div>
                </div>
              )}

              <div className="flex flex-col gap-1.5">
                <Label
                  htmlFor="phonetic-spelling-input"
                  className="text-xs font-medium text-muted-foreground"
                >
                  Selected Phonetic Spelling
                </Label>
                <Input
                  id="phonetic-spelling-input"
                  type="text"
                  value={phoneticSpelling}
                  onChange={(e) => setPhoneticSpelling(e.target.value)}
                  placeholder="e.g. NOO-rool AYN BIN-tee moh-HAM-mad FOW-zee"
                  className="h-10 bg-background px-3 text-sm font-medium"
                />
                <p className="text-xs text-muted-foreground">
                  Use hyphens between syllables and CAPITALIZE stressed
                  syllables. Click &ldquo;Submit All Materials&rdquo; above to
                  save.
                </p>
              </div>

              <div className="rounded-xl border border-[#663DA6]/20 bg-[#663DA6]/5 p-4 mt-auto">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-[#663DA6] mb-1.5">
                  Stage Announcer Preview
                </p>
                {phoneticPreviewSegments.length > 0 ? (
                  <p className="text-base tracking-wide text-foreground/85 leading-relaxed">
                    {phoneticPreviewSegments.map((segment, index) =>
                      segment.stressed ? (
                        <strong
                          key={index}
                          className="font-bold text-[#663DA6] dark:text-purple-300"
                        >
                          {segment.text}
                        </strong>
                      ) : (
                        <span key={index}>{segment.text}</span>
                      )
                    )}
                  </p>
                ) : (
                  <p className="text-sm text-muted-foreground italic">
                    Click &ldquo;Generate 3 Options&rdquo; or type a phonetic
                    spelling above to preview stressed syllables.
                  </p>
                )}
              </div>
            </div>
          </div>
        </main>
      </SidebarInset>
    </SidebarProvider>
  )
}
