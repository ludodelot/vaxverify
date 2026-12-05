package com.predictor.app.service;

import org.springframework.stereotype.Component;

import java.util.Arrays;
import java.util.List;
import java.util.regex.Pattern;

/**
 * Cleans up the prompt text and rejects input that is clearly not a readable instruction
 * (e.g. "asdkjh#@!%", "qwrtzxcv", "!!!!!!"), so we do not waste ~30 s of model time on it.
 * <p>
 * Heuristic, language-neutral (works for DE / FR / IT / EN, accents included):
 * enough of the text must be letters, and most words must look pronounceable
 * (contain a vowel, no long consonant runs, no long repeated characters).
 */
@Component
public class PromptTextValidator {

    static final int MAX_LENGTH = 2000;

    private static final Pattern WHITESPACE = Pattern.compile("\\s+");
    private static final Pattern NON_LETTERS = Pattern.compile("[^\\p{L}]+");
    private static final Pattern REPEATED_CHAR = Pattern.compile("(.)\\1{4,}");          // "aaaaa", "!!!!!"
    private static final Pattern VOWEL = Pattern.compile("[aeiouyäöüàâæçéèêëîïôœùûÿáíóúåø]", Pattern.CASE_INSENSITIVE);
    private static final Pattern CONSONANT_RUN = Pattern.compile("[^aeiouyäöüàâæéèêëîïôœùûÿáíóúåø]{7,}", Pattern.CASE_INSENSITIVE);

    /** @return the normalised text (trimmed, whitespace collapsed); throws if it is not usable. */
    public String clean(String raw) {
        if (raw == null || raw.isBlank()) {
            throw new InvalidPromptException("promptText is empty");
        }
        String text = WHITESPACE.matcher(raw.strip()).replaceAll(" ");
        if (text.length() > MAX_LENGTH) {
            throw new InvalidPromptException("promptText is too long (max " + MAX_LENGTH + " characters)");
        }
        if (!looksLikeLanguage(text)) {
            throw new InvalidPromptException(
                    "promptText does not look like a readable instruction - please write it in words, "
                            + "e.g. \"List every vaccination with name and date\"");
        }
        return text;
    }

    boolean looksLikeLanguage(String text) {
        if (REPEATED_CHAR.matcher(text).find()) return false;

        String compact = text.replace(" ", "");
        long letters = compact.codePoints().filter(Character::isLetter).count();
        if (letters < 2 || letters < compact.length() * 0.6) return false;    // mostly symbols / digits

        List<String> words = Arrays.stream(NON_LETTERS.split(text))
                .filter(w -> w.length() >= 2)
                .toList();
        if (words.isEmpty()) return false;

        long readable = words.stream().filter(PromptTextValidator::isReadableWord).count();
        return readable * 2 >= words.size() + 1;                                 // clear majority readable
    }

    private static boolean isReadableWord(String w) {
        if (w.length() <= 3) return true;                                       // "dT", "RSV", "und", "et"
        if (w.equals(w.toUpperCase()) && w.length() <= 6) return true;           // abbreviations: "COVID", "FSME"
        return VOWEL.matcher(w).find() && !CONSONANT_RUN.matcher(w).find();
    }

    /** Client sent an unusable prompt -> 400. */
    public static class InvalidPromptException extends RuntimeException {
        public InvalidPromptException(String message) {
            super(message);
        }
    }
}
