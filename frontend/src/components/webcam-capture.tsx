import * as React from "react"
import { useCallback, useEffect, useRef, useState } from "react"
import { cn } from "cn"
import { HugeiconsIcon } from "@hugeicons/react"
import {
  AlertCircleIcon,
  Camera01Icon,
  CameraOff01Icon,
  Cancel01Icon,
  CheckmarkCircle02Icon,
  Delete02Icon,
  Download01Icon,
  FlipHorizontalIcon,
  RefreshIcon,
  SwitchCameraIcon,
  Timer01Icon,
  Video01Icon,
} from "@hugeicons/core-free-icons"

import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"

export type WebcamStatus =
  | "idle"
  | "requesting"
  | "streaming"
  | "captured"
  | "error"

export type ImageFormat = "image/jpeg" | "image/png" | "image/webp"

export type AspectRatioPreset = "video" | "square" | "portrait"

export interface CapturedPhotoMeta {
  width: number
  height: number
  sizeBytes: number
  mimeType: ImageFormat
  fileName: string
}

export interface WebcamCaptureProps {
  /** Called whenever a photo is captured or cleared (null). */
  onCapture?: (file: File | null, previewUrl: string | null) => void
  /** Optional explicit confirmation callback when the user clicks "Use Photo". */
  onConfirm?: (file: File, previewUrl: string) => void
  /** Called when camera initialization or capture encounters an error. */
  onError?: (error: Error) => void
  /** Optional card title displayed in the header. */
  title?: string
  /** Optional guidance text displayed below the title. */
  description?: string
  /** Output image MIME type. Defaults to "image/jpeg". */
  imageFormat?: ImageFormat
  /** Compression quality (0 to 1) for JPEG/WEBP output. Defaults to 0.92. */
  imageQuality?: number
  /** Viewport aspect ratio preset. Defaults to "video" (16:9). */
  aspectRatio?: AspectRatioPreset
  /** Whether to show the face alignment guide overlay by default. Defaults to true. */
  showFaceGuide?: boolean
  /** Whether to horizontally mirror the webcam preview and capture. Defaults to true. */
  defaultMirrored?: boolean
  /** Automatically request camera permission on mount. Defaults to false. */
  autoStart?: boolean
  /** Optional maximum output width in pixels while preserving aspect ratio. */
  maxWidth?: number
  /** Optional label for the confirm button when `onConfirm` is provided. */
  confirmLabel?: string
  /** Additional classes applied to the root container. */
  className?: string
}

export interface WebcamCaptureDialogProps
  extends Omit<WebcamCaptureProps, "autoStart" | "onConfirm"> {
  /** Controlled open state. */
  open?: boolean
  /** Controlled open change handler. */
  onOpenChange?: (open: boolean) => void
  /** Called when user confirms the captured photo inside the dialog. */
  onConfirm?: (file: File, previewUrl: string) => void
  /** Custom trigger element rendered inside DialogTrigger. */
  trigger?: React.ReactElement
  /** Automatically start camera when dialog opens. Defaults to true. */
  autoStartOnOpen?: boolean
}

interface CameraDevice {
  deviceId: string
  label: string
}

const ASPECT_RATIO_CLASSES: Record<AspectRatioPreset, string> = {
  video: "aspect-video",
  square: "aspect-square",
  portrait: "aspect-[3/4]",
}

const FORMAT_EXTENSIONS: Record<ImageFormat, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
}

const COUNTDOWN_OPTIONS = [0, 3, 5] as const
type CountdownDuration = (typeof COUNTDOWN_OPTIONS)[number]

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`
  const kb = bytes / 1024
  if (kb < 1024) return `${kb.toFixed(1)} KB`
  return `${(kb / 1024).toFixed(2)} MB`
}

function getFriendlyCameraError(err: unknown): {
  message: string
  error: Error
} {
  const normalized =
    err instanceof Error ? err : new Error("Unable to access the camera.")
  const name = err instanceof DOMException ? err.name : normalized.name

  switch (name) {
    case "NotAllowedError":
    case "PermissionDeniedError":
      return {
        message:
          "Camera permission was denied. Allow camera access in your browser settings and try again.",
        error: normalized,
      }
    case "NotFoundError":
    case "DevicesNotFoundError":
      return {
        message:
          "No camera was detected on this device. Connect a webcam and retry.",
        error: normalized,
      }
    case "NotReadableError":
    case "TrackStartError":
      return {
        message:
          "Your camera is currently in use by another application or browser tab.",
        error: normalized,
      }
    case "OverconstrainedError":
      return {
        message:
          "The selected camera does not support the requested resolution settings.",
        error: normalized,
      }
    case "SecurityError":
      return {
        message:
          "Camera access requires a secure HTTPS connection (or localhost).",
        error: normalized,
      }
    default:
      return {
        message:
          normalized.message ||
          "Could not start the webcam. Check your device and try again.",
        error: normalized,
      }
  }
}

/**
 * Reusable webcam picture-taker component with live preview, camera switching,
 * mirror toggle, countdown timer, face framing guide, and high-res capture.
 */
export function WebcamCapture({
  onCapture,
  onConfirm,
  onError,
  title = "Camera Capture",
  description = "Position your face clearly inside the frame in good lighting.",
  imageFormat = "image/jpeg",
  imageQuality = 0.92,
  aspectRatio = "video",
  showFaceGuide: initialFaceGuide = true,
  defaultMirrored = true,
  autoStart = false,
  maxWidth = 1920,
  confirmLabel = "Use Photo",
  className,
}: WebcamCaptureProps) {
  const videoRef = useRef<HTMLVideoElement | null>(null)
  const streamRef = useRef<MediaStream | null>(null)
  const previewUrlRef = useRef<string | null>(null)
  const countdownTimerRef = useRef<ReturnType<typeof setInterval> | null>(null)
  const flashTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const requestIdRef = useRef(0)

  const [status, setStatus] = useState<WebcamStatus>("idle")
  const [errorMessage, setErrorMessage] = useState<string | null>(null)
  const [devices, setDevices] = useState<CameraDevice[]>([])
  const [selectedDeviceId, setSelectedDeviceId] = useState<string>("")
  const [isMirrored, setIsMirrored] = useState(defaultMirrored)
  const [faceGuideVisible, setFaceGuideVisible] = useState(initialFaceGuide)
  const [countdownSetting, setCountdownSetting] =
    useState<CountdownDuration>(0)
  const [countdownRemaining, setCountdownRemaining] = useState<number | null>(
    null
  )
  const [isFlashing, setIsFlashing] = useState(false)
  const [capturedFile, setCapturedFile] = useState<File | null>(null)
  const [previewUrl, setPreviewUrl] = useState<string | null>(null)
  const [photoMeta, setPhotoMeta] = useState<CapturedPhotoMeta | null>(null)
  const [isConfirmed, setIsConfirmed] = useState(false)

  const clearCountdown = useCallback(() => {
    if (countdownTimerRef.current) {
      clearInterval(countdownTimerRef.current)
      countdownTimerRef.current = null
    }
    setCountdownRemaining(null)
  }, [])

  const stopStream = useCallback(() => {
    if (streamRef.current) {
      for (const track of streamRef.current.getTracks()) {
        track.stop()
      }
      streamRef.current = null
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null
    }
  }, [])

  const revokePreview = useCallback(() => {
    if (previewUrlRef.current) {
      URL.revokeObjectURL(previewUrlRef.current)
      previewUrlRef.current = null
    }
  }, [])

  const refreshDevices = useCallback(async (): Promise<CameraDevice[]> => {
    if (
      typeof navigator === "undefined" ||
      !navigator.mediaDevices?.enumerateDevices
    ) {
      return []
    }
    try {
      const allDevices = await navigator.mediaDevices.enumerateDevices()
      const videoDevices = allDevices
        .filter((d) => d.kind === "videoinput")
        .map((d, index) => ({
          deviceId: d.deviceId,
          label: d.label?.trim() || `Camera ${index + 1}`,
        }))
      setDevices(videoDevices)
      return videoDevices
    } catch {
      return []
    }
  }, [])

  const startCamera = useCallback(
    async (overrideDeviceId?: string) => {
      if (
        typeof navigator === "undefined" ||
        !navigator.mediaDevices?.getUserMedia
      ) {
        const err = new Error(
          "Webcam API is unavailable in this browser or insecure context."
        )
        setStatus("error")
        setErrorMessage(err.message)
        onError?.(err)
        return
      }

      const currentRequestId = ++requestIdRef.current
      clearCountdown()
      stopStream()
      setErrorMessage(null)
      setStatus("requesting")

      const targetDeviceId = overrideDeviceId ?? selectedDeviceId

      const videoConstraints: MediaTrackConstraints = targetDeviceId
        ? {
            deviceId: { exact: targetDeviceId },
            width: { ideal: 1280 },
            height: { ideal: 720 },
          }
        : {
            facingMode: "user",
            width: { ideal: 1280 },
            height: { ideal: 720 },
          }

      try {
        const mediaStream = await navigator.mediaDevices.getUserMedia({
          video: videoConstraints,
          audio: false,
        })

        // Guard against stale async resolution if user cancelled or restarted
        if (currentRequestId !== requestIdRef.current) {
          for (const track of mediaStream.getTracks()) {
            track.stop()
          }
          return
        }

        streamRef.current = mediaStream
        if (videoRef.current) {
          videoRef.current.srcObject = mediaStream
          try {
            await videoRef.current.play()
          } catch {
            // Autoplay with muted+playsInline may already be playing
          }
        }

        const activeTrack = mediaStream.getVideoTracks()[0]
        const activeDeviceId = activeTrack?.getSettings()?.deviceId
        const available = await refreshDevices()

        if (activeDeviceId) {
          setSelectedDeviceId(activeDeviceId)
        } else if (!targetDeviceId && available[0]?.deviceId) {
          setSelectedDeviceId(available[0].deviceId)
        }

        setStatus("streaming")
      } catch (err) {
        if (currentRequestId !== requestIdRef.current) return
        const { message, error } = getFriendlyCameraError(err)
        setStatus("error")
        setErrorMessage(message)
        onError?.(error)
      }
    },
    [clearCountdown, onError, refreshDevices, selectedDeviceId, stopStream]
  )

  const closeCamera = useCallback(() => {
    requestIdRef.current += 1
    clearCountdown()
    stopStream()
    setErrorMessage(null)
    setStatus(capturedFile ? "captured" : "idle")
  }, [capturedFile, clearCountdown, stopStream])

  const captureFrame = useCallback(() => {
    const video = videoRef.current
    if (!video || video.readyState < HTMLMediaElement.HAVE_CURRENT_DATA) {
      return
    }

    const sourceWidth = video.videoWidth
    const sourceHeight = video.videoHeight
    if (!sourceWidth || !sourceHeight) return

    const scale =
      maxWidth > 0 && sourceWidth > maxWidth ? maxWidth / sourceWidth : 1
    const targetWidth = Math.round(sourceWidth * scale)
    const targetHeight = Math.round(sourceHeight * scale)

    const canvas = document.createElement("canvas")
    canvas.width = targetWidth
    canvas.height = targetHeight
    const ctx = canvas.getContext("2d")
    if (!ctx) return

    ctx.save()
    if (isMirrored) {
      ctx.translate(targetWidth, 0)
      ctx.scale(-1, 1)
    }
    ctx.drawImage(video, 0, 0, targetWidth, targetHeight)
    ctx.restore()

    // Trigger subtle shutter flash feedback
    setIsFlashing(true)
    if (flashTimeoutRef.current) clearTimeout(flashTimeoutRef.current)
    flashTimeoutRef.current = setTimeout(() => setIsFlashing(false), 180)

    const ext = FORMAT_EXTENSIONS[imageFormat]
    const timestamp = new Date()
      .toISOString()
      .replace(/[:.]/g, "-")
      .slice(0, 19)
    const fileName = `webcam-photo-${timestamp}.${ext}`

    canvas.toBlob(
      (blob) => {
        if (!blob) {
          const err = new Error("Failed to encode captured frame.")
          setStatus("error")
          setErrorMessage(err.message)
          onError?.(err)
          return
        }

        const file = new File([blob], fileName, {
          type: imageFormat,
          lastModified: Date.now(),
        })
        const nextUrl = URL.createObjectURL(blob)

        revokePreview()
        previewUrlRef.current = nextUrl
        stopStream()

        setCapturedFile(file)
        setPreviewUrl(nextUrl)
        setIsConfirmed(false)
        setPhotoMeta({
          width: targetWidth,
          height: targetHeight,
          sizeBytes: blob.size,
          mimeType: imageFormat,
          fileName,
        })
        setStatus("captured")
        onCapture?.(file, nextUrl)
      },
      imageFormat,
      imageFormat === "image/png" ? undefined : imageQuality
    )
  }, [
    imageFormat,
    imageQuality,
    isMirrored,
    maxWidth,
    onCapture,
    onError,
    revokePreview,
    stopStream,
  ])

  const handleCaptureClick = useCallback(() => {
    if (status !== "streaming") return

    if (countdownRemaining !== null) {
      clearCountdown()
      return
    }

    if (countdownSetting === 0) {
      captureFrame()
      return
    }

    let remaining = countdownSetting
    setCountdownRemaining(remaining)

    countdownTimerRef.current = setInterval(() => {
      remaining -= 1
      if (remaining <= 0) {
        clearCountdown()
        captureFrame()
      } else {
        setCountdownRemaining(remaining)
      }
    }, 1000)
  }, [
    captureFrame,
    clearCountdown,
    countdownRemaining,
    countdownSetting,
    status,
  ])

  const handleRetake = useCallback(() => {
    revokePreview()
    setCapturedFile(null)
    setPreviewUrl(null)
    setPhotoMeta(null)
    setIsConfirmed(false)
    onCapture?.(null, null)
    void startCamera()
  }, [onCapture, revokePreview, startCamera])

  const handleClear = useCallback(() => {
    clearCountdown()
    stopStream()
    revokePreview()
    setCapturedFile(null)
    setPreviewUrl(null)
    setPhotoMeta(null)
    setIsConfirmed(false)
    setErrorMessage(null)
    setStatus("idle")
    onCapture?.(null, null)
  }, [clearCountdown, onCapture, revokePreview, stopStream])

  const handleDownload = useCallback(() => {
    if (!previewUrl || !photoMeta) return
    const link = document.createElement("a")
    link.href = previewUrl
    link.download = photoMeta.fileName
    document.body.appendChild(link)
    link.click()
    link.remove()
  }, [photoMeta, previewUrl])

  const handleConfirm = useCallback(() => {
    if (!capturedFile) return
    setIsConfirmed(true)
    // Hand off an independent Object URL so unmounting this component (e.g. closing a dialog)
    // does not revoke the URL held by the parent consumer.
    const confirmedUrl = URL.createObjectURL(capturedFile)
    onConfirm?.(capturedFile, confirmedUrl)
  }, [capturedFile, onConfirm])

  const handleDeviceChange = useCallback(
    (nextDeviceId: string | null) => {
      if (!nextDeviceId) return
      setSelectedDeviceId(nextDeviceId)
      if (status === "streaming" || status === "requesting") {
        void startCamera(nextDeviceId)
      }
    },
    [startCamera, status]
  )

  const handleCycleCamera = useCallback(() => {
    if (devices.length < 2) return
    const currentIndex = devices.findIndex(
      (d) => d.deviceId === selectedDeviceId
    )
    const nextDevice = devices[(currentIndex + 1) % devices.length]
    if (nextDevice) {
      handleDeviceChange(nextDevice.deviceId)
    }
  }, [devices, handleDeviceChange, selectedDeviceId])

  const cycleCountdown = useCallback(() => {
    setCountdownSetting((prev) => {
      const idx = COUNTDOWN_OPTIONS.indexOf(prev)
      return COUNTDOWN_OPTIONS[(idx + 1) % COUNTDOWN_OPTIONS.length]
    })
  }, [])

  // Subscribe to media device changes & optionally auto-start
  useEffect(() => {
    if (autoStart) {
      queueMicrotask(() => {
        void startCamera()
      })
    } else {
      queueMicrotask(() => {
        void refreshDevices()
      })
    }

    const mediaDevices =
      typeof navigator !== "undefined" ? navigator.mediaDevices : undefined
    const onDeviceChange = () => {
      void refreshDevices()
    }
    mediaDevices?.addEventListener?.("devicechange", onDeviceChange)

    return () => {
      mediaDevices?.removeEventListener?.("devicechange", onDeviceChange)
      requestIdRef.current += 1
      if (countdownTimerRef.current) clearInterval(countdownTimerRef.current)
      if (flashTimeoutRef.current) clearTimeout(flashTimeoutRef.current)
      if (streamRef.current) {
        for (const track of streamRef.current.getTracks()) {
          track.stop()
        }
        streamRef.current = null
      }
      if (previewUrlRef.current) {
        URL.revokeObjectURL(previewUrlRef.current)
        previewUrlRef.current = null
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const isStreaming = status === "streaming"
  const isRequesting = status === "requesting"
  const isCaptured = status === "captured" && Boolean(previewUrl)
  const isError = status === "error"
  const isIdle = status === "idle"

  return (
    <div
      className={cn(
        "flex w-full flex-col gap-3 rounded-xl border bg-card p-4 text-card-foreground shadow-xs",
        className
      )}
    >
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="space-y-0.5">
          <div className="flex items-center gap-2">
            <h3 className="text-sm font-semibold sm:text-base">{title}</h3>
            {isStreaming && (
              <Badge
                variant="secondary"
                className="gap-1.5 bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
              >
                <span className="relative flex size-1.5">
                  <span className="absolute inline-flex size-full animate-ping rounded-full bg-emerald-500 opacity-75" />
                  <span className="relative inline-flex size-1.5 rounded-full bg-emerald-500" />
                </span>
                Live
              </Badge>
            )}
            {isCaptured && isConfirmed && (
              <Badge
                variant="secondary"
                className="gap-1 bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
              >
                <HugeiconsIcon icon={CheckmarkCircle02Icon} strokeWidth={2} />
                Ready
              </Badge>
            )}
          </div>
          {description && (
            <p className="text-xs text-muted-foreground">{description}</p>
          )}
        </div>
      </div>

      {/* Viewport */}
      <div
        className={cn(
          "relative w-full overflow-hidden rounded-lg border bg-muted/40",
          ASPECT_RATIO_CLASSES[aspectRatio]
        )}
      >
        {/* Live video element stays mounted so srcObject attaches immediately */}
        <video
          ref={videoRef}
          autoPlay
          playsInline
          muted
          className={cn(
            "h-full w-full object-cover transition-transform duration-200",
            isMirrored && "-scale-x-100",
            isStreaming ? "block" : "hidden"
          )}
        />

        {/* Captured photo preview */}
        {isCaptured && previewUrl && (
          <img
            src={previewUrl}
            alt="Captured webcam photo"
            className="h-full w-full object-cover"
          />
        )}

        {/* Face Alignment Guide Overlay */}
        {isStreaming && faceGuideVisible && (
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 flex items-center justify-center"
          >
            <div className="relative h-[74%] w-[46%] max-w-[230px] min-w-[140px] rounded-[50%] border-2 border-dashed border-white/75 shadow-[0_0_0_9999px_rgba(0,0,0,0.28)]" />
            <span className="absolute bottom-3 rounded-full bg-black/60 px-2.5 py-0.5 text-[11px] font-medium text-white backdrop-blur-xs">
              Align your face inside the oval
            </span>
          </div>
        )}

        {/* Countdown Overlay */}
        {isStreaming && countdownRemaining !== null && (
          <div
            aria-live="assertive"
            className="absolute inset-0 z-20 flex flex-col items-center justify-center bg-black/35 backdrop-blur-[1px]"
          >
            <span className="flex size-20 items-center justify-center rounded-full bg-black/70 text-4xl font-bold text-white ring-2 ring-white/40 tabular-nums">
              {countdownRemaining}
            </span>
            <span className="mt-2 text-xs font-medium text-white/90">
              Hold still...
            </span>
          </div>
        )}

        {/* Shutter Flash Overlay */}
        {isFlashing && (
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 z-30 bg-white/85 transition-opacity duration-150"
          />
        )}

        {/* Streaming Top Toolbar Overlay */}
        {isStreaming && (
          <div className="absolute top-2.5 right-2.5 left-2.5 z-10 flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5">
              <Button
                type="button"
                variant="secondary"
                size="xs"
                onClick={() => setIsMirrored((prev) => !prev)}
                className="bg-black/60 text-white hover:bg-black/75"
                title={isMirrored ? "Disable mirror" : "Enable mirror"}
              >
                <HugeiconsIcon icon={FlipHorizontalIcon} strokeWidth={2} />
                <span>{isMirrored ? "Mirrored" : "Normal"}</span>
              </Button>

              <Button
                type="button"
                variant="secondary"
                size="xs"
                onClick={cycleCountdown}
                className="bg-black/60 text-white hover:bg-black/75"
                title="Cycle self-timer"
              >
                <HugeiconsIcon icon={Timer01Icon} strokeWidth={2} />
                <span>
                  {countdownSetting === 0 ? "Timer Off" : `${countdownSetting}s`}
                </span>
              </Button>

              <Button
                type="button"
                variant="secondary"
                size="xs"
                onClick={() => setFaceGuideVisible((prev) => !prev)}
                className="hidden bg-black/60 text-white hover:bg-black/75 sm:inline-flex"
              >
                <span>{faceGuideVisible ? "Hide Guide" : "Show Guide"}</span>
              </Button>
            </div>

            <div className="flex items-center gap-1.5">
              {devices.length > 1 && (
                <Button
                  type="button"
                  variant="secondary"
                  size="icon-xs"
                  onClick={handleCycleCamera}
                  className="bg-black/60 text-white hover:bg-black/75"
                  aria-label="Switch camera"
                  title="Switch camera"
                >
                  <HugeiconsIcon icon={SwitchCameraIcon} strokeWidth={2} />
                </Button>
              )}
              <Button
                type="button"
                variant="secondary"
                size="icon-xs"
                onClick={closeCamera}
                className="bg-black/60 text-white hover:bg-black/75"
                aria-label="Close camera"
                title="Turn off camera"
              >
                <HugeiconsIcon icon={Cancel01Icon} strokeWidth={2} />
              </Button>
            </div>
          </div>
        )}

        {/* Idle State */}
        {isIdle && (
          <div className="flex h-full w-full flex-col items-center justify-center gap-3 p-6 text-center">
            <div className="flex size-12 items-center justify-center rounded-full bg-[#BFAAD9]/40 text-[#663DA6] dark:bg-primary/15 dark:text-primary">
              <HugeiconsIcon
                icon={Video01Icon}
                strokeWidth={1.8}
                className="size-6"
              />
            </div>
            <div className="space-y-1">
              <p className="text-sm font-medium text-foreground">
                Ready to take a photo
              </p>
              <p className="max-w-xs text-xs text-muted-foreground">
                Enable your webcam to preview the live feed and capture a clear
                picture.
              </p>
            </div>
            <Button
              type="button"
              onClick={() => void startCamera()}
              className="mt-1 bg-[#663DA6] text-white hover:bg-[#55318c]"
            >
              <HugeiconsIcon icon={Camera01Icon} strokeWidth={2} />
              Open Camera
            </Button>
          </div>
        )}

        {/* Requesting Permission State */}
        {isRequesting && (
          <div className="flex h-full w-full flex-col items-center justify-center gap-2.5 p-6 text-center">
            <div className="size-8 animate-spin rounded-full border-2 border-[#663DA6] border-t-transparent" />
            <p className="text-xs font-medium text-foreground">
              Starting camera...
            </p>
            <p className="text-[11px] text-muted-foreground">
              Please allow camera access if prompted by your browser.
            </p>
          </div>
        )}

        {/* Error State */}
        {isError && (
          <div className="flex h-full w-full flex-col items-center justify-center gap-3 p-6 text-center">
            <div className="flex size-11 items-center justify-center rounded-full bg-destructive/15 text-destructive">
              <HugeiconsIcon
                icon={
                  errorMessage?.includes("No camera")
                    ? CameraOff01Icon
                    : AlertCircleIcon
                }
                strokeWidth={2}
                className="size-5"
              />
            </div>
            <div className="space-y-1">
              <p className="text-sm font-medium text-foreground">
                Camera unavailable
              </p>
              <p className="max-w-sm text-xs text-muted-foreground">
                {errorMessage}
              </p>
            </div>
            <div className="flex items-center gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => void startCamera()}
              >
                <HugeiconsIcon icon={RefreshIcon} strokeWidth={2} />
                Try Again
              </Button>
              {capturedFile && (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => setStatus("captured")}
                >
                  Back to Photo
                </Button>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Footer Action Bar */}
      {isStreaming && (
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-[11px] text-muted-foreground">
            {countdownSetting > 0
              ? `${countdownSetting}s timer active`
              : "Click Capture when your face is centered"}
          </span>
          <div className="flex items-center gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={closeCamera}
            >
              Cancel
            </Button>
            <Button
              type="button"
              size="lg"
              onClick={handleCaptureClick}
              className="bg-[#663DA6] text-white hover:bg-[#55318c]"
            >
              <HugeiconsIcon icon={Camera01Icon} strokeWidth={2} />
              {countdownRemaining !== null
                ? `Cancel (${countdownRemaining}s)`
                : countdownSetting > 0
                  ? `Capture (${countdownSetting}s)`
                  : "Capture Photo"}
            </Button>
          </div>
        </div>
      )}

      {isCaptured && photoMeta && (
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-muted-foreground">
            <span className="font-medium text-foreground">
              {photoMeta.width} x {photoMeta.height}px
            </span>
            <span>•</span>
            <span>{formatBytes(photoMeta.sizeBytes)}</span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={handleRetake}
            >
              <HugeiconsIcon icon={RefreshIcon} strokeWidth={2} />
              Retake
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={handleDownload}
            >
              <HugeiconsIcon icon={Download01Icon} strokeWidth={2} />
              Download
            </Button>
            <Button
              type="button"
              variant="destructive"
              size="sm"
              onClick={handleClear}
            >
              <HugeiconsIcon icon={Delete02Icon} strokeWidth={2} />
              Remove
            </Button>
            {onConfirm && (
              <Button
                type="button"
                size="sm"
                onClick={handleConfirm}
                className="bg-[#663DA6] text-white hover:bg-[#55318c]"
              >
                <HugeiconsIcon icon={CheckmarkCircle02Icon} strokeWidth={2} />
                {confirmLabel}
              </Button>
            )}
          </div>
        </div>
      )}
    </div>
  )
}

/**
 * Dialog-wrapped webcam picture taker for compact layouts where the camera
 * opens in a focused modal studio.
 */
export function WebcamCaptureDialog({
  open: controlledOpen,
  onOpenChange,
  onConfirm,
  onCapture,
  trigger,
  autoStartOnOpen = true,
  title = "Take a Picture of Your Face",
  description = "Ensure your face is clearly visible in a bright, plain background.",
  ...webcamProps
}: WebcamCaptureDialogProps) {
  const [uncontrolledOpen, setUncontrolledOpen] = useState(false)
  const isOpen = controlledOpen ?? uncontrolledOpen

  const handleOpenChange = (nextOpen: boolean) => {
    if (controlledOpen === undefined) {
      setUncontrolledOpen(nextOpen)
    }
    onOpenChange?.(nextOpen)
  }

  const handleConfirm = (file: File, previewUrl: string) => {
    onConfirm?.(file, previewUrl)
    handleOpenChange(false)
  }

  return (
    <Dialog open={isOpen} onOpenChange={handleOpenChange}>
      {trigger && <DialogTrigger render={trigger} />}
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>{description}</DialogDescription>
        </DialogHeader>
        {isOpen && (
          <WebcamCapture
            {...webcamProps}
            title="Live Camera"
            description={undefined}
            autoStart={autoStartOnOpen}
            onCapture={onCapture}
            onConfirm={handleConfirm}
            className="border-0 p-0 shadow-none"
          />
        )}
      </DialogContent>
    </Dialog>
  )
}

export default WebcamCapture
