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
    void stampedMonthNamesBecomeDdMmYyyy() {   // mirrors tests/test_month_names.py
        String[][] cases = {
                {"02. JUNI 1996", "02.06.1996", "1996-06-02"}, {"15. JULI 1998", "15.07.1998", "1998-07-15"},
                {"03. FEB. 1997", "03.02.1997", "1997-02-03"}, {"11. NOV. 1996", "11.11.1996", "1996-11-11"},
                {"12. JUIN 2005", "12.06.2005", "2005-06-12"}, {"08. LUG. 2010", "08.07.2010", "2010-07-08"},
                {"02. MÄRZ 1999", "02.03.1999", "1999-03-02"}, {"5 déc. 2001", "05.12.2001", "2001-12-05"},
        };
        for (String[] c : cases) {
            assertEquals(c[1], SwissDateParser.normalizeMonthNames(c[0]), c[0]);
            assertEquals(new SwissDateParser.Parsed(LocalDate.parse(c[2]), "day"), SwissDateParser.parse(c[0], TODAY), c[0]);
        }
        assertEquals(new SwissDateParser.Parsed(LocalDate.of(1996, 6, 1), "month"), SwissDateParser.parse("JUNI 1996", TODAY));
        assertNull(SwissDateParser.parse("12. JUI 2005", TODAY).date());    // juin or juillet: never a guess
        assertNull(SwissDateParser.parse("31. FEB. 1997", TODAY).date());
        assertEquals("4.4.96", SwissDateParser.normalizeMonthNames("4.4.96"));
    }

    @Test
    void monthNamesComeFromLocaleDataForAllSwissLanguagesAndEnglish() {
        String[][] cases = {
                {"7.Mai76", "1976-05-07"}, {"7. Mai 76", "1976-05-07"}, {"3. favrer 1990", "1990-02-03"},
                {"12 matg 2001", "2001-05-12"}, {"1. zercl. 1985", "1985-06-01"}, {"9 avust 1999", "1999-08-09"},
                {"4 May 2010", "2010-05-04"}, {"21. Maerz 1995", "1995-03-21"}, {"5 août 2003", "2003-08-05"},
                {"30. dic. 2004", "2004-12-30"},
        };
        for (String[] c : cases)
            assertEquals(new SwissDateParser.Parsed(LocalDate.parse(c[1]), "day"), SwissDateParser.parse(c[0], TODAY), c[0]);
        // every name of the former hand-typed table still maps to the same month
        String[][] former = {
                {"januar", "janvier", "gennaio", "january", "janv"}, {"februar", "fevrier", "febbraio", "february", "fevr"},
                {"marz", "maerz", "mars", "marzo", "march"}, {"april", "avril", "aprile"}, {"mai", "maggio", "may"},
                {"juni", "juin", "giugno", "june"}, {"juli", "juillet", "luglio", "july"}, {"august", "aout", "agosto"},
                {"september", "septembre", "settembre", "sept"}, {"oktober", "octobre", "ottobre", "october"},
                {"november", "novembre"}, {"dezember", "decembre", "dicembre", "december"}};
        for (int i = 0; i < former.length; i++)
            for (String name : former[i]) assertEquals(i + 1, SwissDateParser.monthNumber(name), name);
        assertEquals(0, SwissDateParser.monthNumber("jui"));   // juin or juillet: still never a guess
    }

    @Test
    void romanshDatesAcceptLocaleArticlesBeforeMonthNames() {
        String[][] cases = {
                {"7 da schaner 2001", "2001-01-07"},
                {"7 d’avrigl 2001", "2001-04-07"},
                {"7 d'avrigl 2001", "2001-04-07"},
                {"10 d’october 2026", "2026-10-10"},
        };
        for (String[] c : cases)
            assertEquals(new SwissDateParser.Parsed(LocalDate.parse(c[1]), "day"), SwissDateParser.parse(c[0], TODAY), c[0]);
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
