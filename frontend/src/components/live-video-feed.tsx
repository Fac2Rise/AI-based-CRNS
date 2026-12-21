import { useEffect, useState } from "react"
import { HugeiconsIcon } from "@hugeicons/react"
import { RefreshIcon, Video01Icon } from "@hugeicons/core-free-icons"

interface LiveVideoFeedProps {
  streamUrl?: string
  cameraId?: string
  venue?: string
  faculty?: string
}

function formatClockTime(date: Date): string {
  return `${String(date.getHours()).padStart(2, "0")}:${String(date.getMinutes()).padStart(2, "0")}`
}

function formatDuration(seconds: number): string {
  const hours = Math.floor(seconds / 3600)
  const minutes = Math.floor((seconds % 3600) / 60)
  const secs = seconds % 60
  return `${String(hours).padStart(2, "0")}:${String(minutes).padStart(2, "0")}:${String(secs).padStart(2, "0")}`
}

export function LiveVideoFeed({
  streamUrl = "http://localhost:8000/video_feed",
  cameraId = "CAM-001",
  venue = "Dewan Sultan Mizan",
  faculty = "Faculty of Computer Science",
}: LiveVideoFeedProps) {
  const [isConnected, setIsConnected] = useState(false)
  const [hasError, setHasError] = useState(false)
  const [retryNonce, setRetryNonce] = useState(0)
  const [duration, setDuration] = useState(0)
  const [currentTime, setCurrentTime] = useState<string>(() => formatClockTime(new Date()))

  useEffect(() => {
    const timeInterval = setInterval(() => {
      setCurrentTime(formatClockTime(new Date()))
    }, 30000)

    return () => clearInterval(timeInterval)
  }, [])

  useEffect(() => {
    if (!isConnected) return

    const durationInterval = setInterval(() => {
      setDuration((prev) => prev + 1)
    }, 1000)

    return () => clearInterval(durationInterval)
  }, [isConnected])

  const resolvedSrc =
    retryNonce === 0
      ? streamUrl
      : `${streamUrl}${streamUrl.includes("?") ? "&" : "?"}t=${retryNonce}`

  const handleRetry = () => {
    setHasError(false)
    setIsConnected(false)
    setDuration(0)
    setRetryNonce((prev) => prev + 1)
  }

  return (
    <section
      aria-label="Stage camera monitor"
      className="overflow-hidden rounded-xl border border-[var(--console-border)] bg-[var(--console-surface)] flex flex-col"
    >
      {/* Monitor Frame */}
      <div className="relative w-full aspect-video max-h-[42vh] bg-[#080a0e] overflow-hidden">
        {!hasError ? (
          <img
            key={resolvedSrc}
            src={resolvedSrc}
            alt="Live stage camera feed"
            onLoad={() => {
              setIsConnected(true)
              setHasError(false)
            }}
            onError={() => {
              setIsConnected(false)
              setDuration(0)
              setHasError(true)
            }}
            className="w-full h-full object-contain"
          />
        ) : (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 px-6 text-center bg-[#090c11]">
            <div className="size-10 rounded-lg border border-[var(--console-border)] bg-[var(--console-elevated)] flex items-center justify-center text-slate-400">
              <HugeiconsIcon icon={Video01Icon} size={20} strokeWidth={1.8} />
            </div>
            <div className="space-y-1">
              <p className="text-sm font-medium text-slate-200">
                Stage camera feed offline
              </p>
              <p className="text-xs text-slate-400">
                Waiting for stream from {cameraId} ({venue})
              </p>
            </div>
            <button
              type="button"
              onClick={handleRetry}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--console-border)] bg-[var(--console-elevated)] px-3 py-1.5 text-xs font-medium text-slate-200 hover:bg-[#232a38] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--console-cue)] transition-colors cursor-pointer"
            >
              <HugeiconsIcon icon={RefreshIcon} size={14} strokeWidth={2} />
              <span>Retry stream</span>
            </button>
          </div>
        )}

        {/* Top Tally & Timecode Overlay */}
        <div className="pointer-events-none absolute inset-x-3 top-3 flex items-center justify-between gap-2">
          <div className="inline-flex items-center gap-2 rounded-md bg-black/75 border border-white/10 px-2.5 py-1 backdrop-blur-xs">
            <span className="relative flex size-2">
              {isConnected && (
                <span className="absolute inline-flex h-full w-full rounded-full bg-[var(--console-tally)] opacity-75 animate-ping motion-reduce:animate-none" />
              )}
              <span
                className={`relative inline-flex size-2 rounded-full ${
                  isConnected ? "bg-[var(--console-tally)]" : "bg-slate-500"
                }`}
              />
            </span>
            <span className="text-[11px] font-semibold tracking-wider text-white">
              {isConnected ? "LIVE" : "STANDBY"}
            </span>
          </div>

          <div className="rounded-md bg-black/75 border border-white/10 px-2.5 py-1 font-mono text-xs tabular-nums text-slate-100 backdrop-blur-xs">
            {formatDuration(duration)}
          </div>
        </div>

        {/* Venue Badge - Bottom Left */}
        <div className="pointer-events-none absolute bottom-3 left-3 hidden sm:block">
          <div className="rounded-md bg-black/75 border border-white/10 px-2.5 py-1.5 text-xs backdrop-blur-xs">
            <div className="font-medium text-slate-100 leading-tight">{venue}</div>
            <div className="text-[11px] text-slate-400 leading-tight mt-0.5">{faculty}</div>
          </div>
        </div>
      </div>

      {/* Bottom Telemetry Strip */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2 border-t border-[var(--console-border)] bg-[var(--console-surface)] text-xs">
        <div className="flex flex-wrap items-center gap-3 text-slate-300">
          <span className="inline-flex items-center gap-1.5 font-medium text-slate-100">
            <HugeiconsIcon icon={Video01Icon} size={14} strokeWidth={2} className="text-slate-400" />
            <span>{cameraId}</span>
          </span>
          <span className="text-slate-600" aria-hidden="true">|</span>
          <span className="text-slate-400">1080p Stage Feed</span>
          <span className="text-slate-600 sm:hidden" aria-hidden="true">|</span>
          <span className="text-slate-400 sm:hidden">{venue}</span>
        </div>

        <div className="flex items-center gap-3">
          <span
            className={`inline-flex items-center gap-1.5 font-medium ${
              hasError
                ? "text-[var(--console-warn)]"
                : isConnected
                  ? "text-[var(--console-ready)]"
                  : "text-slate-400"
            }`}
          >
            <span
              className={`size-1.5 rounded-full ${
                hasError
                  ? "bg-[var(--console-warn)]"
                  : isConnected
                    ? "bg-[var(--console-ready)]"
                    : "bg-slate-500"
              }`}
            />
            <span>{hasError ? "Disconnected" : isConnected ? "Connected" : "Connecting"}</span>
          </span>
          <span className="text-slate-600" aria-hidden="true">|</span>
          <span className="text-slate-400 tabular-nums">Updated {currentTime} UTC+8</span>
        </div>
      </div>
    </section>
  )
}
