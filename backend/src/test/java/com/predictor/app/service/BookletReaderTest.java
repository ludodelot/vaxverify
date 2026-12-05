package com.predictor.app.service;

import com.predictor.app.dto.BookletResult.Entry;
import com.predictor.app.service.PromptService.ModelOutput;
import com.predictor.app.service.PromptService.RawEntry;
import org.junit.jupiter.api.Test;
import tools.jackson.databind.json.JsonMapper;

import java.awt.image.BufferedImage;
import java.time.LocalDate;
import java.util.List;

import static org.junit.jupiter.api.Assertions.*;

class BookletReaderTest {

    private static final LocalDate TODAY = LocalDate.of(2026, 12, 4);

    @Test
    void swissDatesSameAsPythonParser() {   // mirrors tests/test_rules.py::test_dates
        assertEquals(new SwissDateParser.Parsed(LocalDate.of(1998, 3, 2), "day"), SwissDateParser.parse("02.03.98", TODAY));
        assertEquals(new SwissDateParser.Parsed(LocalDate.of(2023, 11, 8), "day"), SwissDateParser.parse("8.11.23", TODAY));
        assertEquals(new SwissDateParser.Parsed(LocalDate.of(2016, 6, 1), "month"), SwissDateParser.parse("6/2016", TODAY));
        assertEquals(new SwissDateParser.Parsed(LocalDate.of(2011, 1, 1), "year"), SwissDateParser.parse("2011", TODAY));
        assertNull(SwissDateParser.parse("1?.1?.25", TODAY).date());
        assertNull(SwissDateParser.parse("31.02.20", TODAY).date());
        assertNull(SwissDateParser.parse("01.01.2027", TODAY).date());   // future -> unreadable
        assertNull(SwissDateParser.parse(null, TODAY).date());
    }

    @Test
    void ourChecksOnlyLowerTheModelsConfidence() {
        var out = new ModelOutput(List.of(
                new RawEntry(1, 1, "Tetanus", "Td-pur", "02.03.98", "1", "A12", 0.95, 0.95, 0.9, 0.8),
                new RawEntry(1, 2, "Grippe", null, "1?.1?.25", null, null, 0.9, 0.9, null, null),   // the model is "sure", but nothing readable
                new RawEntry(2, 1, "FSME", "FSME-Immun", "2015", null, null, 0.9, 0.95, null, null)
        ), null);
        List<Entry> e = PromptService.postprocess(out, 2, TODAY);

        assertEquals(List.of(), e.get(0).flags());
        assertEquals(0.95, e.get(0).confidence());
        assertEquals(LocalDate.of(1998, 3, 2), e.get(0).date());

        assertEquals(List.of("vaccine_unreadable", "date_unreadable", "low_confidence"), e.get(1).flags());
        assertEquals(0.0, e.get(1).fieldConfidence().vaccine());
        assertEquals(0.1, e.get(1).fieldConfidence().date());

        assertEquals(List.of("date_precision_year", "low_confidence"), e.get(2).flags());   // capped at 0.6
        assertEquals(2, e.get(2).page());
    }

    @Test
    void modelJsonIsParsed() {
        String content = """
                {"entries":[{"page":1,"row":1,"section":null,"vaccine_text":"Boostrix","date_text":"14.05.2009",
                 "confidence_vaccine":0.9,"confidence_date":0.92}],"unreadable_notes":"stamp on the right is blurred"}""";
        ModelOutput out = JsonMapper.builder().build().readValue(content, ModelOutput.class);
        assertEquals("Boostrix", out.entries().get(0).vaccineText());
        assertEquals("stamp on the right is blurred", out.unreadableNotes());
    }

    @Test
    void privacyGuardRefusesRemoteOllama() {
        assertDoesNotThrow(() -> PromptService.checkLocal("http://127.0.0.1:11434", "gemma4:12b"));
        assertDoesNotThrow(() -> PromptService.checkLocal("http://localhost:11434", "gemma4:12b"));
        assertThrows(IllegalStateException.class, () -> PromptService.checkLocal("https://example.com", "gemma4:12b"));
        assertThrows(IllegalStateException.class, () -> PromptService.checkLocal("http://localhost:11434", "gpt-oss:120b-cloud"));
    }

    @Test
    void photosAreDownscaledToMaxSide() {
        var img = new ImagePreparer(1600).downscale(new BufferedImage(4000, 3000, BufferedImage.TYPE_INT_RGB));
        assertEquals(1600, img.getWidth());
        assertEquals(1200, img.getHeight());
        var small = new ImagePreparer(1600).downscale(new BufferedImage(800, 600, BufferedImage.TYPE_INT_RGB));
        assertEquals(800, small.getWidth());   // never upscaled
    }
}
