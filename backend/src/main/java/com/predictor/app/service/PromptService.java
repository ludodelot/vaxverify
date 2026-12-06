package com.predictor.app.service;

import com.fasterxml.jackson.annotation.JsonProperty;
import com.predictor.app.dto.BookletResult;
import com.predictor.app.dto.BookletResult.Entry;
import com.predictor.app.dto.BookletResult.FieldConfidence;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.client.SimpleClientHttpRequestFactory;
import org.springframework.stereotype.Service;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientException;
import org.springframework.web.multipart.MultipartFile;
import org.springframework.web.server.ResponseStatusException;
import tools.jackson.core.JacksonException;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

import java.io.IOException;
import java.net.URI;
import java.time.Duration;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.regex.Pattern;

/**
 * Reads booklet photos with a LOCAL vision model (Ollama). Port of app/extract.py:
 * the instruction (PROMPT) and the answer format (SCHEMA) live here on the server, the client only
 * sends photos (+ an optional hint). temperature 0 -> the same photo gives the same reading.
 * Our own checks (date must parse, field must be present) can only LOWER the model's confidence.
 */
@Service
public class PromptService {

    static final double LOW_CONFIDENCE = 0.75;

    static final String PROMPT = """
            You are reading photos of ONE Swiss vaccination booklet (Impfausweis / carnet de vaccination /
            libretto delle vaccinazioni) or an international certificate. Each photo is one page or a double page;
            photos are numbered 1, 2, 3 ... in the order given. Entries are often handwritten, stamped,
            or a small vaccine sticker with product name and batch number (Lot / Ch.-B. / Ch.-Nr.).
            Pages are often organised by disease with a heading (e.g. "Tetanus / Diphtherie", "Grippe", "FSME").

            Transcribe EVERY vaccination row you can see, exactly as written. Do not guess or correct:
            - If a field is unreadable, use null and give it low confidence.
            - page: number of the photo the row is on (1 = first photo).
            - vaccine_text: product or disease name as written (sticker or handwriting).
            - section: the page/column heading the row sits under, if any.
            - date_text: the date as written (e.g. "12.03.19", "3/2021", "2015"). Stamped or handwritten
              dates often spell the month in German, French or Italian, e.g. "02. JUNI 1996", "14. JULI 2001",
              "03. FEB. 1997", "11. NOV. 1996", "12. JUIN 2005", "08. LUG. 2010". Read these too and give them
              as DD.MM.YYYY ("02.06.1996", "14.07.2001", "03.02.1997"); never leave such a date out or mark it unreadable.
            - dose_text: dose number if written (e.g. "1", "2.", "Booster", "Rappel").
            - batch_text: batch/lot number if written.
            - confidence_*: your confidence 0.0-1.0 that you read that field correctly.
            - unreadable_notes: anything on the pages you could not read (or null).
            Return only JSON matching the schema.""";

    static final String SCHEMA = """
            {"type": "object",
             "properties": {
               "entries": {"type": "array", "items": {"type": "object", "properties": {
                   "page": {"type": "integer"},
                   "row": {"type": "integer"},
                   "section": {"type": ["string", "null"]},
                   "vaccine_text": {"type": ["string", "null"]},
                   "date_text": {"type": ["string", "null"]},
                   "dose_text": {"type": ["string", "null"]},
                   "batch_text": {"type": ["string", "null"]},
                   "confidence_vaccine": {"type": "number"},
                   "confidence_date": {"type": "number"},
                   "confidence_dose": {"type": "number"},
                   "confidence_batch": {"type": "number"}},
                 "required": ["page", "vaccine_text", "date_text", "confidence_vaccine", "confidence_date"]}},
               "unreadable_notes": {"type": ["string", "null"]}},
             "required": ["entries"]}""";

    private static final Pattern THINK = Pattern.compile("(?s)<think>.*?</think>");

    private final RestClient ollama;
    private final ImagePreparer images;
    private final JsonMapper json = JsonMapper.builder().build();
    private final JsonNode schema;
    private final String model;

    public PromptService(ImagePreparer images,
                         @Value("${booklet.ollama-url:http://127.0.0.1:11434}") String ollamaUrl,
                         @Value("${booklet.model:gemma4:26b-a4b}") String model) {
        checkLocal(ollamaUrl, model);
        this.images = images;
        this.model = model;
        this.schema = json.readTree(SCHEMA);
        var factory = new SimpleClientHttpRequestFactory();
        factory.setReadTimeout(Duration.ofMinutes(3));   // several pages on a cold model can take a while
        this.ollama = RestClient.builder().baseUrl(ollamaUrl).requestFactory(factory).build();
    }

    /** Privacy guard, same as app/extract.py: booklet photos may only go to Ollama on this machine. */
    static void checkLocal(String url, String model) {
        String host = URI.create(url).getHost();
        if (host == null || !(host.equals("127.0.0.1") || host.equals("localhost") || host.equals("::1") || host.equals("[::1]"))) {
            throw new IllegalStateException("booklet.ollama-url must be localhost, got " + host + ": nothing may leave the device");
        }
        if (model.toLowerCase().contains("cloud")) {
            throw new IllegalStateException("booklet.model '" + model + "' looks like an Ollama cloud model; use a local one");
        }
    }

    // ---------- Ollama wire format ----------
    record ChatResponse(Message message) {
    }

    record Message(String content) {
    }

    record ModelOutput(List<RawEntry> entries, @JsonProperty("unreadable_notes") String unreadableNotes) {
    }

    record RawEntry(Integer page, Integer row, String section,
                    @JsonProperty("vaccine_text") String vaccineText,
                    @JsonProperty("date_text") String dateText,
                    @JsonProperty("dose_text") String doseText,
                    @JsonProperty("batch_text") String batchText,
                    @JsonProperty("confidence_vaccine") Double confidenceVaccine,
                    @JsonProperty("confidence_date") Double confidenceDate,
                    @JsonProperty("confidence_dose") Double confidenceDose,
                    @JsonProperty("confidence_batch") Double confidenceBatch) {
    }

    public BookletResult readBooklet(List<MultipartFile> photos, String hint) {
        long t0 = System.nanoTime();
        List<String> b64 = new ArrayList<>();
        for (MultipartFile p : photos) {
            try {
                b64.add(images.toBase64Jpeg(p.getBytes()));
            } catch (IOException e) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Could not read the uploaded image", e);
            }
        }
        String content = PROMPT + (hint == null ? "" : "\n\nHint from the pharmacist (context only, the rules above still apply): " + hint);

        Map<String, Object> body = Map.of(
                "model", model,
                "messages", List.of(Map.of("role", "user", "content", content, "images", b64)),
                "format", schema,                                             // answer MUST match the schema
                "stream", false,
                "think", false,                                               // no reasoning text, only the JSON
                "options", Map.of("temperature", 0, "num_ctx", 8192,          // deterministic reading
                        "num_predict", 4096),                                 // hard stop if the model ever loops
                "keep_alive", "30m"                                           // keep the model loaded between requests
        );
        ChatResponse res = ollama.post()
                .uri("/api/chat")
                .contentType(MediaType.APPLICATION_JSON)
                .body(body)
                .retrieve()
                .body(ChatResponse.class);
        if (res == null || res.message() == null || res.message().content() == null) {
            throw new RestClientException("Empty response from model");       // -> 502
        }
        ModelOutput out;
        try {
            out = json.readValue(THINK.matcher(res.message().content()).replaceAll("").strip(), ModelOutput.class);
        } catch (JacksonException e) {
            throw new RestClientException("Model did not return valid JSON", e);  // -> 502
        }
        List<Entry> entries = postprocess(out, photos.size(), LocalDate.now());
        double seconds = Math.round((System.nanoTime() - t0) / 1e7) / 100.0;
        return new BookletResult(model, photos.size(), entries, out.unreadableNotes(), seconds);
    }

    /** Model output -> checked entries. Confidence = min(model's own confidence, our checks). */
    static List<Entry> postprocess(ModelOutput out, int pages, LocalDate today) {
        List<Entry> result = new ArrayList<>();
        if (out == null || out.entries() == null) return result;
        int i = 0;
        for (RawEntry e : out.entries()) {
            i++;
            var parsed = SwissDateParser.parse(e.dateText(), today);
            String vt = blankToNull(e.vaccineText());
            double cV = vt == null ? 0.0 : clamp(e.confidenceVaccine(), 0.0);
            double dateCap = "day".equals(parsed.precision()) ? 1.0 : parsed.precision() != null ? 0.6 : 0.1;
            double cD = Math.min(clamp(e.confidenceDate(), 0.0), dateCap);
            var conf = new FieldConfidence(round(cV), round(cD),
                    round(clamp(e.confidenceDose(), 0.5)), round(clamp(e.confidenceBatch(), 0.5)));

            List<String> flags = new ArrayList<>();
            if (vt == null) flags.add("vaccine_unreadable");
            if (parsed.date() == null) flags.add("date_unreadable");
            else if (!"day".equals(parsed.precision())) flags.add("date_precision_" + parsed.precision());
            if (Math.min(conf.vaccine(), conf.date()) < LOW_CONFIDENCE) flags.add("low_confidence");

            int page = e.page() != null && e.page() >= 1 && e.page() <= pages ? e.page() : (pages == 1 ? 1 : 0);
            if (page == 0) flags.add("page_unknown");
            result.add(new Entry(page, e.row() != null ? e.row() : i, blankToNull(e.section()), vt,
                    parsed.date(), e.dateText(), parsed.precision(), blankToNull(e.doseText()), blankToNull(e.batchText()),
                    round(Math.min(conf.vaccine(), conf.date())), conf, flags));
        }
        return result;
    }

    private static double clamp(Double v, double fallback) {
        double x = v == null ? fallback : v;
        return Math.max(0.0, Math.min(1.0, x));
    }

    private static double round(double v) {
        return Math.round(v * 100) / 100.0;
    }

    private static String blankToNull(String s) {
        return s == null || s.isBlank() ? null : s.strip();
    }
}
