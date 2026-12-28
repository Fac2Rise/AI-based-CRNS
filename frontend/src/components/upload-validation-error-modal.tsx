import { HugeiconsIcon } from "@hugeicons/react"
import {
  Cancel01Icon,
  Download01Icon,
  FileCorruptIcon,
  Upload01Icon,
} from "@hugeicons/core-free-icons"

import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@/components/ui/dialog"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { cn } from "@/lib/utils"

export type ValidationErrorTone = "error" | "warning"

export interface UploadValidationErrorItem {
  row: string
  column: string
  submittedValue: string | null
  errorType: string
  suggestedFix: string
  tone?: ValidationErrorTone
}

export interface UploadValidationReport {
  fileName: string
  fileSize: string
  uploadedAt: string
  validRowsCount: number
  failedRowsCount: number
  importedCount: number
  errors: UploadValidationErrorItem[]
}

export interface RawUploadValidationItem {
  row?: number | string | null
  rowNumber?: number | string | null
  line?: number | string | null
  column?: string | null
  field?: string | null
  submittedValue?: string | number | null
  value?: string | number | null
  errorType?: string | null
  type?: string | null
  code?: string | null
  suggestedFix?: string | null
  suggestion?: string | null
  message?: string | null
  tone?: ValidationErrorTone
}

export interface RawUploadErrorPayload {
  fileName?: string
  fileSize?: string | number
  uploadDate?: string | number[]
  validRows?: number
  validRowsCount?: number
  failedRows?: number
  failedRowsCount?: number
  importedRows?: number
  importedCount?: number
  recordsProcessed?: number
  errorMessage?: string | null
  message?: string | null
  errors?: RawUploadValidationItem[]
  validationErrors?: RawUploadValidationItem[]
}

function inferErrorTone(errorType: string): ValidationErrorTone {
  const normalized = errorType.toLowerCase()
  if (
    normalized.includes("invalid") ||
    normalized.includes("unknown") ||
    normalized.includes("mismatch") ||
    normalized.includes("warning")
  ) {
    return "warning"
  }
  return "error"
}

function inferSuggestedFix(
  errorType: string,
  column: string,
  fallbackMessage: string
): string {
  const lowerType = errorType.toLowerCase()
  const lowerCol = column.toLowerCase()

  if (lowerType.includes("duplicate")) {
    return "Student ID already exists in master table. Remove duplicate row or enable update mode."
  }
  if (lowerCol.includes("faculty") && lowerType.includes("invalid")) {
    return "Must match an official UMT faculty name (e.g., Faculty of Maritime Studies (FPM))."
  }
  if (lowerType.includes("missing")) {
    if (lowerCol.includes("name")) {
      return "Full name cannot be blank. Add the official student name before re-uploading."
    }
    return `Required column "${column}" cannot be blank. Fill in a valid value before re-uploading.`
  }
  if (lowerCol.includes("photo")) {
    return "Ensure the image exists inside the photos/ folder and matches the refPhotoPath value."
  }
  return fallbackMessage
}

function parseSingleErrorLine(
  rawLine: string,
  index: number
): UploadValidationErrorItem {
  const cleaned = rawLine.trim().replace(/^[-•*]\s*/, "")

  const rowMatch = cleaned.match(/\b(?:row|line)\s*#?\s*(\d+)\b/i)
  const rowLabel = rowMatch ? `Row ${rowMatch[1]}` : `Issue ${index + 1}`

  const columnPatterns: { regex: RegExp; column: string }[] = [
    { regex: /\b(student_id|studentid|matric[_\s]?number|matric)\b/i, column: "student_id" },
    { regex: /\b(full_name|fullname|student_name|studentname)\b/i, column: "full_name" },
    { regex: /\b(faculty)\b/i, column: "faculty" },
    { regex: /\b(programme|program)\b/i, column: "programme" },
    { regex: /\b(refphotopath|ref_photo_path|photo)\b/i, column: "refPhotoPath" },
    { regex: /\b(csv|zip|header|archive|file)\b/i, column: "file" },
  ]

  let detectedColumn = "file"
  for (const entry of columnPatterns) {
    if (entry.regex.test(cleaned)) {
      detectedColumn = entry.column
      break
    }
  }

  let errorType = "Validation error"
  if (/duplicate|already exists/i.test(cleaned)) {
    errorType = "Duplicate ID"
  } else if (/missing|blank|empty|required/i.test(cleaned)) {
    errorType = "Missing required"
  } else if (/invalid.*faculty|unknown.*faculty|faculty.*invalid/i.test(cleaned)) {
    errorType = "Invalid faculty"
  } else if (/invalid|unsupported|malformed|corrupt|format/i.test(cleaned)) {
    errorType = "Invalid format"
  } else if (/not found|missing photo/i.test(cleaned)) {
    errorType = "Missing asset"
  }

  const quotedMatch = cleaned.match(/['"`]([^'"`]+)['"`]/)
  const colonValueMatch = cleaned.match(
    /(?:value|id|matric)\s*[:=]\s*([A-Za-z0-9._-]+)/i
  )
  const isEmptyValue = /missing|blank|empty/i.test(cleaned)
  const submittedValue = isEmptyValue
    ? null
    : quotedMatch?.[1]?.trim() || colonValueMatch?.[1]?.trim() || "—"

  return {
    row: rowLabel,
    column: detectedColumn,
    submittedValue,
    errorType,
    suggestedFix: inferSuggestedFix(errorType, detectedColumn, cleaned),
    tone: inferErrorTone(errorType),
  }
}

export function buildUploadValidationReport(params: {
  fileName: string
  fileSize: string
  uploadedAt: string
  payload?: RawUploadErrorPayload | null
  fallbackMessage?: string
}): UploadValidationReport {
  const { fileName, fileSize, uploadedAt, payload, fallbackMessage } = params

  const rawItems = payload?.validationErrors ?? payload?.errors ?? []
  let errors: UploadValidationErrorItem[]

  if (Array.isArray(rawItems) && rawItems.length > 0) {
    errors = rawItems.map((item, idx) => {
      const rawRow = item.row ?? item.rowNumber ?? item.line
      const rowLabel =
        rawRow !== undefined && rawRow !== null && String(rawRow).trim() !== ""
          ? /^\d+$/.test(String(rawRow).trim())
            ? `Row ${String(rawRow).trim()}`
            : String(rawRow).trim()
          : `Issue ${idx + 1}`

      const column = (item.column || item.field || "file").trim()
      const errorType = (
        item.errorType ||
        item.type ||
        item.code ||
        "Validation error"
      ).trim()
      const rawSubmitted = item.submittedValue ?? item.value
      const submittedValue =
        rawSubmitted === undefined ||
        rawSubmitted === null ||
        String(rawSubmitted).trim() === ""
          ? null
          : String(rawSubmitted)
      const suggestedFix = (
        item.suggestedFix ||
        item.suggestion ||
        item.message ||
        inferSuggestedFix(errorType, column, "Review this row and re-upload.")
      ).trim()

      return {
        row: rowLabel,
        column,
        submittedValue,
        errorType,
        suggestedFix,
        tone: item.tone ?? inferErrorTone(errorType),
      }
    })
  } else {
    const rawMessage =
      payload?.errorMessage?.trim() ||
      payload?.message?.trim() ||
      fallbackMessage?.trim() ||
      "The uploaded archive failed validation checks. Please verify the CSV columns and photo paths, then try again."

    const segments = rawMessage
      .split(/\r?\n|;\s+(?=row\s*\d+|line\s*\d+)/i)
      .map((s) => s.trim())
      .filter(Boolean)

    errors = segments.map((segment, index) =>
      parseSingleErrorLine(segment, index)
    )
  }

  const failedRowsCount =
    typeof payload?.failedRowsCount === "number"
      ? payload.failedRowsCount
      : typeof payload?.failedRows === "number"
        ? payload.failedRows
        : errors.length

  const validRowsCount =
    typeof payload?.validRowsCount === "number"
      ? payload.validRowsCount
      : typeof payload?.validRows === "number"
        ? payload.validRows
        : 0

  const importedCount =
    typeof payload?.importedCount === "number"
      ? payload.importedCount
      : typeof payload?.importedRows === "number"
        ? payload.importedRows
        : typeof payload?.recordsProcessed === "number"
          ? payload.recordsProcessed
          : 0

  return {
    fileName,
    fileSize,
    uploadedAt,
    validRowsCount,
    failedRowsCount,
    importedCount,
    errors,
  }
}

function escapeCsvCell(value: string): string {
  if (/[",\r\n]/.test(value)) {
    return `"${value.replace(/"/g, '""')}"`
  }
  return value
}

function downloadErrorReportCsv(report: UploadValidationReport): void {
  const headers = [
    "Row",
    "Column",
    "Submitted Value",
    "Error Type",
    "Suggested Fix",
  ]
  const rows = report.errors.map((err) => [
    err.row,
    err.column,
    err.submittedValue ?? "(empty)",
    err.errorType,
    err.suggestedFix,
  ])

  const csvLines = [
    headers.map(escapeCsvCell).join(","),
    ...rows.map((cells) => cells.map(escapeCsvCell).join(",")),
  ]
  const blob = new Blob(["\uFEFF" + csvLines.join("\r\n")], {
    type: "text/csv;charset=utf-8;",
  })
  const url = URL.createObjectURL(blob)
  const baseName = report.fileName.replace(/\.[^/.]+$/, "") || "upload"
  const link = document.createElement("a")
  link.href = url
  link.download = `${baseName}_validation_errors.csv`
  document.body.appendChild(link)
  link.click()
  link.remove()
  URL.revokeObjectURL(url)
}

interface UploadValidationErrorModalProps {
  open: boolean
  report: UploadValidationReport | null
  onOpenChange: (open: boolean) => void
  onReupload: () => void
}

export function UploadValidationErrorModal({
  open,
  report,
  onOpenChange,
  onReupload,
}: UploadValidationErrorModalProps) {
  if (!report) return null

  const errorCount = report.errors.length

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        showCloseButton={false}
        className="w-[calc(100%-2rem)] max-w-4xl p-0 gap-0 overflow-hidden rounded-2xl border bg-card shadow-xl sm:p-0"
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-4 border-b border-border px-5 sm:px-6 py-4 sm:py-5">
          <div className="flex items-start gap-3.5 min-w-0">
            <div className="size-10 shrink-0 rounded-xl bg-[#FDF2F0] dark:bg-red-950/50 text-[#B43C2F] dark:text-red-400 flex items-center justify-center">
              <HugeiconsIcon
                icon={FileCorruptIcon}
                size={20}
                strokeWidth={1.9}
              />
            </div>

            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2.5">
                <DialogTitle className="text-base sm:text-lg font-bold tracking-tight text-foreground">
                  Upload validation errors
                </DialogTitle>
                <span className="inline-flex items-center gap-1 rounded-full bg-[#FDF2F0] dark:bg-red-950/60 px-2.5 py-0.5 text-xs font-semibold text-[#B43C2F] dark:text-red-300 tabular-nums">
                  <span aria-hidden="true">!</span>
                  {errorCount}{" "}
                  {errorCount === 1 ? "validation error" : "validation errors"}
                </span>
              </div>
              <DialogDescription className="text-xs sm:text-sm text-muted-foreground mt-0.5 truncate tabular-nums">
                {report.fileName} · {report.fileSize} · Uploaded{" "}
                {report.uploadedAt}
              </DialogDescription>
            </div>
          </div>

          <button
            type="button"
            onClick={() => onOpenChange(false)}
            aria-label="Close validation errors dialog"
            className="size-8 shrink-0 rounded-lg bg-muted/60 hover:bg-muted text-muted-foreground hover:text-foreground flex items-center justify-center transition-colors cursor-pointer"
          >
            <HugeiconsIcon icon={Cancel01Icon} size={16} strokeWidth={2} />
          </button>
        </div>

        {/* Body */}
        <div className="flex flex-col gap-5 px-5 sm:px-6 py-5 max-h-[65vh] overflow-y-auto">
          {/* 3 Summary Stat Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
            <div className="rounded-xl border border-emerald-200/90 bg-[#EDF8F1] dark:border-emerald-900/70 dark:bg-emerald-950/35 px-4 py-3.5">
              <p className="text-xl font-bold tracking-tight text-[#1B6B46] dark:text-emerald-300 tabular-nums">
                {report.validRowsCount.toLocaleString()}
              </p>
              <p className="text-xs text-[#2B7A54] dark:text-emerald-400/90 mt-1">
                Valid rows detected
              </p>
            </div>

            <div className="rounded-xl border border-red-200/90 bg-[#FEF2F0] dark:border-red-900/70 dark:bg-red-950/35 px-4 py-3.5">
              <p className="text-xl font-bold tracking-tight text-[#B43C2F] dark:text-red-300 tabular-nums">
                {report.failedRowsCount.toLocaleString()}{" "}
                {report.failedRowsCount === 1 ? "row" : "rows"}
              </p>
              <p className="text-xs text-[#C24B3E] dark:text-red-400/90 mt-1">
                Failed validation checks
              </p>
            </div>

            <div className="rounded-xl border border-border bg-[#F8FAFC] dark:bg-muted/35 px-4 py-3.5">
              <p className="text-xl font-bold tracking-tight text-foreground tabular-nums">
                {report.importedCount.toLocaleString()} imported
              </p>
              <p className="text-xs text-muted-foreground mt-1">
                Existing master data stayed safe
              </p>
            </div>
          </div>

          {/* Errors Table */}
          <div className="overflow-x-auto rounded-xl border border-border">
            <Table>
              <TableHeader className="bg-[#F8FAFC] dark:bg-muted/40">
                <TableRow className="bg-[#F8FAFC] hover:bg-[#F8FAFC] dark:bg-muted/40 dark:hover:bg-muted/40">
                  <TableHead className="px-4 py-3 text-xs font-semibold text-muted-foreground whitespace-nowrap">
                    Row
                  </TableHead>
                  <TableHead className="px-4 py-3 text-xs font-semibold text-muted-foreground whitespace-nowrap">
                    Column
                  </TableHead>
                  <TableHead className="px-4 py-3 text-xs font-semibold text-muted-foreground whitespace-nowrap">
                    Submitted value
                  </TableHead>
                  <TableHead className="px-4 py-3 text-xs font-semibold text-muted-foreground whitespace-nowrap">
                    Error type
                  </TableHead>
                  <TableHead className="px-4 py-3 text-xs font-semibold text-muted-foreground">
                    Suggested fix
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {report.errors.map((item, index) => {
                  const isWarning = item.tone === "warning"
                  return (
                    <TableRow
                      key={`${item.row}-${item.column}-${index}`}
                      className="align-middle"
                    >
                      <TableCell className="px-4 py-3.5 text-sm font-semibold text-foreground whitespace-nowrap tabular-nums">
                        {item.row}
                      </TableCell>
                      <TableCell className="px-4 py-3.5 whitespace-nowrap">
                        <span className="inline-flex items-center rounded-md border border-border bg-muted/40 px-2 py-0.5 font-mono text-xs text-foreground/85">
                          {item.column}
                        </span>
                      </TableCell>
                      <TableCell className="px-4 py-3.5 whitespace-nowrap">
                        {item.submittedValue === null ? (
                          <span className="text-sm text-[#B43C2F] dark:text-red-400">
                            (empty)
                          </span>
                        ) : (
                          <span className="text-sm font-medium text-foreground">
                            {item.submittedValue}
                          </span>
                        )}
                      </TableCell>
                      <TableCell className="px-4 py-3.5 whitespace-nowrap">
                        <span
                          className={cn(
                            "inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold",
                            isWarning
                              ? "bg-[#FEF5E7] text-[#A4610A] dark:bg-amber-950/60 dark:text-amber-300"
                              : "bg-[#FDF2F0] text-[#B43C2F] dark:bg-red-950/60 dark:text-red-300"
                          )}
                        >
                          {item.errorType}
                        </span>
                      </TableCell>
                      <TableCell className="px-4 py-3.5 text-sm text-muted-foreground whitespace-normal leading-relaxed min-w-[260px]">
                        {item.suggestedFix}
                      </TableCell>
                    </TableRow>
                  )
                })}
              </TableBody>
            </Table>
          </div>
        </div>

        {/* Footer */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border px-5 sm:px-6 py-4 bg-card">
          <button
            type="button"
            onClick={() => downloadErrorReportCsv(report)}
            className="inline-flex items-center gap-2 text-sm font-semibold text-[#5B4CE6] hover:text-[#4C3DD4] dark:text-purple-300 transition-colors cursor-pointer"
          >
            <HugeiconsIcon icon={Download01Icon} size={16} strokeWidth={2} />
            Download error report (.csv)
          </button>

          <div className="flex items-center gap-2.5 ml-auto">
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
              className="h-10 px-4 text-sm font-semibold cursor-pointer"
            >
              Close
            </Button>
            <Button
              type="button"
              onClick={onReupload}
              className="h-10 px-4 gap-2 rounded-lg bg-[#5B4CE6] text-white hover:bg-[#4C3DD4] text-sm font-semibold cursor-pointer"
            >
              <HugeiconsIcon icon={Upload01Icon} size={16} strokeWidth={2} />
              Re-upload fixed CSV
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  )
}
