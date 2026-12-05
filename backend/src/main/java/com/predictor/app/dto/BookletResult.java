package com.predictor.app.dto;

import com.fasterxml.jackson.annotation.JsonProperty;

import java.time.LocalDate;
import java.util.List;

/**
 * Answer of POST /api/booklet. Field names follow the shared entry format of the Python reader
 * (app/extract.py postprocess) so the UI can consume either backend.
 */
public record BookletResult(
        String model,
        int pages,
        List<Entry> entries,
        @JsonProperty("unreadable_notes") String unreadableNotes,
        @JsonProperty("seconds") double seconds
) {

    public record Entry(
            int page,
            int row,
            @JsonProperty("page_ref") String pageRef,          // section heading the row sits under
            @JsonProperty("raw_text") String rawText,          // vaccine / product name exactly as written
            LocalDate date,                                    // ISO, null if unreadable
            @JsonProperty("date_text") String dateText,        // date exactly as written
            @JsonProperty("date_precision") String datePrecision, // day | month | year | null
            String dose,
            String batch,
            double confidence,                                 // min(vaccine, date): what the pharmacist must check
            @JsonProperty("field_confidence") FieldConfidence fieldConfidence,
            List<String> flags                                 // vaccine_unreadable, date_unreadable, date_precision_*, low_confidence
    ) {
    }

    public record FieldConfidence(double vaccine, double date, double dose, double batch) {
    }
}
