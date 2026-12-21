import { useEffect, useState } from "react"
import { HugeiconsIcon } from "@hugeicons/react"
import {
  CheckmarkBadge01Icon,
  Edit02Icon,
  HeadphonesIcon,
  NextIcon,
  PauseIcon,
  PlayIcon,
} from "@hugeicons/core-free-icons"

import type { GraduateAnnouncement, PlaybackMode } from "@/types/operator-console"

interface ReadyToAnnounceCardProps {
  graduate: GraduateAnnouncement
  playbackMode: PlaybackMode
  isHeld: boolean
  isSkipped: boolean
  onSpeak: (mode: "stage" | "preview") => void
  onSavePhonetic: (nextPhonetic: string) => void
  onToggleHold: () => void
  onToggleSkip: () => void
}

/**
 * Render phonetic syllables while emphasizing uppercase stressed segments.
 */
function renderPhoneticGuide(guide: string) {
  const tokens = guide.split(/([A-Z]{2,})/)
  return tokens.map((token, idx) =>
    /^[A-Z]{2,}$/.test(token) ? (
      <strong key={idx} className="font-semibold text-white">
        {token}
      </strong>
    ) : (
      <span key={idx}>{token}</span>
    )
  )
}

export function ReadyToAnnounceCard({
  graduate,
  playbackMode,
  isHeld,
  isSkipped,
  onSpeak,
  onSavePhonetic,
  onToggleHold,
  onToggleSkip,
}: ReadyToAnnounceCardProps) {
  const [isEditing, setIsEditing] = useState(false)
  const [draftPhonetic, setDraftPhonetic] = useState(graduate.phoneticGuide)

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.code !== "Space") return
      const target = event.target as HTMLElement | null
      if (
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.tagName === "BUTTON" ||
          target.tagName === "SELECT" ||
          target.isContentEditable)
      ) {
        return
      }
      if (isHeld || isEditing) return

      event.preventDefault()
      onSpeak("stage")
    }

    window.addEventListener("keydown", handleKeyDown)
    return () => window.removeEventListener("keydown", handleKeyDown)
  }, [isEditing, isHeld, onSpeak])

  const handleSave = () => {
    const trimmed = draftPhonetic.trim()
    if (trimmed) {
      onSavePhonetic(trimmed)
    }
    setIsEditing(false)
  }

  const cueStatusLabel = isHeld ? "On hold" : isSkipped ? "Skipped" : "Ready to announce"

  return (
    <section
      aria-label="Active graduate cue deck"
      className="rounded-xl border border-[var(--console-border)] bg-[var(--console-surface)] p-4 sm:p-5 flex flex-col gap-4"
    >
      {/* Top Status & Cue Index Row */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-3 text-xs">
          <span
            className={`inline-flex items-center gap-1.5 font-semibold ${
              isHeld
                ? "text-[var(--console-warn)]"
                : isSkipped
                  ? "text-slate-400"
                  : "text-[var(--console-ready)]"
            }`}
          >
            <span
              className={`size-1.5 rounded-full ${
                isHeld
                  ? "bg-[var(--console-warn)]"
                  : isSkipped
                    ? "bg-slate-500"
                    : "bg-[var(--console-ready)]"
              }`}
            />
            <span>{cueStatusLabel}</span>
          </span>
          <span className="text-slate-600" aria-hidden="true">|</span>
          <span className="text-slate-300 tabular-nums">
            Graduate {graduate.index} of {graduate.total}
          </span>
        </div>

        <div className="flex items-center gap-2 text-xs">
          {graduate.verified && (
            <span className="inline-flex items-center gap-1 rounded-md border border-[var(--console-border)] bg-[var(--console-elevated)] px-2 py-0.5 text-slate-200">
              <HugeiconsIcon
                icon={CheckmarkBadge01Icon}
                size={13}
                strokeWidth={2}
                className="text-[var(--console-ready)]"
              />
              <span>Verified</span>
            </span>
          )}
          <span className="inline-flex items-center gap-1.5 rounded-md border border-[#1d4637] bg-[#10261e] px-2 py-0.5 text-[var(--console-ready)] font-medium">
            <span className="size-1.5 rounded-full bg-[var(--console-ready)]" />
            <span>{graduate.audioReady ? "Audio ready" : "Audio pending"}</span>
          </span>
        </div>
      </div>

      {/* Graduate Identity & Confidence */}
      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 className="font-[var(--font-geist)] text-2xl sm:text-[26px] font-semibold text-white tracking-tight leading-snug">
            {graduate.name}
          </h2>
          <p className="mt-1 flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-sm text-slate-400">
            <span>{graduate.degree}</span>
            <span className="text-slate-600" aria-hidden="true">/</span>
            <span>{graduate.major}</span>
            {graduate.honors && (
              <>
                <span className="text-slate-600" aria-hidden="true">/</span>
                <span className="text-slate-200">{graduate.honors}</span>
              </>
            )}
          </p>
        </div>

        <div className="sm:text-right shrink-0">
          <div className="font-[var(--font-geist)] text-2xl sm:text-[26px] font-semibold text-[var(--console-ready)] tabular-nums leading-snug">
            {graduate.confidence.toFixed(1)}%
          </div>
          <div className="text-xs text-slate-400">Pronunciation confidence</div>
        </div>
      </div>

      {/* Phonetic Guide Cue Strip */}
      <div className="rounded-lg border border-[var(--console-border)] bg-[var(--console-elevated)] px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0 flex-1">
          <svg
            className="size-4 text-[var(--console-cue)] shrink-0"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            aria-hidden="true"
          >
            <path d="M3 10v4" />
            <path d="M7 7v10" />
            <path d="M12 4v16" />
            <path d="M17 7v10" />
            <path d="M21 10v4" />
          </svg>

          {isEditing ? (
            <div className="flex flex-wrap items-center gap-2 flex-1 min-w-[200px]">
              <input
                type="text"
                value={draftPhonetic}
                onChange={(e) => setDraftPhonetic(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") handleSave()
                  if (e.key === "Escape") {
                    setDraftPhonetic(graduate.phoneticGuide)
                    setIsEditing(false)
                  }
                }}
                aria-label="Edit phonetic pronunciation"
                className="flex-1 min-w-[160px] rounded-md border border-[#3a4354] bg-[var(--console-bg)] px-2.5 py-1 text-sm text-white focus:outline-none focus:border-[var(--console-cue)]"
                autoFocus
              />
              <button
                type="button"
                onClick={handleSave}
                className="rounded-md bg-[var(--console-cue)] hover:bg-[#256ae0] px-2.5 py-1 text-xs font-medium text-white transition-colors cursor-pointer"
              >
                Save
              </button>
              <button
                type="button"
                onClick={() => {
                  setDraftPhonetic(graduate.phoneticGuide)
                  setIsEditing(false)
                }}
                className="rounded-md border border-[var(--console-border)] bg-[var(--console-surface)] hover:bg-[#222836] px-2.5 py-1 text-xs text-slate-300 transition-colors cursor-pointer"
              >
                Cancel
              </button>
            </div>
          ) : (
            <span className="text-[15px] text-slate-300 tracking-wide whitespace-pre-wrap">
              {renderPhoneticGuide(graduate.phoneticGuide)}
            </span>
          )}
        </div>
      </div>

      {/* Operator Cue Actions */}
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={isHeld}
            onClick={() => onSpeak("stage")}
            className="inline-flex items-center gap-2 rounded-lg bg-[var(--console-cue)] hover:bg-[#256ae0] disabled:opacity-45 disabled:cursor-not-allowed px-4 py-2 text-sm font-semibold text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/60 transition-colors cursor-pointer"
          >
            <HugeiconsIcon icon={PlayIcon} size={15} strokeWidth={2.2} />
            <span>{playbackMode === "stage" ? "Reading..." : "Read name"}</span>
            <kbd className="rounded bg-black/25 border border-white/20 px-1.5 py-0.5 font-mono text-[10px] font-semibold tracking-wider text-white/95">
              SPACE
            </kbd>
          </button>

          <button
            type="button"
            onClick={() => onSpeak("preview")}
            className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-2 text-sm font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--console-cue)] transition-colors cursor-pointer ${
              playbackMode === "preview"
                ? "border-[var(--console-cue)]/60 bg-[#172844] text-[#84b7ff]"
                : "border-[var(--console-border)] bg-[var(--console-elevated)] hover:bg-[#232a38] text-slate-200"
            }`}
          >
            <HugeiconsIcon icon={HeadphonesIcon} size={15} strokeWidth={2} className="text-slate-400" />
            <span>{playbackMode === "preview" ? "Previewing..." : "Preview"}</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setDraftPhonetic(graduate.phoneticGuide)
              setIsEditing((prev) => !prev)
            }}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--console-border)] bg-[var(--console-elevated)] hover:bg-[#232a38] px-3 py-2 text-sm font-medium text-slate-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--console-cue)] transition-colors cursor-pointer"
          >
            <HugeiconsIcon icon={Edit02Icon} size={15} strokeWidth={2} className="text-slate-400" />
            <span>Edit pronunciation</span>
          </button>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onToggleSkip}
            className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-2 text-sm font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--console-cue)] transition-colors cursor-pointer ${
              isSkipped
                ? "border-slate-500 bg-slate-800 text-white"
                : "border-[var(--console-border)] bg-[var(--console-elevated)] hover:bg-[#232a38] text-slate-200"
            }`}
          >
            <HugeiconsIcon icon={NextIcon} size={15} strokeWidth={2} className="text-slate-400" />
            <span>{isSkipped ? "Skipped" : "Skip"}</span>
          </button>

          <button
            type="button"
            onClick={onToggleHold}
            className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-2 text-sm font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--console-warn)] transition-colors cursor-pointer ${
              isHeld
                ? "border-[var(--console-warn)]/50 bg-[#2a2112] text-[#f5d076]"
                : "border-[var(--console-border)] bg-[var(--console-elevated)] hover:bg-[#232a38] text-slate-200"
            }`}
          >
            <HugeiconsIcon
              icon={PauseIcon}
              size={15}
              strokeWidth={2}
              className={isHeld ? "text-[#f5d076]" : "text-slate-400"}
            />
            <span>{isHeld ? "Resume" : "Hold"}</span>
          </button>
        </div>
      </div>

      {/* Footer Mode Caption */}
      <p className="text-xs text-slate-400">
        Manual cue mode: Stage audio plays only when triggered. Preview routes to operator headphones.
      </p>
    </section>
  )
}

export default ReadyToAnnounceCard
