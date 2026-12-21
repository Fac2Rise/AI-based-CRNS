import { useEffect, useRef, useState } from "react"
import { HugeiconsIcon } from "@hugeicons/react"
import {
  Alert02Icon,
  FilterHorizontalIcon,
  MoreVerticalIcon,
  Search01Icon,
  SlidersHorizontalIcon,
  VolumeHighIcon,
  VolumeMute01Icon,
} from "@hugeicons/core-free-icons"

import type { AudioSettings, QueueStudent } from "@/types/operator-console"

interface InQueueStudentsProps {
  students: QueueStudent[]
  remainingCount: number
  audioSettings: AudioSettings
  isPlayingAudio: boolean
  playingName: string | null
  onPreviewStudent: (student: QueueStudent) => void
  onReviewStudent: (student: QueueStudent) => void
  onCueNext: (student: QueueStudent) => void
  onMarkCompleted: (student: QueueStudent) => void
  onVolumeChange: (volume: number) => void
  onToggleMute: () => void
  onOpenRoster: () => void
  onOpenAudioSettings: () => void
}

export function InQueueStudents({
  students,
  remainingCount,
  audioSettings,
  isPlayingAudio,
  playingName,
  onPreviewStudent,
  onReviewStudent,
  onCueNext,
  onMarkCompleted,
  onVolumeChange,
  onToggleMute,
  onOpenRoster,
  onOpenAudioSettings,
}: InQueueStudentsProps) {
  const [searchQuery, setSearchQuery] = useState("")
  const [filterMode, setFilterMode] = useState<"all" | "review">("all")
  const [activeMenuId, setActiveMenuId] = useState<string | null>(null)
  const searchInputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault()
        searchInputRef.current?.focus()
        searchInputRef.current?.select()
      } else if (event.key === "Escape") {
        setActiveMenuId(null)
      }
    }

    window.addEventListener("keydown", handleKeyDown)
    return () => window.removeEventListener("keydown", handleKeyDown)
  }, [])

  useEffect(() => {
    if (!activeMenuId) return
    const handlePointerDown = (event: MouseEvent) => {
      const target = event.target as HTMLElement | null
      if (target?.closest("[data-queue-menu]")) return
      setActiveMenuId(null)
    }
    window.addEventListener("mousedown", handlePointerDown)
    return () => window.removeEventListener("mousedown", handlePointerDown)
  }, [activeMenuId])

  const activeQueue = students.filter(
    (s) => s.status !== "Announced" && s.status !== "Skipped"
  )

  const reviewStudents = activeQueue.filter(
    (s) => s.status === "Review needed" || s.needsReview
  )

  const filteredStudents = activeQueue.filter((s) => {
    if (filterMode === "review" && s.status !== "Review needed" && !s.needsReview) {
      return false
    }
    const q = searchQuery.trim().toLowerCase()
    if (!q) return true
    return (
      s.name.toLowerCase().includes(q) ||
      s.number.toString().includes(q) ||
      s.degree.toLowerCase().includes(q) ||
      s.major.toLowerCase().includes(q)
    )
  })

  const firstReviewStudent = reviewStudents[0]
  const effectiveVolume = audioSettings.isMuted ? 0 : audioSettings.volume

  return (
    <div className="flex flex-col gap-4 h-full min-h-0">
      {/* ── PANEL 1: READING QUEUE ── */}
      <section
        aria-label="Reading queue"
        className="flex-1 min-h-0 rounded-xl border border-[var(--console-border)] bg-[var(--console-surface)] p-4 flex flex-col"
      >
        {/* Header */}
        <div className="flex items-center justify-between gap-2 mb-3 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <h2 className="font-[var(--font-geist)] text-base font-semibold text-white tracking-tight">
              Reading queue
            </h2>
            <span className="rounded-md border border-[#24416d] bg-[#142238] px-2 py-0.5 text-[11px] font-medium tabular-nums text-[#7ab5ff]">
              {remainingCount} remaining
            </span>
          </div>

          {/* Filter Mode Switcher */}
          <div className="flex items-center gap-1 rounded-lg border border-[var(--console-border)] bg-[var(--console-bg)] p-0.5 text-[11px]">
            <button
              type="button"
              onClick={() => setFilterMode("all")}
              className={`rounded-md px-2 py-1 font-medium transition-colors cursor-pointer ${
                filterMode === "all"
                  ? "bg-[var(--console-elevated)] text-white"
                  : "text-slate-400 hover:text-slate-200"
              }`}
            >
              All
            </button>
            <button
              type="button"
              onClick={() => setFilterMode("review")}
              className={`inline-flex items-center gap-1 rounded-md px-2 py-1 font-medium transition-colors cursor-pointer ${
                filterMode === "review"
                  ? "bg-[#2a2112] text-[#f5d076]"
                  : "text-slate-400 hover:text-slate-200"
              }`}
            >
              <HugeiconsIcon icon={FilterHorizontalIcon} size={12} strokeWidth={2} />
              <span>Review ({reviewStudents.length})</span>
            </button>
          </div>
        </div>

        {/* Search Input */}
        <div className="relative mb-3 shrink-0">
          <div className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3 text-slate-400">
            <HugeiconsIcon icon={Search01Icon} size={15} strokeWidth={2} />
          </div>
          <input
            ref={searchInputRef}
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search graduate name, ID, or major"
            aria-label="Search reading queue"
            className="w-full rounded-lg border border-[var(--console-border)] bg-[var(--console-bg)] pl-9 pr-16 py-2 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-[var(--console-cue)] transition-colors"
          />
          {searchQuery ? (
            <button
              type="button"
              onClick={() => setSearchQuery("")}
              className="absolute inset-y-0 right-0 flex items-center pr-3 text-[11px] font-medium text-slate-400 hover:text-white cursor-pointer"
            >
              Clear
            </button>
          ) : (
            <kbd className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 rounded border border-[var(--console-border)] bg-[var(--console-elevated)] px-1.5 py-0.5 font-mono text-[10px] text-slate-400">
              Ctrl K
            </kbd>
          )}
        </div>

        {/* Booth-Calibrated Pronunciation Alert Banner */}
        {firstReviewStudent && (
          <div className="mb-3 shrink-0 rounded-lg border border-[var(--console-warn)]/35 bg-[#1e1910] px-3 py-2 flex items-center justify-between gap-2 text-xs">
            <div className="flex items-center gap-2 min-w-0 text-[#f5d076]">
              <HugeiconsIcon
                icon={Alert02Icon}
                size={15}
                strokeWidth={2}
                className="shrink-0 text-[var(--console-warn)]"
              />
              <span className="truncate">
                {reviewStudents.length} upcoming{" "}
                {reviewStudents.length === 1 ? "name needs" : "names need"} pronunciation review
              </span>
            </div>
            <button
              type="button"
              onClick={() => onReviewStudent(firstReviewStudent)}
              className="shrink-0 rounded-md border border-[var(--console-warn)]/40 bg-[#2a2112] hover:bg-[#382c18] px-2.5 py-1 text-xs font-medium text-[#f5d076] transition-colors cursor-pointer"
            >
              Review next
            </button>
          </div>
        )}

        {/* Scrollable Graduate List */}
        <div className="flex-1 min-h-0 overflow-y-auto divide-y divide-[var(--console-border)]/70 pr-1">
          {filteredStudents.length === 0 ? (
            <div className="py-10 text-center text-xs text-slate-400">
              No graduates match the current filter.
            </div>
          ) : (
            filteredStudents.map((student) => {
              const isAmber =
                student.status === "Review needed" || student.needsReview

              return (
                <div
                  key={student.id}
                  className={`py-2.5 px-2 flex items-center justify-between gap-3 transition-colors hover:bg-white/[0.03] ${
                    student.isNext
                      ? "border-l-2 border-l-[var(--console-ready)] bg-[#10261e]/35 pl-2.5"
                      : ""
                  }`}
                >
                  {/* Number & Name Column */}
                  <div className="flex items-center gap-3 min-w-0">
                    <span className="w-8 shrink-0 font-mono text-xs tabular-nums text-slate-400">
                      {student.number}
                    </span>

                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="truncate text-sm font-medium text-slate-100">
                          {student.name}
                        </span>
                        {student.isNext && (
                          <span className="rounded bg-[#10261e] border border-[#1d4637] px-1.5 py-0.5 text-[10px] font-semibold tracking-wider text-[var(--console-ready)]">
                            NEXT
                          </span>
                        )}
                      </div>
                      <div className="mt-0.5 truncate text-xs text-slate-400">
                        {student.degree} / {student.major}
                      </div>
                    </div>
                  </div>

                  {/* Confidence Score & Action */}
                  <div className="flex items-center gap-2.5 shrink-0">
                    <div className="text-right">
                      <div
                        className={`text-xs font-semibold tabular-nums ${
                          isAmber
                            ? "text-[var(--console-warn)]"
                            : "text-[var(--console-ready)]"
                        }`}
                      >
                        {student.confidence.toFixed(1)}%
                      </div>
                      <div
                        className={`text-[11px] ${
                          isAmber ? "text-[var(--console-warn)]" : "text-slate-400"
                        }`}
                      >
                        {student.status}
                      </div>
                    </div>

                    {isAmber ? (
                      <button
                        type="button"
                        onClick={() => onReviewStudent(student)}
                        title="Preview & mark pronunciation reviewed"
                        className="rounded-md border border-[var(--console-warn)]/35 bg-[#2a2112] hover:bg-[#382c18] p-1.5 text-[var(--console-warn)] transition-colors cursor-pointer"
                      >
                        <HugeiconsIcon icon={Alert02Icon} size={14} strokeWidth={2} />
                      </button>
                    ) : (
                      <div className="relative" data-queue-menu>
                        <button
                          type="button"
                          onClick={() =>
                            setActiveMenuId(
                              activeMenuId === student.id ? null : student.id
                            )
                          }
                          aria-label={`Actions for ${student.name}`}
                          className="rounded-md p-1.5 text-slate-400 hover:bg-[var(--console-elevated)] hover:text-white transition-colors cursor-pointer"
                        >
                          <HugeiconsIcon
                            icon={MoreVerticalIcon}
                            size={15}
                            strokeWidth={2}
                          />
                        </button>

                        {activeMenuId === student.id && (
                          <div className="absolute right-0 top-full mt-1 w-44 rounded-lg border border-[var(--console-border)] bg-[var(--console-elevated)] py-1 shadow-xl z-30 text-xs">
                            <button
                              type="button"
                              onClick={() => {
                                onPreviewStudent(student)
                                setActiveMenuId(null)
                              }}
                              className="w-full px-3 py-1.5 text-left text-slate-200 hover:bg-white/10 cursor-pointer"
                            >
                              Preview pronunciation
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                onCueNext(student)
                                setActiveMenuId(null)
                              }}
                              className="w-full px-3 py-1.5 text-left text-slate-200 hover:bg-white/10 cursor-pointer"
                            >
                              Cue on stage now
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                onMarkCompleted(student)
                                setActiveMenuId(null)
                              }}
                              className="w-full px-3 py-1.5 text-left text-slate-300 hover:bg-white/10 cursor-pointer"
                            >
                              Mark completed
                            </button>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              )
            })
          )}
        </div>

        {/* Queue Footer */}
        <div className="flex items-center justify-between pt-3 mt-2 border-t border-[var(--console-border)] text-xs shrink-0">
          <span className="text-slate-400 tabular-nums">
            Showing {filteredStudents.length} of {activeQueue.length} queued
          </span>
          <button
            type="button"
            onClick={onOpenRoster}
            className="font-medium text-[#7ab5ff] hover:text-[#a2ccff] hover:underline underline-offset-2 transition-colors cursor-pointer"
          >
            View full roster
          </button>
        </div>
      </section>

      {/* ── PANEL 2: STAGE AUDIO OUTPUT DOCK ── */}
      <section
        aria-label="Stage audio output"
        className="shrink-0 rounded-xl border border-[var(--console-border)] bg-[var(--console-surface)] p-4 flex flex-col gap-3"
      >
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <div className="size-7 rounded-md border border-[#24416d] bg-[#142238] flex items-center justify-center text-[#7ab5ff]">
              <HugeiconsIcon icon={VolumeHighIcon} size={15} strokeWidth={2} />
            </div>
            <div>
              <h3 className="text-sm font-semibold text-white leading-tight">
                Stage audio output
              </h3>
              <p className="text-[11px] text-slate-400 mt-0.5">
                {audioSettings.voiceName || "Default System Voice"} / {audioSettings.outputLabel}
              </p>
            </div>
          </div>

          <span
            className={`inline-flex items-center gap-1.5 rounded-md border px-2 py-0.5 text-[11px] font-medium ${
              audioSettings.isMuted
                ? "border-[var(--console-warn)]/40 bg-[#2a2112] text-[#f5d076]"
                : "border-[#1d4637] bg-[#10261e] text-[var(--console-ready)]"
            }`}
          >
            <span
              className={`size-1.5 rounded-full ${
                audioSettings.isMuted ? "bg-[var(--console-warn)]" : "bg-[var(--console-ready)]"
              }`}
            />
            <span>{audioSettings.isMuted ? "Muted" : "Connected"}</span>
          </span>
        </div>

        {/* Volume Slider Row */}
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onToggleMute}
            aria-label={audioSettings.isMuted ? "Unmute stage audio" : "Mute stage audio"}
            className="rounded-md border border-[var(--console-border)] bg-[var(--console-elevated)] p-1.5 text-slate-300 hover:text-white transition-colors cursor-pointer"
          >
            <HugeiconsIcon
              icon={audioSettings.isMuted ? VolumeMute01Icon : VolumeHighIcon}
              size={15}
              strokeWidth={2}
            />
          </button>

          <input
            type="range"
            min={0}
            max={100}
            value={effectiveVolume}
            onChange={(e) => onVolumeChange(Number(e.target.value))}
            aria-label="Stage audio volume"
            className="flex-1 h-1.5 rounded-lg bg-[#252c38] appearance-none cursor-pointer accent-[var(--console-cue)]"
          />

          <span className="w-9 text-right font-mono text-xs tabular-nums text-slate-300">
            {effectiveVolume}%
          </span>
        </div>

        {/* Dock Footer */}
        <div className="flex items-center justify-between pt-2.5 border-t border-[var(--console-border)] text-xs">
          <div className="text-slate-400 truncate pr-2">
            {isPlayingAudio && playingName ? (
              <span className="inline-flex items-center gap-1.5 font-medium text-[#7ab5ff]">
                <span className="size-1.5 rounded-full bg-[#7ab5ff] animate-pulse motion-reduce:animate-none" />
                <span className="truncate">Playing: {playingName}</span>
              </span>
            ) : (
              <span>Manual trigger ready</span>
            )}
          </div>

          <button
            type="button"
            onClick={onOpenAudioSettings}
            className="inline-flex items-center gap-1.5 shrink-0 font-medium text-[#7ab5ff] hover:text-[#a2ccff] transition-colors cursor-pointer"
          >
            <HugeiconsIcon icon={SlidersHorizontalIcon} size={13} strokeWidth={2} />
            <span>Audio settings</span>
          </button>
        </div>
      </section>
    </div>
  )
}

export default InQueueStudents
