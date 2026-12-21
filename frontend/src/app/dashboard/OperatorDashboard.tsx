import { useCallback, useState } from "react"
import { useNavigate } from "react-router-dom"
import { HugeiconsIcon } from "@hugeicons/react"
import {
  Logout01Icon,
  VolumeHighIcon,
  VolumeMute01Icon,
} from "@hugeicons/core-free-icons"

import { UMTIcon } from "@/components/app-sidebar"
import { InQueueStudents } from "@/components/in-queue-students"
import { LiveVideoFeed } from "@/components/live-video-feed"
import {
  CeremonyLogView,
  GraduateRosterView,
  VoiceAudioView,
} from "@/components/operator-console-views"
import { ReadyToAnnounceCard } from "@/components/ready-to-announce-card"
import { useAuth } from "@/context/auth-context"
import type {
  AudioSettings,
  CeremonyLogAction,
  CeremonyLogEntry,
  ConsoleView,
  GraduateAnnouncement,
  PlaybackMode,
  QueueStudent,
} from "@/types/operator-console"

const TOTAL_GRADUATES = 480

const INITIAL_GRADUATE: GraduateAnnouncement = {
  id: "std-185",
  index: 185,
  total: TOTAL_GRADUATES,
  name: "Ananya Krishnamurthy",
  degree: "Bachelor of Science",
  major: "Computer Science",
  honors: "With distinction",
  confidence: 99.2,
  phoneticGuide: "uh-NAHN-yuh  krish-nuh-MOOR-thee",
  verified: true,
  audioReady: true,
}

const INITIAL_QUEUE_DATA: QueueStudent[] = [
  {
    id: "std-186",
    number: 186,
    name: "Daniel James Osei",
    isNext: true,
    degree: "BSc",
    major: "Computer Science",
    confidence: 99.6,
    status: "Ready",
    phoneticGuide: "DAN-yel JAYMZ oh-SAY",
    verified: true,
  },
  {
    id: "std-187",
    number: 187,
    name: "Sofía Elena Martínez",
    isNext: false,
    degree: "BSc",
    major: "Computer Science",
    confidence: 98.8,
    status: "Ready",
    phoneticGuide: "soh-FEE-ah eh-LEH-nah mar-TEE-nez",
    verified: true,
  },
  {
    id: "std-188",
    number: 188,
    name: "Nguyễn Minh Anh",
    isNext: false,
    degree: "BSc",
    major: "Computer Science",
    confidence: 86.4,
    status: "Review needed",
    needsReview: true,
    phoneticGuide: "NWEE-en MIN AHN",
    verified: true,
  },
  {
    id: "std-189",
    number: 189,
    name: "William Alexander Chen",
    isNext: false,
    degree: "BSc",
    major: "Computer Science",
    confidence: 99.1,
    status: "Ready",
    phoneticGuide: "WIL-yam al-eg-ZAN-der CHEN",
    verified: true,
  },
  {
    id: "std-190",
    number: 190,
    name: "Amara Nnenna Okafor",
    isNext: false,
    degree: "BSc",
    major: "Computer Science",
    confidence: 98.5,
    status: "Ready",
    phoneticGuide: "ah-MAH-rah NEN-nah oh-KAH-for",
    verified: true,
  },
  {
    id: "std-191",
    number: 191,
    name: "Oliver Thomas Bennett",
    isNext: false,
    degree: "BSc",
    major: "Computer Science",
    confidence: 99.7,
    status: "Ready",
    phoneticGuide: "OL-ih-ver TOM-as BEN-it",
    verified: true,
  },
]

const CONSOLE_TABS: { id: ConsoleView; label: string }[] = [
  { id: "console", label: "Live Console" },
  { id: "roster", label: "Graduate Roster" },
  { id: "audio", label: "Voice & Audio" },
  { id: "log", label: "Ceremony Log" },
]

function formatLogTimestamp(date: Date): string {
  return `${String(date.getHours()).padStart(2, "0")}:${String(date.getMinutes()).padStart(2, "0")}:${String(date.getSeconds()).padStart(2, "0")}`
}

export default function OperatorDashboard() {
  const { logout } = useAuth()
  const navigate = useNavigate()
  const [activeView, setActiveView] = useState<ConsoleView>("console")
  const [currentGraduate, setCurrentGraduate] =
    useState<GraduateAnnouncement>(INITIAL_GRADUATE)
  const [queueStudents, setQueueStudents] =
    useState<QueueStudent[]>(INITIAL_QUEUE_DATA)
  const [isHeld, setIsHeld] = useState(false)
  const [isSkipped, setIsSkipped] = useState(false)
  const [playbackMode, setPlaybackMode] = useState<PlaybackMode>("idle")
  const [playingName, setPlayingName] = useState<string | null>(null)
  const [ceremonyLog, setCeremonyLog] = useState<CeremonyLogEntry[]>([])
  const [audioSettings, setAudioSettings] = useState<AudioSettings>({
    voiceName: "",
    rate: 0.9,
    volume: 80,
    isMuted: false,
    outputLabel: "Main PA / Output 01",
  })

  const appendLog = useCallback(
    (
      graduateNumber: number,
      graduateName: string,
      action: CeremonyLogAction,
      detail?: string
    ) => {
      setCeremonyLog((prev) => [
        {
          id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
          timestamp: formatLogTimestamp(new Date()),
          graduateNumber,
          graduateName,
          action,
          detail,
        },
        ...prev,
      ])
    },
    []
  )

  const speakUtterance = useCallback(
    (
      phoneticOrName: string,
      displayName: string,
      mode: "stage" | "preview"
    ) => {
      if (typeof window === "undefined" || !("speechSynthesis" in window)) return

      window.speechSynthesis.cancel()
      setPlaybackMode(mode)
      setPlayingName(displayName)

      const spokenText = phoneticOrName.replace(/-/g, " ")
      const utterance = new SpeechSynthesisUtterance(spokenText)
      utterance.lang = "en-GB"
      utterance.rate =
        mode === "preview"
          ? Math.max(0.75, audioSettings.rate - 0.05)
          : audioSettings.rate
      utterance.volume = audioSettings.isMuted ? 0 : audioSettings.volume / 100

      const voices = window.speechSynthesis.getVoices()
      const selectedVoice = audioSettings.voiceName
        ? voices.find((v) => v.name === audioSettings.voiceName)
        : voices.find((v) => v.lang.includes("en-GB") || v.name.includes("UK"))
      if (selectedVoice) {
        utterance.voice = selectedVoice
      }

      utterance.onend = () => {
        setPlaybackMode("idle")
        setPlayingName(null)
      }
      utterance.onerror = () => {
        setPlaybackMode("idle")
        setPlayingName(null)
      }

      window.speechSynthesis.speak(utterance)
    },
    [audioSettings]
  )

  const handleSpeakCurrent = useCallback(
    (mode: "stage" | "preview") => {
      speakUtterance(
        currentGraduate.phoneticGuide,
        currentGraduate.name,
        mode
      )
      appendLog(
        currentGraduate.index,
        currentGraduate.name,
        mode === "stage" ? "Announced" : "Previewed",
        mode === "stage" ? "Main PA cue" : "Headphone preview"
      )
    },
    [appendLog, currentGraduate, speakUtterance]
  )

  const handleSavePhonetic = useCallback(
    (nextPhonetic: string) => {
      setCurrentGraduate((prev) => ({ ...prev, phoneticGuide: nextPhonetic }))
      appendLog(
        currentGraduate.index,
        currentGraduate.name,
        "Phonetic Edited",
        nextPhonetic
      )
    },
    [appendLog, currentGraduate.index, currentGraduate.name]
  )

  const handleToggleHold = useCallback(() => {
    setIsHeld((prev) => {
      const next = !prev
      appendLog(
        currentGraduate.index,
        currentGraduate.name,
        next ? "Held" : "Resumed"
      )
      return next
    })
    setIsSkipped(false)
  }, [appendLog, currentGraduate.index, currentGraduate.name])

  const handleToggleSkip = useCallback(() => {
    setIsSkipped((prev) => {
      const next = !prev
      if (next) {
        appendLog(currentGraduate.index, currentGraduate.name, "Skipped")
      }
      return next
    })
    setIsHeld(false)
  }, [appendLog, currentGraduate.index, currentGraduate.name])

  const handlePreviewStudent = useCallback(
    (student: QueueStudent) => {
      speakUtterance(
        student.phoneticGuide || student.name,
        student.name,
        "preview"
      )
      appendLog(student.number, student.name, "Previewed", "Queue preview")
    },
    [appendLog, speakUtterance]
  )

  const handleReviewStudent = useCallback(
    (student: QueueStudent) => {
      speakUtterance(
        student.phoneticGuide || student.name,
        student.name,
        "preview"
      )
      setQueueStudents((prev) =>
        prev.map((s) =>
          s.id === student.id
            ? {
                ...s,
                status: "Ready",
                confidence: Math.max(s.confidence, 97.5),
                needsReview: false,
              }
            : s
        )
      )
      appendLog(
        student.number,
        student.name,
        "Previewed",
        "Pronunciation review verified"
      )
    },
    [appendLog, speakUtterance]
  )

  const handleCueStudentOnStage = useCallback(
    (student: QueueStudent) => {
      const outgoing = currentGraduate

      setCurrentGraduate({
        id: student.id,
        index: student.number,
        total: TOTAL_GRADUATES,
        name: student.name,
        degree: student.degree === "BSc" ? "Bachelor of Science" : student.degree,
        major: student.major,
        honors: student.honors,
        confidence: student.confidence,
        phoneticGuide: student.phoneticGuide,
        verified: student.verified ?? true,
        audioReady: true,
      })

      setQueueStudents((prev) => {
        const hasOutgoing = prev.some((s) => s.id === outgoing.id)
        const withOutgoing = hasOutgoing
          ? prev.map((s) =>
              s.id === outgoing.id
                ? { ...s, status: "Announced" as const, isNext: false }
                : s
            )
          : [
              {
                id: outgoing.id,
                number: outgoing.index,
                name: outgoing.name,
                isNext: false,
                degree: outgoing.degree === "Bachelor of Science" ? "BSc" : outgoing.degree,
                major: outgoing.major,
                honors: outgoing.honors,
                confidence: outgoing.confidence,
                status: "Announced" as const,
                phoneticGuide: outgoing.phoneticGuide,
                verified: outgoing.verified,
              },
              ...prev,
            ]

        const remaining = withOutgoing.filter((s) => s.id !== student.id)
        let assignedNext = false
        return remaining.map((s) => {
          const canBeNext =
            !assignedNext && s.status !== "Announced" && s.status !== "Skipped"
          if (canBeNext) assignedNext = true
          return { ...s, isNext: canBeNext }
        })
      })

      setIsHeld(false)
      setIsSkipped(false)
      setActiveView("console")
      appendLog(student.number, student.name, "Cued Next", "Promoted to stage deck")
    },
    [appendLog, currentGraduate]
  )

  const handleMarkCompleted = useCallback(
    (student: QueueStudent) => {
      setQueueStudents((prev) => {
        let assignedNext = false
        return prev.map((s) => {
          if (s.id === student.id) {
            return { ...s, status: "Announced", isNext: false }
          }
          const canBeNext =
            !assignedNext && s.status !== "Announced" && s.status !== "Skipped"
          if (canBeNext) assignedNext = true
          return { ...s, isNext: canBeNext }
        })
      })
      appendLog(student.number, student.name, "Completed")
    },
    [appendLog]
  )

  const handleLogout = useCallback(() => {
    logout()
    navigate("/login", { replace: true })
  }, [logout, navigate])

  const completedInQueue = queueStudents.filter(
    (s) => s.status === "Announced" || s.status === "Skipped"
  ).length
  const remainingCount = Math.max(0, TOTAL_GRADUATES - currentGraduate.index - completedInQueue)

  return (
    <div className="min-h-screen lg:h-dvh lg:overflow-hidden bg-[var(--console-bg)] text-slate-100 flex flex-col font-sans">
      {/* Top Broadcast Console Header */}
      <header className="shrink-0 border-b border-[var(--console-border)] bg-[var(--console-surface)] px-4 lg:px-5">
        <div className="flex min-h-[52px] flex-wrap items-center justify-between gap-3 py-2 lg:grid lg:grid-cols-[1fr_auto_1fr] lg:py-0">
          {/* Brand & Venue */}
          <div className="flex items-center gap-2.5 min-w-0 lg:justify-self-start">
            <UMTIcon className="h-7 w-9 shrink-0" />
            <div className="min-w-0">
              <div className="font-[var(--font-geist)] text-sm font-semibold text-white tracking-tight truncate">
                CRNS Stage Console
              </div>
              <div className="text-[11px] text-slate-400 truncate">
                Dewan Sultan Mizan
              </div>
            </div>
          </div>

          {/* Functional View Switcher */}
          <nav
            aria-label="Console views"
            className="order-3 w-full overflow-x-auto lg:order-2 lg:w-auto lg:justify-self-center"
          >
            <div
              role="tablist"
              aria-label="Operator console sections"
              className="mx-auto flex w-max items-center gap-1 rounded-lg border border-[var(--console-border)] bg-[var(--console-bg)] p-1"
            >
              {CONSOLE_TABS.map((tab) => {
                const isActive = activeView === tab.id
                return (
                  <button
                    key={tab.id}
                    type="button"
                    role="tab"
                    aria-selected={isActive}
                    onClick={() => setActiveView(tab.id)}
                    className={`rounded-md px-3 py-1.5 text-xs font-medium whitespace-nowrap transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--console-cue)] cursor-pointer ${
                      isActive
                        ? "bg-[var(--console-cue)] text-white shadow-xs"
                        : "text-slate-300 hover:bg-[var(--console-elevated)] hover:text-white"
                    }`}
                  >
                    {tab.label}
                  </button>
                )
              })}
            </div>
          </nav>

          {/* Right Telemetry & Audio Chip */}
          <div className="order-2 flex items-center gap-2.5 text-xs shrink-0 lg:order-3 lg:justify-self-end">
            <div className="hidden sm:flex items-center gap-1.5 rounded-md border border-[var(--console-border)] bg-[var(--console-bg)] px-2.5 py-1 text-slate-300 tabular-nums">
              <span className="text-slate-400">Progress</span>
              <span className="font-semibold text-white">
                {currentGraduate.index} / {currentGraduate.total}
              </span>
            </div>

            <button
              type="button"
              onClick={() => setActiveView("audio")}
              className={`inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1 font-medium transition-colors cursor-pointer ${
                audioSettings.isMuted
                  ? "border-[var(--console-warn)]/40 bg-[#2a2112] text-[#f5d076]"
                  : "border-[var(--console-border)] bg-[var(--console-elevated)] text-slate-200 hover:bg-[#232a38]"
              }`}
              title="Open voice & stage audio settings"
            >
              <HugeiconsIcon
                icon={audioSettings.isMuted ? VolumeMute01Icon : VolumeHighIcon}
                size={14}
                strokeWidth={2}
                className={
                  audioSettings.isMuted
                    ? "text-[var(--console-warn)]"
                    : "text-[var(--console-ready)]"
                }
              />
              <span className="tabular-nums">
                {audioSettings.isMuted ? "Muted" : `${audioSettings.volume}%`}
              </span>
            </button>

            <button
              type="button"
              onClick={handleLogout}
              className="inline-flex items-center gap-1.5 rounded-md border border-[var(--console-border)] bg-[var(--console-elevated)] px-2.5 py-1 font-medium text-slate-200 hover:bg-[#232a38] hover:text-white transition-colors cursor-pointer"
              title="Sign out"
            >
              <HugeiconsIcon icon={Logout01Icon} size={14} strokeWidth={2} />
              <span className="hidden sm:inline">Sign out</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Console Workspace */}
      <main className="flex-1 min-h-0 flex flex-col">
        {activeView === "console" && (
          <div className="flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-[minmax(0,1.35fr)_minmax(340px,1fr)]">
            {/* Left Stage Bay */}
            <div className="min-w-0 p-3.5 sm:p-4 lg:p-5 flex flex-col gap-4 border-b lg:border-b-0 lg:border-r border-[var(--console-border)] lg:overflow-y-auto">
              <LiveVideoFeed streamUrl="http://localhost:8000/video_feed" />
              <ReadyToAnnounceCard
                key={currentGraduate.id}
                graduate={currentGraduate}
                playbackMode={playbackMode}
                isHeld={isHeld}
                isSkipped={isSkipped}
                onSpeak={handleSpeakCurrent}
                onSavePhonetic={handleSavePhonetic}
                onToggleHold={handleToggleHold}
                onToggleSkip={handleToggleSkip}
              />
            </div>

            {/* Right Queue & Audio Bay */}
            <div className="min-w-0 min-h-0 p-3.5 sm:p-4 lg:p-5 bg-[#0f1319] flex flex-col">
              <InQueueStudents
                students={queueStudents}
                remainingCount={remainingCount}
                audioSettings={audioSettings}
                isPlayingAudio={playbackMode !== "idle"}
                playingName={playingName}
                onPreviewStudent={handlePreviewStudent}
                onReviewStudent={handleReviewStudent}
                onCueNext={handleCueStudentOnStage}
                onMarkCompleted={handleMarkCompleted}
                onVolumeChange={(volume) =>
                  setAudioSettings((prev) => ({
                    ...prev,
                    volume,
                    isMuted: volume === 0,
                  }))
                }
                onToggleMute={() =>
                  setAudioSettings((prev) => ({
                    ...prev,
                    isMuted: !prev.isMuted,
                  }))
                }
                onOpenRoster={() => setActiveView("roster")}
                onOpenAudioSettings={() => setActiveView("audio")}
              />
            </div>
          </div>
        )}

        {activeView === "roster" && (
          <GraduateRosterView
            students={queueStudents}
            currentGraduateId={currentGraduate.id}
            onPreviewStudent={handlePreviewStudent}
            onCueStudent={handleCueStudentOnStage}
            onBackToConsole={() => setActiveView("console")}
          />
        )}

        {activeView === "audio" && (
          <VoiceAudioView
            audioSettings={audioSettings}
            onUpdateAudio={(patch) =>
              setAudioSettings((prev) => ({ ...prev, ...patch }))
            }
            onTestVoice={() =>
              speakUtterance(
                currentGraduate.phoneticGuide,
                currentGraduate.name,
                "preview"
              )
            }
            onBackToConsole={() => setActiveView("console")}
          />
        )}

        {activeView === "log" && (
          <CeremonyLogView
            entries={ceremonyLog}
            onBackToConsole={() => setActiveView("console")}
          />
        )}
      </main>
    </div>
  )
}
