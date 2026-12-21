import React, { useEffect, useState } from "react"

type UploadMode = "image" | "data"

function formatFileSize(bytes: number) {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`
}

export default function UploadPhoto({
  className = "",
  onFileSelect,
  mode = "image",
  accept,
  maxSizeMB,
  supportedFormatsLabel,
}: {
  className?: string
  onFileSelect?: (file: File | null) => void
  mode?: UploadMode
  accept?: string
  maxSizeMB?: number
  supportedFormatsLabel?: string
}) {
  const [file, setFile] = useState<File | null>(null)
  const [preview, setPreview] = useState<string | null>(null)
  const [isDragging, setIsDragging] = useState(false)

  useEffect(() => {
    return () => {
      if (preview) URL.revokeObjectURL(preview)
    }
  }, [preview])

  const isDataMode = mode === "data"
  const resolvedAccept =
    accept ??
    (isDataMode ? ".zip,application/zip,application/x-zip-compressed" : "image/*")
  const resolvedMaxSizeMB = maxSizeMB ?? (isDataMode ? 50 : 10)
  const resolvedFormatsLabel =
    supportedFormatsLabel ?? (isDataMode ? "ZIP" : "JPG, PNG, WEBP")

  const handleFile = (selectedFile: File) => {
    if (isDataMode) {
      const lowerName = selectedFile.name.toLowerCase()
      const isValidDataFile =
        lowerName.endsWith(".zip") ||
        selectedFile.type === "application/zip" ||
        selectedFile.type === "application/x-zip-compressed" ||
        selectedFile.type === "multipart/x-zip"

      if (!isValidDataFile) {
        alert("Please upload a ZIP file.")
        return
      }

      if (selectedFile.size > resolvedMaxSizeMB * 1024 * 1024) {
        alert(`File size exceeds the ${resolvedMaxSizeMB}MB limit.`)
        return
      }

      setFile(selectedFile)
      setPreview(null)
      onFileSelect?.(selectedFile)
      return
    }

    if (!selectedFile.type.startsWith("image/")) {
      alert("Please upload an image file (JPG, PNG, WEBP).")
      return
    }
    setFile(selectedFile)
    setPreview(URL.createObjectURL(selectedFile))
    onFileSelect?.(selectedFile)
  }

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const selected = e.target.files?.[0]
    if (selected) handleFile(selected)
  }

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault()
    setIsDragging(false)
    const droppedFile = e.dataTransfer.files?.[0]
    if (droppedFile) handleFile(droppedFile)
  }

  const handleRemove = (e: React.MouseEvent) => {
    e.stopPropagation()
    setFile(null)
    setPreview(null)
    onFileSelect?.(null)
  }

  const hasUploadedFile = isDataMode ? Boolean(file) : Boolean(preview)

  return (
    <div className={`group/dropzone flex flex-1 flex-col min-h-[160px] w-full ${className}`}>
      <div
        onDragOver={(e) => {
          e.preventDefault()
          setIsDragging(true)
        }}
        onDragLeave={() => setIsDragging(false)}
        onDrop={handleDrop}
        className={`relative flex h-full w-full flex-1 flex-col items-center justify-center rounded-xl border-2 border-dashed p-4 sm:p-6 transition-all ${
          isDragging
            ? "border-primary bg-[#BFAAD9]/30 scale-[1.01]"
            : "border-[#BFAAD9] bg-[#BFAAD9]/15 hover:border-[#663DA6]"
        }`}
      >
        {hasUploadedFile ? (
          isDataMode ? (
            /* Selected ZIP archive state */
            <div className="relative flex flex-col items-center gap-2 sm:gap-3 p-2">
              <div className="flex h-14 w-14 sm:h-16 sm:w-16 items-center justify-center rounded-xl bg-[#BFAAD9]/40 border border-[#BFAAD9]">
                <svg
                  className="h-7 w-7 sm:h-8 sm:w-8 text-[#663DA6]"
                  fill="none"
                  viewBox="0 0 24 24"
                  stroke="currentColor"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth="2"
                    d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"
                  />
                </svg>
              </div>
              <div className="text-center">
                <p className="text-xs sm:text-sm font-medium text-foreground truncate max-w-[260px]">
                  {file?.name}
                </p>
                {file && (
                  <p className="text-[11px] sm:text-xs text-[#756E83]">
                    {formatFileSize(file.size)}
                  </p>
                )}
              </div>
              <button
                type="button"
                onClick={handleRemove}
                className="text-xs font-semibold text-destructive hover:underline cursor-pointer"
              >
                Remove file
              </button>
            </div>
          ) : (
            /* Preview state after photo is uploaded */
            <div className="relative flex flex-col items-center gap-2 sm:gap-3 p-2">
              <img
                src={preview!}
                alt="Uploaded reference"
                className="h-24 w-24 sm:h-32 sm:w-32 rounded-lg object-cover shadow-md border"
              />
              <p className="text-xs sm:text-sm font-medium text-foreground truncate max-w-[200px]">
                {file?.name}
              </p>
              <button
                type="button"
                onClick={handleRemove}
                className="text-xs font-semibold text-destructive hover:underline cursor-pointer"
              >
                Remove photo
              </button>
            </div>
          )
        ) : (
          /* Upload prompt state */
          <>
            <input
              type="file"
              accept={resolvedAccept}
              onChange={handleChange}
              className="absolute inset-0 z-50 h-full w-full cursor-pointer opacity-0"
            />
            <div className="space-y-3 sm:space-y-4 text-center pointer-events-none p-2">
              <div className="mx-auto flex h-12 w-12 sm:h-16 sm:w-16 items-center justify-center rounded-full bg-[#BFAAD9]/50">
                <svg
                  className="h-6 w-6 sm:h-8 sm:w-8 text-[#663DA6]"
                  fill="none"
                  viewBox="0 0 24 24"
                  stroke="currentColor"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth="2"
                    d="M9 13h6m-3-3v6m5 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"
                  />
                </svg>
              </div>

              <div className="space-y-1">
                <p className="text-sm sm:text-base font-medium text-foreground">
                  Drop your files here or <span className="text-[#663DA6] underline">browse</span>
                </p>
                <p className="text-xs sm:text-sm text-[#756E83]">
                  Supports: {resolvedFormatsLabel}
                </p>
                <p className="text-[11px] sm:text-xs text-[#756E83]">
                  Max file size: {resolvedMaxSizeMB}MB
                </p>
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  )
}

