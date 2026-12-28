import axios from "axios"
import { api } from "@/lib/api"

export interface OllamaStatus {
  reachable: boolean
  baseUrl: string
  configuredModel: string
  modelAvailable: boolean
  availableModels: string[]
  message: string
}

export interface PhoneticGenerateResponse {
  legalName: string
  phoneticSpelling: string
  phoneticOptions: string[]
  model: string
}

export interface PhoneticBatchItemResult {
  id: number
  matricNumber: string | null
  studentName: string
  phoneticSpelling: string | null
  phoneticOptions: string[]
  status: "GENERATED" | "SKIPPED" | "FAILED"
  message: string
}

export interface PhoneticBatchResponse {
  totalProcessed: number
  generatedCount: number
  skippedCount: number
  failedCount: number
  model: string
  results: PhoneticBatchItemResult[]
}

export interface StudentPhoneticRecord {
  id: number | string
  matricNumber?: string | null
  studentName?: string | null
  programme?: string | null
  faculty?: string | null
  intakeReadiness?: string | null
  lastUpload?: string | number[] | null
  hasReferencePhotos?: boolean
  hasPronunciation?: boolean
  phoneticSpelling?: string | null
  phoneticOptions?: string[] | null
}

export async function fetchOllamaStatus(): Promise<OllamaStatus> {
  const response = await api.get<OllamaStatus>("/api/phonetics/status")
  return response.data
}

export async function generatePhonetic(
  legalName: string
): Promise<PhoneticGenerateResponse> {
  const response = await api.post<PhoneticGenerateResponse>(
    "/api/phonetics/generate",
    {
      legalName: legalName.trim(),
    }
  )
  return response.data
}

export async function generateStudentPhonetic(
  id: string | number
): Promise<StudentPhoneticRecord> {
  const response = await api.post<StudentPhoneticRecord>(
    `/api/phonetics/students/${id}/generate`
  )
  return response.data
}

export async function saveStudentPhonetic(
  id: string | number,
  phoneticSpelling: string,
  phoneticOptions?: string[]
): Promise<StudentPhoneticRecord> {
  const response = await api.patch<StudentPhoneticRecord>(
    `/api/phonetics/students/${id}`,
    phoneticOptions
      ? { phoneticSpelling, phoneticOptions }
      : { phoneticSpelling }
  )
  return response.data
}

export async function batchGeneratePhonetics(payload: {
  studentIds?: number[]
  faculty?: string
  overwriteExisting?: boolean
}): Promise<PhoneticBatchResponse> {
  const response = await api.post<PhoneticBatchResponse>(
    "/api/phonetics/batch-generate",
    payload
  )
  return response.data
}

export interface PhoneticSegment {
  text: string
  stressed: boolean
}

export function splitPhoneticSegments(guide: string): PhoneticSegment[] {
  return guide
    .split(/([A-Z]{2,})/)
    .filter((token) => token.length > 0)
    .map((token) => ({
      text: token,
      stressed: /^[A-Z]{2,}$/.test(token),
    }))
}

export function extractPhoneticError(error: unknown, fallback: string): string {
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
    return error.message || fallback
  }
  return error instanceof Error ? error.message : fallback
}
