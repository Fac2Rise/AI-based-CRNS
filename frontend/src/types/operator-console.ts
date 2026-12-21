export type ConsoleView = "console" | "roster" | "audio" | "log"

export type PlaybackMode = "idle" | "stage" | "preview"

export type QueueStudentStatus = "Ready" | "Review needed" | "Announced" | "Skipped"

export interface GraduateAnnouncement {
  id: string
  index: number
  total: number
  name: string
  degree: string
  major: string
  honors?: string
  confidence: number
  phoneticGuide: string
  verified: boolean
  audioReady: boolean
}

export interface QueueStudent {
  id: string
  number: number
  name: string
  isNext?: boolean
  degree: string
  major: string
  honors?: string
  confidence: number
  status: QueueStudentStatus
  needsReview?: boolean
  phoneticGuide: string
  verified?: boolean
}

export interface AudioSettings {
  voiceName: string
  rate: number
  volume: number
  isMuted: boolean
  outputLabel: string
}

export type CeremonyLogAction =
  | "Announced"
  | "Previewed"
  | "Skipped"
  | "Held"
  | "Resumed"
  | "Phonetic Edited"
  | "Cued Next"
  | "Completed"

export interface CeremonyLogEntry {
  id: string
  timestamp: string
  graduateNumber: number
  graduateName: string
  action: CeremonyLogAction
  detail?: string
}
