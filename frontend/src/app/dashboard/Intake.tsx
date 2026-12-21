import { useEffect, useRef, useState } from "react"
import axios from "axios"
import { HugeiconsIcon } from "@hugeicons/react"
import {
  Camera01Icon,
  CheckmarkCircle02Icon,
  Delete02Icon,
  RefreshIcon,
} from "@hugeicons/core-free-icons"

import { AppSidebar } from "@/components/app-sidebar"
import { SiteHeader } from "@/components/site-header"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { SidebarInset, SidebarProvider } from "@/components/ui/sidebar"
import UploadPhoto from "@/components/ui/uploadPhoto"
import { WebcamCaptureDialog } from "@/components/webcam-capture"
import { useAuth } from "@/context/auth-context"
import { api } from "@/lib/api"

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
  const { studentId: authStudentId } = useAuth()
  const [cameraOpen, setCameraOpen] = useState(false)
  const [uploadedPhoto, setUploadedPhoto] = useState<File | null>(null)
  const [uploadResetKey, setUploadResetKey] = useState(0)
  const [capturedPhoto, setCapturedPhoto] = useState<File | null>(null)
  const [capturedPreview, setCapturedPreview] = useState<string | null>(null)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [submitStatus, setSubmitStatus] = useState<{
    type: "success" | "error"
    message: string
  } | null>(null)
  const capturedPreviewRef = useRef<string | null>(null)

  const handleSubmit: React.MouseEventHandler<HTMLButtonElement> = async () => {
    const photoToSend = capturedPhoto || uploadedPhoto
    const studentId = authStudentId || localStorage.getItem("studentId")

    if (!photoToSend) {
      setSubmitStatus({
        type: "error",
        message: "Please upload or capture a reference photo before submitting.",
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
    formData.append("file", photoToSend)
    formData.append("studentId", studentId)

    setIsSubmitting(true)
    setSubmitStatus(null)

    try {
      const response = await api.post("/api/students/intake", formData)
      const successMessage =
        typeof response.data === "string" && response.data.trim()
          ? response.data
          : "Reference photo submitted successfully."
      handleRemoveCaptured()
      setUploadedPhoto(null)
      setUploadResetKey((prev) => prev + 1)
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
              <div>
                <h2 className="text-lg font-semibold">Reference Photos</h2>
                <p className="text-sm text-muted-foreground">
                  Upload your photos here.
                </p>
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
            <div className="flex-1 w-full lg:w-1/2 rounded-xl border bg-card p-5 sm:p-6 flex flex-col shadow-xs min-h-0">
              <h2 className="text-lg font-semibold">Name Pronunciation</h2>
              <p className="text-sm text-muted-foreground">
                Record or specify your pronunciation.
              </p>
            </div>
          </div>
        </main>
      </SidebarInset>
    </SidebarProvider>
  )
}
