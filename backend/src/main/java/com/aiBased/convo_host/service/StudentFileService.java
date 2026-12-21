package com.aiBased.convo_host.service;

import com.aiBased.convo_host.dto.StudentFileResponse;
import com.aiBased.convo_host.dto.StudentImportRecord;
import com.aiBased.convo_host.model.StudentFile;
import com.aiBased.convo_host.repository.StudentFileRepository;
import org.springframework.stereotype.Service;
import org.springframework.web.multipart.MultipartFile;

import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.nio.ByteBuffer;
import java.nio.charset.CharacterCodingException;
import java.nio.charset.CharsetDecoder;
import java.nio.charset.CodingErrorAction;
import java.nio.charset.StandardCharsets;
import java.time.LocalDateTime;
import java.util.*;
import java.util.zip.ZipEntry;
import java.util.zip.ZipInputStream;
import java.util.zip.ZipOutputStream;

@Service
public class StudentFileService {

    public static final long MAX_FILE_SIZE_BYTES = 50L * 1024 * 1024; // 50MB
    public static final String MAX_FILE_SIZE_EXCEEDED_MESSAGE = "File size exceeds the 50MB limit.";
    public static final String ZIP_CONTENT_TYPE = "application/zip";

    private static final int MAX_ZIP_ENTRIES = 5_000;
    private static final long MAX_UNCOMPRESSED_BYTES = 100L * 1024 * 1024; // 100MB

    private static final Set<String> ALLOWED_ZIP_CONTENT_TYPES = Set.of(
            "application/zip",
            "application/x-zip-compressed",
            "multipart/x-zip",
            "application/x-zip",
            "application/octet-stream"
    );

    private static final Set<String> PHOTO_EXTENSIONS = Set.of(".jpg", ".jpeg", ".png", ".webp");

    private static final String PHOTOS_DIR = "photos/";

    private static final String SAMPLE_CSV_CONTENT = """
            studentId,legalName,degree,username,password,faculty,refPhotoPath
            S70001,Aisyah Binti Ahmad,Bachelor of Computer Science,S70001,password123,Fakulti Sains Komputer dan Mathematics,photos/S70001.jpg
            S70002,Muhammad Daniel Hakim,Bachelor of Marine Science,S70002,password123,Fakulti Sains and Sekitaran Marine,photos/S70002.jpg
            """;

    // Minimal valid 1x1 JPEG used as a placeholder in sample_students.zip
    private static final byte[] SAMPLE_JPEG_BYTES = Base64.getDecoder().decode(
            "/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAAgGBgcGBQgHBwcJCQgKDBQNDAsLDBkSEw8UHRofHh0aHBwgJC4nICIsIxwcKDcpLDAxNDQ0Hyc5PTgyPC4zNDL/"
                    + "wAALCAABAAEBAREA/8QAFAABAAAAAAAAAAAAAAAAAAAACf/EABQQAQAAAAAAAAAAAAAAAAAAAAD/2gAIAQEAAD8AVN//2Q=="
    );

    private final StudentFileRepository studentFileRepository;
    private final StudentImportService studentImportService;

    public StudentFileService(
            StudentFileRepository studentFileRepository,
            StudentImportService studentImportService) {
        this.studentFileRepository = studentFileRepository;
        this.studentImportService = studentImportService;
    }

    public StudentFileResponse processUpload(MultipartFile file) {
        ValidatedFile validated = validateAndRead(file);

        StudentFile studentFile = new StudentFile();
        studentFile.setFileName(validated.fileName());
        studentFile.setFileSize((long) validated.bytes().length);
        studentFile.setContentType(ZIP_CONTENT_TYPE);
        studentFile.setUploadDate(LocalDateTime.now());
        studentFile.setFileData(validated.bytes());

        try {
            List<StudentImportRecord> records = parseZipArchive(validated.bytes());
            studentFile.setRecordsProcessed(studentImportService.importStudents(records));
            studentFile.setStatus(StudentFile.STATUS_COMPLETED);
        } catch (Exception e) {
            studentFile.setRecordsProcessed(0);
            studentFile.setStatus(StudentFile.STATUS_FAILED);
            studentFile.setErrorMessage(truncateErrorMessage(e.getMessage()));
        }

        return StudentFileResponse.fromEntity(studentFileRepository.save(studentFile));
    }

    public List<StudentFileResponse> getRecentUploads() {
        return studentFileRepository.findAllMetadataOrderByUploadDateDesc();
    }

    public Optional<StudentFileResponse> getFileMetadata(Long id) {
        return studentFileRepository.findMetadataById(id);
    }

    public Optional<StudentFile> getFileForDownload(Long id) {
        return studentFileRepository.findById(id);
    }

    public byte[] getSampleZipBytes() {
        try (ByteArrayOutputStream baos = new ByteArrayOutputStream();
             ZipOutputStream zos = new ZipOutputStream(baos, StandardCharsets.UTF_8)) {
            writeZipEntry(zos, "students.csv", SAMPLE_CSV_CONTENT.getBytes(StandardCharsets.UTF_8));
            writeZipEntry(zos, "photos/S70001.jpg", SAMPLE_JPEG_BYTES);
            writeZipEntry(zos, "photos/S70002.jpg", SAMPLE_JPEG_BYTES);
            zos.finish();
            return baos.toByteArray();
        } catch (IOException e) {
            throw new IllegalStateException("Failed to generate sample ZIP archive.", e);
        }
    }

    private static void writeZipEntry(ZipOutputStream zos, String name, byte[] content) throws IOException {
        zos.putNextEntry(new ZipEntry(name));
        zos.write(content);
        zos.closeEntry();
    }

    private ValidatedFile validateAndRead(MultipartFile file) {
        if (file == null || file.isEmpty()) {
            throw new FileValidationException("Please upload a non-empty ZIP file.");
        }
        if (file.getSize() > MAX_FILE_SIZE_BYTES) {
            throw new FileSizeLimitExceededException(MAX_FILE_SIZE_EXCEEDED_MESSAGE);
        }

        String fileName = sanitizeFileName(file.getOriginalFilename());
        if (!fileName.toLowerCase(Locale.ROOT).endsWith(".zip")) {
            throw new FileValidationException("Unsupported file format. Only ZIP files are accepted.");
        }
        validateZipContentType(file.getContentType());

        byte[] rawBytes;
        try {
            rawBytes = file.getBytes();
        } catch (IOException e) {
            throw new FileValidationException("Failed to read uploaded file content.");
        }

        if (rawBytes.length == 0) {
            throw new FileValidationException("Uploaded file is empty.");
        }
        if (rawBytes.length > MAX_FILE_SIZE_BYTES) {
            throw new FileSizeLimitExceededException(MAX_FILE_SIZE_EXCEEDED_MESSAGE);
        }

        return new ValidatedFile(fileName, rawBytes);
    }

    private static void validateZipContentType(String rawContentType) {
        if (rawContentType == null || rawContentType.isBlank()) {
            return;
        }
        String baseContentType = rawContentType.split(";")[0].trim().toLowerCase(Locale.ROOT);
        if (!ALLOWED_ZIP_CONTENT_TYPES.contains(baseContentType)) {
            throw new FileValidationException("Invalid content type for ZIP file: " + baseContentType);
        }
    }

    private static String sanitizeFileName(String originalName) {
        if (originalName == null || originalName.isBlank()) {
            throw new FileValidationException("File name is required.");
        }
        String normalized = originalName.replace('\\', '/');
        String baseName = normalized.substring(normalized.lastIndexOf('/') + 1).trim();
        if (baseName.isEmpty()) {
            throw new FileValidationException("File name is invalid.");
        }
        return baseName;
    }

    List<StudentImportRecord> parseZipArchive(byte[] zipBytes) {
        if (!hasZipSignature(zipBytes)) {
            throw new IllegalArgumentException("Invalid or corrupted ZIP archive.");
        }

        byte[] csvBytes = null;
        Map<String, byte[]> photosByPath = new HashMap<>();
        int entryCount = 0;
        long totalUncompressed = 0;

        try (ZipInputStream zis = new ZipInputStream(new ByteArrayInputStream(zipBytes), StandardCharsets.UTF_8)) {
            ZipEntry entry;
            while ((entry = zis.getNextEntry()) != null) {
                if (++entryCount > MAX_ZIP_ENTRIES) {
                    throw new IllegalArgumentException("ZIP archive exceeds the maximum entry limit.");
                }

                String path = normalizeZipPath(entry.getName());
                if (entry.isDirectory() || path.isEmpty() || shouldIgnoreEntry(path)) {
                    zis.closeEntry();
                    continue;
                }

                String lower = path.toLowerCase(Locale.ROOT);
                if (lower.endsWith(".csv")) {
                    if (csvBytes != null) {
                        throw new IllegalArgumentException("ZIP archive must contain only one CSV file.");
                    }
                    csvBytes = readBoundedBytes(zis, totalUncompressed);
                    totalUncompressed += csvBytes.length;
                } else {
                    String photoKey = extractPhotosRelativePath(lower);
                    if (photoKey != null && isPhotoFile(photoKey)) {
                        byte[] imageBytes = readBoundedBytes(zis, totalUncompressed);
                        totalUncompressed += imageBytes.length;
                        if (imageBytes.length == 0) {
                            throw new IllegalArgumentException("Photo file '" + path + "' in ZIP archive is empty.");
                        }
                        photosByPath.put(photoKey, imageBytes);
                    }
                }
                zis.closeEntry();
            }
        } catch (IOException e) {
            throw new IllegalArgumentException("Invalid or corrupted ZIP archive: " + e.getMessage(), e);
        }

        if (csvBytes == null) {
            throw new IllegalArgumentException("ZIP archive must contain a CSV student sheet.");
        }

        List<StudentImportRecord> records = parseCsv(decodeStrictUtf8(csvBytes));
        List<StudentImportRecord> resolved = new ArrayList<>(records.size());
        for (int i = 0; i < records.size(); i++) {
            resolved.add(attachPhoto(records.get(i), photosByPath, i + 1));
        }
        return resolved;
    }

    private static StudentImportRecord attachPhoto(
            StudentImportRecord record,
            Map<String, byte[]> photosByPath,
            int rowNumber) {
        if (record.refPhotoPath() == null || record.refPhotoPath().isBlank()) {
            return record;
        }

        String normalizedRef = normalizeZipPath(record.refPhotoPath());
        String key = normalizedRef.toLowerCase(Locale.ROOT);
        if (!key.startsWith(PHOTOS_DIR)) {
            throw new IllegalArgumentException(
                    "Record " + rowNumber + ": refPhotoPath '" + record.refPhotoPath().trim()
                            + "' must point to a file inside the 'photos/' folder.");
        }

        byte[] photoBytes = photosByPath.get(key);
        if (photoBytes == null) {
            throw new IllegalArgumentException(
                    "Record " + rowNumber + ": photo '" + record.refPhotoPath().trim() + "' not found in ZIP archive.");
        }
        return record.withRefPhoto(photoBytes);
    }

    private static boolean hasZipSignature(byte[] bytes) {
        if (bytes == null || bytes.length < 4 || bytes[0] != 'P' || bytes[1] != 'K') {
            return false;
        }
        int b2 = bytes[2] & 0xFF;
        int b3 = bytes[3] & 0xFF;
        return (b2 == 0x03 && b3 == 0x04)
                || (b2 == 0x05 && b3 == 0x06)
                || (b2 == 0x07 && b3 == 0x08);
    }

    private static String normalizeZipPath(String rawPath) {
        if (rawPath == null) {
            throw new IllegalArgumentException("ZIP archive contains an entry with a missing name.");
        }
        String normalized = rawPath.replace('\\', '/').trim();
        while (normalized.startsWith("./")) {
            normalized = normalized.substring(2);
        }
        while (normalized.startsWith("/")) {
            normalized = normalized.substring(1);
        }
        while (normalized.endsWith("/")) {
            normalized = normalized.substring(0, normalized.length() - 1);
        }
        for (String segment : normalized.split("/")) {
            if ("..".equals(segment)) {
                throw new IllegalArgumentException("Invalid ZIP entry path: " + rawPath);
            }
        }
        return normalized;
    }

    private static String extractPhotosRelativePath(String lowerPath) {
        if (lowerPath.startsWith(PHOTOS_DIR)) {
            return lowerPath;
        }
        int nestedIndex = lowerPath.indexOf("/" + PHOTOS_DIR);
        return nestedIndex >= 0 ? lowerPath.substring(nestedIndex + 1) : null;
    }

    private static boolean shouldIgnoreEntry(String path) {
        String lower = path.toLowerCase(Locale.ROOT);
        if (lower.startsWith("__macosx/") || lower.equals("__macosx")) {
            return true;
        }
        int slash = lower.lastIndexOf('/');
        String baseName = slash >= 0 ? lower.substring(slash + 1) : lower;
        return baseName.startsWith("._") || baseName.equals(".ds_store") || baseName.equals("thumbs.db");
    }

    private static boolean isPhotoFile(String lowerPath) {
        return PHOTO_EXTENSIONS.stream().anyMatch(lowerPath::endsWith);
    }

    private static byte[] readBoundedBytes(ZipInputStream zis, long currentTotal) throws IOException {
        ByteArrayOutputStream out = new ByteArrayOutputStream();
        byte[] buffer = new byte[8192];
        long readForEntry = 0;
        int len;
        while ((len = zis.read(buffer)) != -1) {
            readForEntry += len;
            if (currentTotal + readForEntry > MAX_UNCOMPRESSED_BYTES) {
                throw new IllegalArgumentException("ZIP archive uncompressed size exceeds the 100MB safety limit.");
            }
            out.write(buffer, 0, len);
        }
        return out.toByteArray();
    }

    private static String decodeStrictUtf8(byte[] bytes) {
        CharsetDecoder decoder = StandardCharsets.UTF_8.newDecoder()
                .onMalformedInput(CodingErrorAction.REPORT)
                .onUnmappableCharacter(CodingErrorAction.REPORT);
        try {
            String decoded = decoder.decode(ByteBuffer.wrap(bytes)).toString();
            return decoded.startsWith("\uFEFF") ? decoded.substring(1) : decoded;
        } catch (CharacterCodingException e) {
            throw new IllegalArgumentException("CSV file must use valid UTF-8 encoding.");
        }
    }

    List<StudentImportRecord> parseCsv(String content) {
        List<List<String>> rows = parseCsvRows(content);
        if (rows.isEmpty()) {
            throw new IllegalArgumentException("CSV file is empty.");
        }

        Map<String, Integer> columns = new HashMap<>();
        List<String> header = rows.get(0);
        for (int i = 0; i < header.size(); i++) {
            String key = normalizeKey(header.get(i));
            if (!key.isEmpty()) {
                columns.putIfAbsent(key, i);
            }
        }

        if (!columns.containsKey("studentid")) {
            throw new IllegalArgumentException("CSV header must contain a 'studentId' column.");
        }

        List<StudentImportRecord> records = new ArrayList<>(Math.max(0, rows.size() - 1));
        for (int i = 1; i < rows.size(); i++) {
            List<String> row = rows.get(i);
            records.add(new StudentImportRecord(
                    getCell(row, columns.get("studentid")),
                    getCell(row, columns.get("legalname")),
                    getCell(row, columns.get("degree")),
                    getCell(row, columns.get("username")),
                    getCell(row, columns.get("password")),
                    getCell(row, columns.get("faculty")),
                    getCell(row, columns.get("refphotopath")),
                    null
            ));
        }

        if (records.isEmpty()) {
            throw new IllegalArgumentException("CSV file contains no student data rows.");
        }
        return records;
    }

    private static List<List<String>> parseCsvRows(String content) {
        List<List<String>> rows = new ArrayList<>();
        List<String> currentRow = new ArrayList<>();
        StringBuilder field = new StringBuilder();
        boolean inQuotes = false;

        int length = content.length();
        for (int i = 0; i < length; i++) {
            char c = content.charAt(i);
            if (inQuotes) {
                if (c == '"') {
                    if (i + 1 < length && content.charAt(i + 1) == '"') {
                        field.append('"');
                        i++;
                    } else {
                        inQuotes = false;
                    }
                } else {
                    field.append(c);
                }
            } else if (c == '"' && field.isEmpty()) {
                inQuotes = true;
            } else if (c == ',') {
                currentRow.add(field.toString());
                field.setLength(0);
            } else if (c == '\r' || c == '\n') {
                if (c == '\r' && i + 1 < length && content.charAt(i + 1) == '\n') {
                    i++;
                }
                currentRow.add(field.toString());
                field.setLength(0);
                if (!isBlankRow(currentRow)) {
                    rows.add(currentRow);
                }
                currentRow = new ArrayList<>();
            } else {
                field.append(c);
            }
        }

        if (inQuotes) {
            throw new IllegalArgumentException("Malformed CSV: unclosed quoted field.");
        }
        if (!field.isEmpty() || !currentRow.isEmpty()) {
            currentRow.add(field.toString());
            if (!isBlankRow(currentRow)) {
                rows.add(currentRow);
            }
        }
        return rows;
    }

    private static String getCell(List<String> row, Integer index) {
        return (index == null || index < 0 || index >= row.size()) ? null : row.get(index);
    }

    private static boolean isBlankRow(List<String> row) {
        return row.stream().allMatch(cell -> cell == null || cell.isBlank());
    }

    private static String normalizeKey(String raw) {
        if (raw == null) {
            return "";
        }
        return raw.trim()
                .toLowerCase(Locale.ROOT)
                .replace("_", "")
                .replace("-", "")
                .replace(" ", "");
    }

    private static String truncateErrorMessage(String message) {
        if (message == null || message.isBlank()) {
            return "File processing failed.";
        }
        return message.length() <= 1000 ? message : message.substring(0, 1000);
    }

    private record ValidatedFile(String fileName, byte[] bytes) {
    }

    public static class FileValidationException extends RuntimeException {
        public FileValidationException(String message) {
            super(message);
        }
    }

    public static class FileSizeLimitExceededException extends RuntimeException {
        public FileSizeLimitExceededException(String message) {
            super(message);
        }
    }
}
