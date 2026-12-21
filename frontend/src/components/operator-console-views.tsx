import { useEffect, useState } from "react"
import { HugeiconsIcon } from "@hugeicons/react"
import {
  Clock01Icon,
  HeadphonesIcon,
  PlayIcon,
  Search01Icon,
  UserGroupIcon,
  VolumeHighIcon,
} from "@hugeicons/core-free-icons"

import type {
  AudioSettings,
  CeremonyLogEntry,
  QueueStudent,
  QueueStudentStatus,
} from "@/types/operator-console"

interface GraduateRosterViewProps {
  students: QueueStudent[]
  currentGraduateId: string
  onPreviewStudent: (student: QueueStudent) => void
  onCueStudent: (student: QueueStudent) => void
  onBackToConsole: () => void
}

export function GraduateRosterView({
  students,
  currentGraduateId,
  onPreviewStudent,
  onCueStudent,
  onBackToConsole,
}: GraduateRosterViewProps) {
  const [query, setQuery] = useState("")
  const [statusFilter, setStatusFilter] = useState<"all" | QueueStudentStatus>("all")

  const filtered = students.filter((s) => {
    if (statusFilter !== "all" && s.status !== statusFilter) return false
    const q = query.trim().toLowerCase()
    if (!q) return true
    return (
      s.name.toLowerCase().includes(q) ||
      s.number.toString().includes(q) ||
      s.major.toLowerCase().includes(q)
    )
  })

  return (
    <div className="mx-auto w-full max-w-6xl p-4 sm:p-6 flex flex-col gap-4 min-h-0 flex-1">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="size-8 rounded-lg border border-[var(--console-border)] bg-[var(--console-surface)] flex items-center justify-center text-[#7ab5ff]">
            <HugeiconsIcon icon={UserGroupIcon} size={17} strokeWidth={2} />
          </div>
          <div>
            <h1 className="font-[var(--font-geist)] text-lg font-semibold text-white">
              Graduate Roster
            </h1>
            <p className="text-xs text-slate-400">
              Inspect phonetic guides, preview pronunciations, or cue a graduate onto stage.
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={onBackToConsole}
          className="rounded-lg border border-[var(--console-border)] bg-[var(--console-elevated)] hover:bg-[#232a38] px-3 py-1.5 text-xs font-medium text-slate-200 transition-colors cursor-pointer"
        >
          Return to Live Console
        </button>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[var(--console-border)] bg-[var(--console-surface)] p-3">
        <div className="relative flex-1 min-w-[220px]">
          <div className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3 text-slate-400">
            <HugeiconsIcon icon={Search01Icon} size={15} strokeWidth={2} />
          </div>
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Filter roster by name, number, or major"
            className="w-full rounded-lg border border-[var(--console-border)] bg-[var(--console-bg)] pl-9 pr-3 py-2 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-[var(--console-cue)]"
          />
        </div>

        <div className="flex flex-wrap items-center gap-1.5 text-xs">
          {(["all", "Ready", "Review needed", "Announced", "Skipped"] as const).map(
            (status) => (
              <button
                key={status}
                type="button"
                onClick={() => setStatusFilter(status)}
                className={`rounded-md px-2.5 py-1.5 font-medium transition-colors cursor-pointer ${
                  statusFilter === status
                    ? "bg-[var(--console-cue)] text-white"
                    : "border border-[var(--console-border)] bg-[var(--console-bg)] text-slate-300 hover:text-white"
                }`}
              >
                {status === "all" ? "All" : status}
              </button>
            )
          )}
        </div>
      </div>

      {/* Table */}
      <div className="flex-1 min-h-0 overflow-auto rounded-xl border border-[var(--console-border)] bg-[var(--console-surface)]">
        <table className="w-full text-left text-xs border-collapse">
          <thead className="sticky top-0 bg-[var(--console-elevated)] text-slate-400 border-b border-[var(--console-border)]">
            <tr>
              <th className="py-2.5 px-3.5 font-medium">#</th>
              <th className="py-2.5 px-3.5 font-medium">Graduate</th>
              <th className="py-2.5 px-3.5 font-medium hidden md:table-cell">Phonetic Guide</th>
              <th className="py-2.5 px-3.5 font-medium text-right">Confidence</th>
              <th className="py-2.5 px-3.5 font-medium">Status</th>
              <th className="py-2.5 px-3.5 font-medium text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[var(--console-border)]/70">
            {filtered.map((student) => {
              const isCurrent = student.id === currentGraduateId
              return (
                <tr key={student.id} className="hover:bg-white/[0.02]">
                  <td className="py-3 px-3.5 font-mono tabular-nums text-slate-400">
                    {student.number}
                  </td>
                  <td className="py-3 px-3.5">
                    <div className="font-medium text-slate-100">{student.name}</div>
                    <div className="text-[11px] text-slate-400">
                      {student.degree} / {student.major}
                    </div>
                  </td>
                  <td className="py-3 px-3.5 text-slate-300 hidden md:table-cell">
                    {student.phoneticGuide}
                  </td>
                  <td className="py-3 px-3.5 text-right font-semibold tabular-nums text-slate-200">
                    {student.confidence.toFixed(1)}%
                  </td>
                  <td className="py-3 px-3.5">
                    <span
                      className={`inline-flex rounded-md border px-2 py-0.5 text-[11px] font-medium ${
                        student.status === "Review needed"
                          ? "border-[var(--console-warn)]/40 bg-[#2a2112] text-[#f5d076]"
                          : student.status === "Ready"
                            ? "border-[#1d4637] bg-[#10261e] text-[var(--console-ready)]"
                            : "border-[var(--console-border)] bg-[var(--console-bg)] text-slate-400"
                      }`}
                    >
                      {isCurrent ? "On stage" : student.status}
                    </span>
                  </td>
                  <td className="py-3 px-3.5 text-right">
                    <div className="inline-flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => onPreviewStudent(student)}
                        className="inline-flex items-center gap-1 rounded-md border border-[var(--console-border)] bg-[var(--console-elevated)] hover:bg-[#232a38] px-2.5 py-1 text-slate-200 cursor-pointer"
                      >
                        <HugeiconsIcon icon={HeadphonesIcon} size={13} strokeWidth={2} />
                        <span>Preview</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => onCueStudent(student)}
                        className="inline-flex items-center gap-1 rounded-md bg-[var(--console-cue)] hover:bg-[#256ae0] px-2.5 py-1 font-medium text-white cursor-pointer"
                      >
                        <HugeiconsIcon icon={PlayIcon} size={13} strokeWidth={2} />
                        <span>Cue</span>
                      </button>
                    </div>
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
    </div>
  )
}

interface VoiceAudioViewProps {
  audioSettings: AudioSettings
  onUpdateAudio: (patch: Partial<AudioSettings>) => void
  onTestVoice: () => void
  onBackToConsole: () => void
}

export function VoiceAudioView({
  audioSettings,
  onUpdateAudio,
  onTestVoice,
  onBackToConsole,
}: VoiceAudioViewProps) {
  const [voices, setVoices] = useState<SpeechSynthesisVoice[]>([])

  useEffect(() => {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) return

    const loadVoices = () => {
      const list = window.speechSynthesis.getVoices()
      if (list.length > 0) setVoices(list)
    }

    loadVoices()
    window.speechSynthesis.addEventListener("voiceschanged", loadVoices)
    return () => {
      window.speechSynthesis.removeEventListener("voiceschanged", loadVoices)
    }
  }, [])

  return (
    <div className="mx-auto w-full max-w-3xl p-4 sm:p-6 flex flex-col gap-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="size-8 rounded-lg border border-[var(--console-border)] bg-[var(--console-surface)] flex items-center justify-center text-[#7ab5ff]">
            <HugeiconsIcon icon={VolumeHighIcon} size={17} strokeWidth={2} />
          </div>
          <div>
            <h1 className="font-[var(--font-geist)] text-lg font-semibold text-white">
              Voice & Stage Audio
            </h1>
            <p className="text-xs text-slate-400">
              Configure announcer voice, pacing, and PA output level.
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={onBackToConsole}
          className="rounded-lg border border-[var(--console-border)] bg-[var(--console-elevated)] hover:bg-[#232a38] px-3 py-1.5 text-xs font-medium text-slate-200 transition-colors cursor-pointer"
        >
          Return to Live Console
        </button>
      </div>

      <div className="rounded-xl border border-[var(--console-border)] bg-[var(--console-surface)] p-5 flex flex-col gap-5 text-sm">
        <div className="space-y-2">
          <label htmlFor="announcer-voice" className="block text-xs font-medium text-slate-300">
            Announcer Voice
          </label>
          <select
            id="announcer-voice"
            value={audioSettings.voiceName}
            onChange={(e) => onUpdateAudio({ voiceName: e.target.value })}
            className="w-full rounded-lg border border-[var(--console-border)] bg-[var(--console-bg)] px-3 py-2 text-xs text-white focus:outline-none focus:border-[var(--console-cue)]"
          >
            <option value="">Auto-select English (UK) voice</option>
            {voices.map((v) => (
              <option key={`${v.name}-${v.lang}`} value={v.name}>
                {v.name} ({v.lang})
              </option>
            ))}
          </select>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="space-y-2">
            <div className="flex items-center justify-between text-xs">
              <label htmlFor="speech-rate" className="font-medium text-slate-300">
                Speaking Rate
              </label>
              <span className="font-mono tabular-nums text-slate-400">
                {audioSettings.rate.toFixed(2)}x
              </span>
            </div>
            <input
              id="speech-rate"
              type="range"
              min={0.75}
              max={1.15}
              step={0.05}
              value={audioSettings.rate}
              onChange={(e) => onUpdateAudio({ rate: Number(e.target.value) })}
              className="w-full h-1.5 rounded-lg bg-[#252c38] appearance-none cursor-pointer accent-[var(--console-cue)]"
            />
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between text-xs">
              <label htmlFor="master-volume" className="font-medium text-slate-300">
                Stage PA Volume
              </label>
              <span className="font-mono tabular-nums text-slate-400">
                {audioSettings.isMuted ? "Muted" : `${audioSettings.volume}%`}
              </span>
            </div>
            <input
              id="master-volume"
              type="range"
              min={0}
              max={100}
              value={audioSettings.isMuted ? 0 : audioSettings.volume}
              onChange={(e) =>
                onUpdateAudio({ volume: Number(e.target.value), isMuted: false })
              }
              className="w-full h-1.5 rounded-lg bg-[#252c38] appearance-none cursor-pointer accent-[var(--console-cue)]"
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-[var(--console-border)]">
          <label className="inline-flex items-center gap-2 text-xs text-slate-300 cursor-pointer">
            <input
              type="checkbox"
              checked={audioSettings.isMuted}
              onChange={(e) => onUpdateAudio({ isMuted: e.target.checked })}
              className="rounded border-[var(--console-border)] accent-[var(--console-cue)]"
            />
            <span>Mute PA output</span>
          </label>

          <button
            type="button"
            onClick={onTestVoice}
            className="inline-flex items-center gap-2 rounded-lg bg-[var(--console-cue)] hover:bg-[#256ae0] px-4 py-2 text-xs font-semibold text-white transition-colors cursor-pointer"
          >
            <HugeiconsIcon icon={PlayIcon} size={14} strokeWidth={2} />
            <span>Test stage voice</span>
          </button>
        </div>
      </div>
    </div>
  )
}

interface CeremonyLogViewProps {
  entries: CeremonyLogEntry[]
  onBackToConsole: () => void
}

export function CeremonyLogView({ entries, onBackToConsole }: CeremonyLogViewProps) {
  return (
    <div className="mx-auto w-full max-w-4xl p-4 sm:p-6 flex flex-col gap-4 min-h-0 flex-1">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="size-8 rounded-lg border border-[var(--console-border)] bg-[var(--console-surface)] flex items-center justify-center text-[#7ab5ff]">
            <HugeiconsIcon icon={Clock01Icon} size={17} strokeWidth={2} />
          </div>
          <div>
            <h1 className="font-[var(--font-geist)] text-lg font-semibold text-white">
              Ceremony Log
            </h1>
            <p className="text-xs text-slate-400">
              Session audit trail for stage cues, previews, skips, and phonetic edits.
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={onBackToConsole}
          className="rounded-lg border border-[var(--console-border)] bg-[var(--console-elevated)] hover:bg-[#232a38] px-3 py-1.5 text-xs font-medium text-slate-200 transition-colors cursor-pointer"
        >
          Return to Live Console
        </button>
      </div>

      <div className="flex-1 min-h-0 overflow-auto rounded-xl border border-[var(--console-border)] bg-[var(--console-surface)] divide-y divide-[var(--console-border)]/70">
        {entries.length === 0 ? (
          <div className="p-10 text-center text-xs text-slate-400">
            No operator cue actions recorded yet in this session.
          </div>
        ) : (
          entries.map((entry) => (
            <div
              key={entry.id}
              className="px-4 py-3 flex flex-wrap items-center justify-between gap-2 text-xs"
            >
              <div className="flex items-center gap-3 min-w-0">
                <span className="font-mono tabular-nums text-slate-400">
                  {entry.timestamp}
                </span>
                <span className="rounded border border-[var(--console-border)] bg-[var(--console-elevated)] px-2 py-0.5 font-medium text-slate-200">
                  {entry.action}
                </span>
                <span className="font-medium text-white truncate">
                  #{entry.graduateNumber} {entry.graduateName}
                </span>
              </div>
              {entry.detail && (
                <span className="text-slate-400 truncate">{entry.detail}</span>
              )}
            </div>
          ))
        )}
      </div>
    </div>
  )
}
