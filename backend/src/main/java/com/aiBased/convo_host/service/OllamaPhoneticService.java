package com.aiBased.convo_host.service;

import com.aiBased.convo_host.dto.OllamaStatusResponse;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.MediaType;
import org.springframework.http.client.SimpleClientHttpRequestFactory;
import org.springframework.stereotype.Service;
import org.springframework.web.client.ResourceAccessException;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientResponseException;
import tools.jackson.core.JacksonException;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

import java.time.Duration;
import java.util.ArrayList;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;

@Service
public class OllamaPhoneticService {

    public static final int OPTIONS_PER_GRADUATE = 3;

    private static final String SYSTEM_PROMPT = """
            You are a pronunciation specialist for Universiti Malaysia Terengganu (UMT) convocation ceremonies.
            Given ONLY a graduate's legal name, return EXACTLY 3 DIFFERENT, accurate phonetic spelling options
            for announcing that graduate's name on stage:
            - Option 1 (Syllable Stress): Hyphenated syllables with UPPERCASE primary stressed syllables.
            - Option 2 (Alternate Cadence): Alternate vowel/syllable breakdown with natural local cadence.
            - Option 3 (Plain Read-Aloud / TTS): Clean phonetic respelling with minimal hyphens for English speakers and TTS.

            Rules:
            1. All 3 options MUST be genuinely different strings (never repeat the same string twice).
            2. Stay strictly faithful to EVERY word, consonant, and vowel in the graduate's legal name. Do not add titles or degrees.
            3. Keep SPACES between separate words, and use HYPHENS (-) ONLY between syllables within a word.
            4. Use plain ASCII letters, hyphens, apostrophes, and spaces only. Do NOT use IPA symbols, brackets, slashes, or numbering.
            5. Handle Malaysian legal name conventions accurately:
               - "bin" stays "bin" (male patronymic)
               - "binti" / "Bt" / "Bte" expands to "BIN-tee" / "Binti" (female patronymic)
               - "Mohd" / "Md" / "Muhd" expands to "moh-HAM-mad" / "Mohammad"
               - "Hj" -> "HAH-jee", "Hjh" -> "hah-JAH"
               - "A/L" -> "AH-nahk leh-LAH-kee", "A/P" -> "AH-nahk peh-ruhm-PWAHN"
            6. Respect Malaysian Malay, Chinese (Hokkien/Cantonese/Mandarin/Hakka, e.g. Ng -> UNG, Teoh -> TYOH, Chong -> CHONG, Xin -> SHIN, Yi -> YEE, Yu -> YOO/YEW), Indian (Tamil/Punjabi/Malayalam), Sabah/Sarawak, and international pronunciations.
            7. Output ONLY valid JSON matching {"options": ["<option 1>", "<option 2>", "<option 3>"]}.

            Examples:
            - "Nurul Ain binti Mohd Fauzi" -> {"options": ["NOO-rool AYN BIN-tee moh-HAM-mad FOW-zee", "noo-ROOL AH-een bin-TEE moh-HAH-mad FOW-zee", "Noorul Ayn Binti Mohammad Fowzee"]}
            - "Muhammad Amir bin Ahmad" -> {"options": ["moh-HAM-mad AH-meer bin AH-mad", "moo-HAM-mad ah-MEER bin AH-mahd", "Mohammad Ahmeer Bin Ahmad"]}
            - "Simon Chong Yu" -> {"options": ["SY-mun CHONG YOO", "SAI-muhn CHONG YEW", "Sigh-mon Chong Yoo"]}
            - "Ng Jia Hui" -> {"options": ["UNG JAH HWAY", "UNG JEE-ah HWAY", "Ung Jah Hway"]}
            - "Priya A/P Subramaniam" -> {"options": ["PREE-yah AH-nahk peh-ruhm-PWAHN soo-brah-MAH-nee-ahm", "PREE-ah ah-NAHK puh-rum-PWAHN soo-bruh-MAH-nyam", "Preeyah Ahnak Pehrumpwahn Soobrah-mah-nee-ahm"]}
            """;

    private static final Map<String, Object> RESPONSE_SCHEMA = Map.of(
            "type", "object",
            "properties", Map.of(
                    "options", Map.of(
                            "type", "array",
                            "items", Map.of("type", "string"),
                            "minItems", OPTIONS_PER_GRADUATE,
                            "maxItems", OPTIONS_PER_GRADUATE
                    )
            ),
            "required", List.of("options")
    );

    private final RestClient restClient;
    private final String baseUrl;
    private final String model;
    private final JsonMapper jsonMapper;

    @Autowired
    public OllamaPhoneticService(
            @Value("${ollama.base-url:http://localhost:11434}") String baseUrl,
            @Value("${ollama.model:qwen2.5:7b}") String model,
            @Value("${ollama.timeout-seconds:180}") int timeoutSeconds,
            JsonMapper jsonMapper) {
        SimpleClientHttpRequestFactory requestFactory = new SimpleClientHttpRequestFactory();
        requestFactory.setConnectTimeout(Duration.ofSeconds(10));
        requestFactory.setReadTimeout(Duration.ofSeconds(Math.max(10, timeoutSeconds)));

        this.baseUrl = baseUrl.endsWith("/") ? baseUrl.substring(0, baseUrl.length() - 1) : baseUrl;
        this.model = model;
        this.jsonMapper = jsonMapper;
        this.restClient = RestClient.builder()
                .baseUrl(this.baseUrl)
                .requestFactory(requestFactory)
                .build();
    }

    OllamaPhoneticService(RestClient restClient, String baseUrl, String model, JsonMapper jsonMapper) {
        this.restClient = restClient;
        this.baseUrl = baseUrl;
        this.model = model;
        this.jsonMapper = jsonMapper;
    }

    public String getConfiguredModel() {
        return model;
    }

    public OllamaStatusResponse getStatus() {
        try {
            String body = restClient.get()
                    .uri("/api/tags")
                    .retrieve()
                    .body(String.class);

            List<String> models = new ArrayList<>();
            if (body != null && !body.isBlank()) {
                JsonNode root = jsonMapper.readTree(body);
                JsonNode modelsNode = root.path("models");
                if (modelsNode.isArray()) {
                    for (JsonNode item : modelsNode) {
                        String name = item.path("name").asString("");
                        if (!name.isBlank()) {
                            models.add(name);
                        }
                    }
                }
            }

            boolean modelAvailable = isModelInstalled(models, model);
            String message = modelAvailable
                    ? "Ollama is ready with model '" + model + "'."
                    : "Ollama is reachable, but model '" + model + "' is not pulled yet. Run: ollama pull " + model;

            return new OllamaStatusResponse(true, baseUrl, model, modelAvailable, models, message);
        } catch (ResourceAccessException e) {
            return new OllamaStatusResponse(
                    false,
                    baseUrl,
                    model,
                    false,
                    List.of(),
                    "Ollama is unreachable at " + baseUrl + ". Make sure the Ollama Docker container is running."
            );
        } catch (Exception e) {
            return new OllamaStatusResponse(
                    false,
                    baseUrl,
                    model,
                    false,
                    List.of(),
                    "Failed to check Ollama status: " + e.getMessage()
            );
        }
    }

    public List<String> generatePhoneticOptions(String legalName) {
        return generatePhoneticOptions(legalName, List.of());
    }

    public List<String> generatePhoneticOptions(String legalName, List<String> previousOptions) {
        if (legalName == null || legalName.isBlank()) {
            throw new IllegalArgumentException("Graduate name is required to generate phonetic spellings.");
        }

        String cleanedName = legalName.trim();
        List<String> avoidList = previousOptions == null
                ? List.of()
                : previousOptions.stream()
                        .filter(item -> item != null && !item.isBlank())
                        .map(String::trim)
                        .distinct()
                        .toList();

        boolean isRegeneration = !avoidList.isEmpty();
        double firstTemp = isRegeneration ? 0.55 : 0.35;

        List<String> collected = new ArrayList<>();
        List<String> firstBatch = requestOptionsFromOllama(cleanedName, avoidList, firstTemp);
        addUnique(collected, firstBatch);

        // If Ollama returned duplicates (fewer than 3 unique options), retry once with higher temperature
        // and explicitly ask for distinct alternatives from what was already generated.
        if (collected.size() < OPTIONS_PER_GRADUATE) {
            List<String> combinedAvoid = new ArrayList<>(avoidList);
            addUnique(combinedAvoid, collected);
            List<String> retryBatch = requestOptionsFromOllama(cleanedName, combinedAvoid, 0.75);
            addUnique(collected, retryBatch);
        }

        if (collected.isEmpty()) {
            throw new OllamaGenerationException("Ollama did not return any valid phonetic spelling options.");
        }

        // Guarantee 3 distinct options even if the model still repeated on a very short name.
        if (collected.size() < OPTIONS_PER_GRADUATE) {
            fillDistinctStyleVariants(collected, cleanedName);
        }

        if (collected.size() < OPTIONS_PER_GRADUATE) {
            throw new OllamaGenerationException(
                    "Ollama returned " + collected.size() + " distinct phonetic option(s), expected " + OPTIONS_PER_GRADUATE + "."
            );
        }

        return List.copyOf(collected.subList(0, OPTIONS_PER_GRADUATE));
    }

    private List<String> requestOptionsFromOllama(String cleanedName, List<String> avoidOptions, double temperature) {
        StringBuilder userPrompt = new StringBuilder();
        userPrompt.append("Graduate name: ").append(cleanedName);
        if (avoidOptions != null && !avoidOptions.isEmpty()) {
            userPrompt.append("\nDo NOT repeat these existing spellings; provide 3 fresh, distinct phonetic alternatives: ");
            userPrompt.append(String.join(" | ", avoidOptions));
        }

        Map<String, Object> payload = Map.of(
                "model", model,
                "stream", false,
                "format", RESPONSE_SCHEMA,
                "options", Map.of("temperature", temperature),
                "messages", List.of(
                        Map.of("role", "system", "content", SYSTEM_PROMPT),
                        Map.of("role", "user", "content", userPrompt.toString())
                )
        );

        String responseBody;
        try {
            responseBody = restClient.post()
                    .uri("/api/chat")
                    .contentType(MediaType.APPLICATION_JSON)
                    .body(payload)
                    .retrieve()
                    .body(String.class);
        } catch (ResourceAccessException e) {
            throw new OllamaUnavailableException(
                    "Ollama service is unavailable at " + baseUrl + ". Ensure the Ollama container is running.",
                    e
            );
        } catch (RestClientResponseException e) {
            String detail = extractOllamaError(e.getResponseBodyAsString());
            throw new OllamaGenerationException(
                    "Ollama returned HTTP " + e.getStatusCode().value()
                            + (detail != null ? ": " + detail : "."),
                    e
            );
        }

        if (responseBody == null || responseBody.isBlank()) {
            throw new OllamaGenerationException("Ollama returned an empty response.");
        }

        return parseUniqueOptionsFromChatResponse(responseBody);
    }

    private List<String> parseUniqueOptionsFromChatResponse(String responseBody) {
        try {
            JsonNode root = jsonMapper.readTree(responseBody);
            String content = root.path("message").path("content").asString("");
            if (content.isBlank()) {
                return List.of();
            }

            List<String> rawItems = new ArrayList<>();
            String trimmedContent = content.trim();
            if (trimmedContent.startsWith("{") || trimmedContent.startsWith("[")) {
                try {
                    JsonNode inner = jsonMapper.readTree(trimmedContent);
                    JsonNode arrayNode = inner.isArray() ? inner : inner.path("options");
                    if (arrayNode.isArray()) {
                        for (JsonNode item : arrayNode) {
                            String sanitized = sanitizePhonetic(item.asString(""));
                            if (sanitized != null) {
                                rawItems.add(sanitized);
                            }
                        }
                    }
                } catch (JacksonException ignored) {
                    // Fall through to line-based parsing
                }
            }

            if (rawItems.isEmpty()) {
                for (String line : trimmedContent.split("\\R")) {
                    String sanitized = sanitizePhonetic(line);
                    if (sanitized != null) {
                        rawItems.add(sanitized);
                    }
                }
            }

            Set<String> unique = new LinkedHashSet<>(rawItems);
            return new ArrayList<>(unique);
        } catch (JacksonException e) {
            throw new OllamaGenerationException("Failed to parse Ollama response JSON.", e);
        }
    }

    private static void addUnique(List<String> target, List<String> candidates) {
        for (String candidate : candidates) {
            if (candidate != null && !candidate.isBlank() && !target.contains(candidate)) {
                target.add(candidate);
            }
        }
    }

    private static void fillDistinctStyleVariants(List<String> collected, String legalName) {
        String base = collected.get(0);
        String plainReadAloud = toTitleCasePlain(base.replace("-", ""));
        if (!plainReadAloud.isBlank() && !collected.contains(plainReadAloud)) {
            collected.add(plainReadAloud);
        }
        if (collected.size() < OPTIONS_PER_GRADUATE) {
            String hyphenTitle = toTitleCaseHyphenated(base);
            if (!hyphenTitle.isBlank() && !collected.contains(hyphenTitle)) {
                collected.add(hyphenTitle);
            }
        }
        if (collected.size() < OPTIONS_PER_GRADUATE && !collected.contains(legalName)) {
            collected.add(legalName);
        }
    }

    private static String toTitleCasePlain(String input) {
        String[] words = input.trim().split("\\s+");
        StringBuilder sb = new StringBuilder();
        for (String word : words) {
            if (word.isEmpty()) continue;
            if (!sb.isEmpty()) sb.append(' ');
            sb.append(Character.toUpperCase(word.charAt(0)));
            if (word.length() > 1) {
                sb.append(word.substring(1).toLowerCase(Locale.ROOT));
            }
        }
        return sb.toString();
    }

    private static String toTitleCaseHyphenated(String input) {
        String[] words = input.trim().split("\\s+");
        StringBuilder sb = new StringBuilder();
        for (String word : words) {
            if (word.isEmpty()) continue;
            if (!sb.isEmpty()) sb.append(' ');
            String[] parts = word.split("-");
            for (int i = 0; i < parts.length; i++) {
                if (i > 0) sb.append('-');
                String part = parts[i];
                if (part.isEmpty()) continue;
                if (i == 0) {
                    sb.append(Character.toUpperCase(part.charAt(0)));
                    if (part.length() > 1) {
                        sb.append(part.substring(1).toLowerCase(Locale.ROOT));
                    }
                } else {
                    sb.append(part.toLowerCase(Locale.ROOT));
                }
            }
        }
        return sb.toString();
    }

    private String extractOllamaError(String errorBody) {
        if (errorBody == null || errorBody.isBlank()) {
            return null;
        }
        try {
            JsonNode node = jsonMapper.readTree(errorBody);
            String error = node.path("error").asString("");
            return error.isBlank() ? errorBody.trim() : error.trim();
        } catch (JacksonException e) {
            return errorBody.trim();
        }
    }

    static String sanitizePhonetic(String raw) {
        if (raw == null) {
            return null;
        }
        String cleaned = raw.replace('\r', ' ')
                .replace('\n', ' ')
                .replaceAll("^\\s*(?:[-*]|\\d+[.)])\\s*", "")
                .replaceAll("\\s+", " ")
                .trim();

        while (cleaned.length() >= 2
                && ((cleaned.startsWith("\"") && cleaned.endsWith("\""))
                || (cleaned.startsWith("'") && cleaned.endsWith("'")))) {
            cleaned = cleaned.substring(1, cleaned.length() - 1).trim();
        }
        return cleaned.isEmpty() ? null : cleaned;
    }

    static boolean isModelInstalled(List<String> installedModels, String configuredModel) {
        if (installedModels == null || configuredModel == null || configuredModel.isBlank()) {
            return false;
        }
        String target = configuredModel.trim();
        String targetWithLatest = target.contains(":") ? target : target + ":latest";
        return installedModels.stream()
                .anyMatch(name -> name.equalsIgnoreCase(target) || name.equalsIgnoreCase(targetWithLatest));
    }

    public static class OllamaUnavailableException extends RuntimeException {
        public OllamaUnavailableException(String message, Throwable cause) {
            super(message, cause);
        }
    }

    public static class OllamaGenerationException extends RuntimeException {
        public OllamaGenerationException(String message) {
            super(message);
        }

        public OllamaGenerationException(String message, Throwable cause) {
            super(message, cause);
        }
    }
}
