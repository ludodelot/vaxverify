package com.predictor.app.service;

import com.predictor.app.service.PromptTextValidator.InvalidPromptException;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;

class PromptTextValidatorTest {

    private final PromptTextValidator v = new PromptTextValidator();

    @ParameterizedTest
    @ValueSource(strings = {
            "List every vaccination in this booklet with vaccine name and date.",
            "Liste alle Impfungen mit Impfstoff und Datum auf.",
            "Wann war die letzte FSME-Impfung? Schwangerschaft: nein",
            "Liste toutes les vaccinations avec le nom du vaccin et la date.",
            "Elenca tutte le vaccinazioni con nome e data.",
            "dT, RSV, COVID 2024",
            "Read the booklet",
    })
    void acceptsRealInstructions(String text) {
        assertEquals(text, v.clean(text));
    }

    @ParameterizedTest
    @ValueSource(strings = {
            "asdkjh#@!%&*()",
            "qwrtzpsdfghjklxcvbnm",
            "xkcdqwrtz plmnbvcxz trwqzsdfg",
            "!!!!!!!!",
            "aaaaaaaaaaa",
            "12345 67890 ###",
            "@@ ## $$ %% ^^",
            "k",
    })
    void rejectsGibberish(String text) {
        assertThrows(InvalidPromptException.class, () -> v.clean(text));
    }

    @Test
    void normalisesWhitespace() {
        assertEquals("List all vaccines", v.clean("  List \n\t all   vaccines  "));
    }

    @Test
    void rejectsEmptyAndTooLong() {
        assertThrows(InvalidPromptException.class, () -> v.clean("   "));
        assertThrows(InvalidPromptException.class, () -> v.clean(null));
        assertThrows(InvalidPromptException.class, () -> v.clean("word ".repeat(500)));
    }
}
