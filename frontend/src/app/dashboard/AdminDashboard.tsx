import { useRef, useState } from "react"
import axios from "axios"
import { useQuery, useQueryClient } from "@tanstack/react-query"
import { AppSidebar } from "@/components/app-sidebar"
import { SiteHeader } from "@/components/site-header"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { SidebarInset, SidebarProvider } from "@/components/ui/sidebar"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import UploadPhoto from "@/components/ui/uploadPhoto"
import {
  UploadValidationErrorModal,
  buildUploadValidationReport,
  type RawUploadErrorPayload,
  type UploadValidationReport,
} from "@/components/upload-validation-error-modal"
import { api } from "@/lib/api"
import { queryKeys } from "@/lib/query-client"

type UploadStatus = "Completed" | "Processing" | "Failed"

interface StudentFileRecord {
  id: number | string
  fileName: string
  fileSize: string | number
  fileSizeBytes?: number
  contentType?: string
  status: UploadStatus | string
  uploadDate: string | number[]
  recordsProcessed?: number | null
  errorMessage?: string | null
}

const STATUS_BADGE_STYLES: Record<UploadStatus, string> = {
  Completed: "border-emerald-200 bg-emerald-50 text-emerald-700",
  Processing: "border-amber-200 bg-amber-50 text-amber-700",
  Failed: "border-red-200 bg-red-50 text-red-700",
}

function formatFileSize(fileSize: string | number | null | undefined): string {
  if (typeof fileSize === "string") return fileSize
  if (typeof fileSize !== "number" || Number.isNaN(fileSize) || fileSize < 0) {
    return "0 B"
  }
  if (fileSize < 1024) return `${fileSize} B`
  if (fileSize < 1024 * 1024) return `${(fileSize / 1024).toFixed(1)} KB`
  return `${(fileSize / (1024 * 1024)).toFixed(2)} MB`
}

function formatUploadDate(uploadDate: string | number[] | null | undefined): string {
  if (!uploadDate) return "—"

  let date: Date | null = null
  if (Array.isArray(uploadDate) && uploadDate.length >= 3) {
    const [year, month, day, hour = 0, minute = 0, second = 0] = uploadDate
    date = new Date(year, month - 1, day, hour, minute, second)
  } else if (typeof uploadDate === "string") {
    const parsed = new Date(uploadDate)
    if (!Number.isNaN(parsed.getTime())) {
      date = parsed
    } else {
      return uploadDate
    }
  }

  if (!date || Number.isNaN(date.getTime())) {
    return String(uploadDate)
  }

  const datePart = new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  }).format(date)
  const timePart = new Intl.DateTimeFormat("en-US", {
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
  }).format(date)

  return `${datePart} • ${timePart}`
}

function formatUploadedAtForModal(
  uploadDate: string | number[] | Date | null | undefined
): string {
  let date: Date | null = null
  if (uploadDate instanceof Date) {
    date = uploadDate
  } else if (Array.isArray(uploadDate) && uploadDate.length >= 3) {
    const [year, month, day, hour = 0, minute = 0, second = 0] = uploadDate
    date = new Date(year, month - 1, day, hour, minute, second)
  } else if (typeof uploadDate === "string") {
    const parsed = new Date(uploadDate)
    if (!Number.isNaN(parsed.getTime())) {
      date = parsed
    } else {
      return uploadDate
    }
  }

  if (!date || Number.isNaN(date.getTime())) {
    date = new Date()
  }

  const datePart = new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  }).format(date)
  const timePart = new Intl.DateTimeFormat("en-US", {
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
  }).format(date)

  return `${datePart} at ${timePart}`
}

function extractFileName(contentDisposition: string | undefined, fallback: string) {
  if (!contentDisposition) return fallback
  const utf8Match = contentDisposition.match(/filename\*=UTF-8''([^;]+)/i)
  if (utf8Match?.[1]) {
    try {
      return decodeURIComponent(utf8Match[1].trim())
    } catch {
      return utf8Match[1].trim()
    }
  }
  const asciiMatch = contentDisposition.match(/filename="?([^";]+)"?/i)
  return asciiMatch?.[1]?.trim() || fallback
}

function DownloadFileButton({
  endpoint = "/api/file/sample-zip",
  fileName = "sample_students.zip",
  label = "Download Sample ZIP",
  className = "",
}: {
  endpoint?: string
  fileName?: string
  label?: string
  className?: string
}) {
  const [isDownloading, setIsDownloading] = useState(false)

  const handleDownload = async () => {
    if (isDownloading) return
    setIsDownloading(true)
    try {
      const response = await api.get<Blob>(endpoint, {
        responseType: "blob",
      })
      const contentDispositionHeader = response.headers["content-disposition"]
      const contentDisposition =
        typeof contentDispositionHeader === "string"
          ? contentDispositionHeader
          : undefined
      const resolvedFileName = extractFileName(contentDisposition, fileName)
      const contentTypeHeader = response.headers["content-type"]
      const contentType =
        typeof contentTypeHeader === "string"
          ? contentTypeHeader
          : "application/octet-stream"
      const blob = new Blob([response.data], { type: contentType })
      const url = URL.createObjectURL(blob)
      const link = document.createElement("a")
      link.href = url
      link.download = resolvedFileName
      document.body.appendChild(link)
      link.click()
      link.remove()
      URL.revokeObjectURL(url)
    } catch (error) {
      console.error("Failed to download file:", error)
      alert("Failed to download file. Please try again.")
    } finally {
      setIsDownloading(false)
    }
  }

  return (
    <button
      type="button"
      onClick={handleDownload}
      disabled={isDownloading}
      className={`text-sm text-[#6255D9] hover:underline cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed ${className}`.trim()}
    >
      {isDownloading ? "Downloading..." : label}
    </button>
  )
}

const EMPTY_FILES: StudentFileRecord[] = []

async function fetchStudentFiles(
  signal?: AbortSignal
): Promise<StudentFileRecord[]> {
  const result = await api.get<StudentFileRecord[]>("/api/file", { signal })
  return Array.isArray(result.data) ? result.data : []
}

export default function AdminDashboard() {
    const queryClient = useQueryClient()
    const uploadSectionRef = useRef<HTMLDivElement | null>(null)
    const [uploadedFile, setUploadedFile] = useState<File | null>(null)
    const [isUploading, setIsUploading] = useState(false)
    const [uploadResetKey, setUploadResetKey] = useState(0)
    const [validationReport, setValidationReport] =
        useState<UploadValidationReport | null>(null)
    const [isValidationModalOpen, setIsValidationModalOpen] = useState(false)
    const {
        data: studentFiles = EMPTY_FILES,
        isPending: isLoadingFiles,
        error: filesError,
        refetch: refetchStudentFiles,
    } = useQuery({
        queryKey: queryKeys.studentFiles,
        queryFn: ({ signal }) => fetchStudentFiles(signal),
    })
    const loadError = filesError ? "Failed to load recent file uploads." : null

    const handleOpenFailedUploadReport = (upload: StudentFileRecord) => {
        const report = buildUploadValidationReport({
            fileName: upload.fileName,
            fileSize: formatFileSize(upload.fileSize),
            uploadedAt: formatUploadedAtForModal(upload.uploadDate),
            payload: {
                errorMessage: upload.errorMessage,
                recordsProcessed: upload.recordsProcessed ?? 0,
            },
        })
        setValidationReport(report)
        setIsValidationModalOpen(true)
    }

    const handleReuploadFixedFile = () => {
        setIsValidationModalOpen(false)
        setUploadedFile(null)
        setUploadResetKey((prev) => prev + 1)
        uploadSectionRef.current?.scrollIntoView({
            behavior: "smooth",
            block: "center",
        })
    }

    const handleSubmit = async () => {
        if (!uploadedFile) {
            alert("Please select a ZIP file before submitting.")
            return
        }
        if (isUploading) return

        setIsUploading(true)
        try {
            const formData = new FormData()
            formData.append("file", uploadedFile)

            const response = await api.post<
                RawUploadErrorPayload & {
                    status?: string
                }
            >("/api/file/upload-file", formData)

            if (
                response.data?.status === "Failed" ||
                (Array.isArray(response.data?.errors) &&
                    response.data.errors.length > 0) ||
                (Array.isArray(response.data?.validationErrors) &&
                    response.data.validationErrors.length > 0)
            ) {
                const report = buildUploadValidationReport({
                    fileName: response.data?.fileName || uploadedFile.name,
                    fileSize: formatFileSize(
                        response.data?.fileSize ?? uploadedFile.size
                    ),
                    uploadedAt: formatUploadedAtForModal(
                        response.data?.uploadDate ?? new Date()
                    ),
                    payload: response.data,
                })
                setValidationReport(report)
                setIsValidationModalOpen(true)
                void queryClient.invalidateQueries({
                    queryKey: queryKeys.studentFiles,
                })
                return
            }

            const recordsProcessed = response.data?.recordsProcessed
            alert(
                typeof recordsProcessed === "number"
                    ? `File uploaded successfully! ${recordsProcessed} record(s) processed.`
                    : "File uploaded successfully!"
            )
            setUploadedFile(null)
            setUploadResetKey((prev) => prev + 1)
            await Promise.all([
                queryClient.invalidateQueries({ queryKey: queryKeys.studentFiles }),
                queryClient.invalidateQueries({ queryKey: queryKeys.students }),
            ])
        } catch (error) {
            console.error("Failed to upload file:", error)
            const rawPayload = axios.isAxiosError(error)
                ? (error.response?.data as RawUploadErrorPayload | string | undefined)
                : undefined
            const payloadObject: RawUploadErrorPayload | null =
                typeof rawPayload === "string"
                    ? { errorMessage: rawPayload }
                    : rawPayload && typeof rawPayload === "object"
                      ? rawPayload
                      : null

            const report = buildUploadValidationReport({
                fileName: payloadObject?.fileName || uploadedFile.name,
                fileSize: formatFileSize(
                    payloadObject?.fileSize ?? uploadedFile.size
                ),
                uploadedAt: formatUploadedAtForModal(
                    payloadObject?.uploadDate ?? new Date()
                ),
                payload: payloadObject,
                fallbackMessage:
                    error instanceof Error
                        ? error.message
                        : "Failed to upload file. Please try again.",
            })
            setValidationReport(report)
            setIsValidationModalOpen(true)

            if (axios.isAxiosError(error) && error.response?.status === 400) {
                void queryClient.invalidateQueries({ queryKey: queryKeys.studentFiles })
            }
        } finally {
            setIsUploading(false)
        }
    }

  return (
    <SidebarProvider>
      <AppSidebar />
      <SidebarInset>
        <SiteHeader
          breadcrumbs={[
            { label: "Admin" },
            { label: "File Uploads" },
          ]}
        />
        <main className="flex flex-1 flex-col min-h-[calc(100svh-3.5rem)] px-4 sm:px-6 py-4 sm:py-6 gap-6 overflow-y-auto">
            {/* Top header container */}
            <div className="shrink-0 w-full flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                    <h1 className="text-2xl font-bold py-1">File Uploads</h1>
                    <p className="text-sm text-muted-foreground">
                        Import a ZIP archive containing a CSV student sheet and a photos folder.
                    </p>
                </div>
            </div>

            <div className="shrink-0 w-full flex flex-col lg:flex-row gap-6">
                <div
                    ref={uploadSectionRef}
                    className="flex-1 lg:flex-[3] w-full min-w-0 rounded-xl border bg-card p-5 sm:p-6 flex flex-col shadow-xs min-h-0 gap-4"
                >
                    <div>
                        <h2 className="text-lg font-semibold">Upload Files</h2>
                    </div>

                    <UploadPhoto
                        key={uploadResetKey}
                        className="mt-1"
                        mode="data"
                        maxSizeMB={50}
                        onFileSelect={setUploadedFile}
                    />
                    <div className="flex justify-end">
                        <Button
                            type="button"
                            size="xl"
                            aria-label="Submit File"
                            onClick={handleSubmit}
                            disabled={!uploadedFile || isUploading}
                            className="w-fit px-5 bg-[#663DA6] text-white hover:bg-[#55318c] cursor-pointer"
                        >
                            {isUploading ? "Uploading..." : "Submit File"}
                        </Button>
                    </div>
                </div>

                <div className="flex-1 lg:flex-[1] w-full min-w-0 rounded-xl border bg-card p-5 sm:p-6 flex flex-col shadow-xs min-h-0">
                    <h2 className="text-lg font-semibold">Before you upload</h2>
                    
                    <h3 className="text-md font-semibold py-3">File Format</h3>
                    <p className="text-sm text-muted-foreground">
                        Upload a .zip file containing a CSV sheet with a refPhotoPath column and a photos/ folder with images named by studentId (e.g., photos/S70001.jpg).
                    </p>

                    <h3 className="text-md font-semibold py-3">File limits</h3>
                    <p className="text-sm text-muted-foreground">
                        The ZIP file cannot exceed a total of 50MB.
                    </p>

                    <h3 className="text-md font-semibold py-3">Data requirements</h3>
                    <p className="text-sm text-muted-foreground">
                        Use UTF-8 encoding for the CSV file. Set refPhotoPath to photos/&lt;studentId&gt;.jpg (or leave it blank if no photo is included).
                    </p>

                    <DownloadFileButton className="py-3 self-start" />
                </div>
            </div>

            {/* Recent file uploads container */}
            <div className="shrink-0 w-full rounded-xl border bg-card p-5 sm:p-6 flex flex-col shadow-xs gap-4">
                <div>
                    <h2 className="text-lg font-semibold">Recent File Uploads</h2>
                    <p className="text-sm text-muted-foreground">
                        History of recently imported ZIP archives.
                    </p>
                </div>

                <div className="overflow-hidden rounded-lg border">
                    <Table>
                        <TableHeader className="bg-[#F8FAFC]">
                            <TableRow className="bg-[#F8FAFC] hover:bg-[#F8FAFC]">
                                <TableHead className="px-4 text-[#677389]">File Name</TableHead>
                                <TableHead className="px-4 text-[#677389]">File Size</TableHead>
                                <TableHead className="px-4 text-[#677389]">Status</TableHead>
                                <TableHead className="px-4 text-[#677389]">Upload Date</TableHead>
                                <TableHead className="px-4 text-right text-[#677389]">Actions</TableHead>
                            </TableRow>
                        </TableHeader>
                        <TableBody>
                            {isLoadingFiles ? (
                                <TableRow>
                                    <TableCell
                                        colSpan={5}
                                        className="px-4 py-8 text-center text-sm text-muted-foreground"
                                    >
                                        Loading recent file uploads...
                                    </TableCell>
                                </TableRow>
                            ) : loadError && studentFiles.length === 0 ? (
                                <TableRow>
                                    <TableCell
                                        colSpan={5}
                                        className="px-4 py-8 text-center text-sm text-destructive"
                                    >
                                        <span>{loadError}</span>
                                        <button
                                            type="button"
                                            onClick={() => void refetchStudentFiles()}
                                            className="ml-2 text-[#6255D9] hover:underline cursor-pointer"
                                        >
                                            Retry
                                        </button>
                                    </TableCell>
                                </TableRow>
                            ) : studentFiles.length === 0 ? (
                                <TableRow>
                                    <TableCell
                                        colSpan={5}
                                        className="px-4 py-8 text-center text-sm text-muted-foreground"
                                    >
                                        No files uploaded yet.
                                    </TableCell>
                                </TableRow>
                            ) : (
                                studentFiles.map((upload) => (
                                    <TableRow key={upload.id}>
                                        <TableCell className="px-4 py-3 text-sm font-medium">
                                            {upload.fileName}
                                        </TableCell>
                                        <TableCell className="px-4 py-3 text-sm text-muted-foreground">
                                            {formatFileSize(upload.fileSize)}
                                        </TableCell>
                                        <TableCell className="px-4 py-3">
                                            <Badge
                                                variant="outline"
                                                className={
                                                    STATUS_BADGE_STYLES[upload.status as UploadStatus] ??
                                                    "border-border bg-muted text-muted-foreground"
                                                }
                                            >
                                                {upload.status}
                                            </Badge>
                                        </TableCell>
                                        <TableCell className="px-4 py-3 text-sm text-muted-foreground">
                                            {formatUploadDate(upload.uploadDate)}
                                        </TableCell>
                                        <TableCell className="px-4 py-3 text-right">
                                            <div className="inline-flex items-center justify-end gap-3">
                                                {upload.status === "Failed" && (
                                                    <button
                                                        type="button"
                                                        onClick={() =>
                                                            handleOpenFailedUploadReport(upload)
                                                        }
                                                        className="text-sm font-medium text-[#B43C2F] hover:underline cursor-pointer"
                                                    >
                                                        View errors
                                                    </button>
                                                )}
                                                <DownloadFileButton
                                                    endpoint={`/api/file/${upload.id}/download`}
                                                    fileName={upload.fileName}
                                                    label="Download"
                                                />
                                            </div>
                                        </TableCell>
                                    </TableRow>
                                ))
                            )}
                        </TableBody>
                    </Table>
                </div>
            </div>
        </main>

        <UploadValidationErrorModal
            open={isValidationModalOpen}
            report={validationReport}
            onOpenChange={setIsValidationModalOpen}
            onReupload={handleReuploadFixedFile}
        />
      </SidebarInset>
    </SidebarProvider>
  )
}
                    

