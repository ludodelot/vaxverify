package com.predictor.app.service;

import java.time.DateTimeException;
import java.text.Normalizer;
import java.time.LocalDate;
import java.time.Month;
import java.time.format.TextStyle;
import java.util.ArrayList;
import java.util.HashSet;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Locale;
import java.util.Set;
import java.util.regex.Matcher;
import java.util.regex.Pattern;
import java.util.stream.Stream;

/**
 * Dates as written in Swiss booklets -> ISO date + precision. Same rules as parse_date in app/extract.py:
 * "12.03.19" -> 2019-03-12 (day), "3/2021" -> 2021-03-01 (month), "2015" -> 2015-01-01 (year).
 * Month/year-only dates get the EARLIEST possible day (a booster then shows as due sooner, never later).
 * Month names in DE/FR/IT/RM/EN ("02. JUNI 1996", "03. FEB. 1997", "08. LUG. 2010", "7.Mai76") are first
 * rewritten to digits ("02.06.1996"); an abbreviation must be a >= 3-letter prefix of ONE month.
 * Anything else, impossible dates (31.02.) and future dates -> unreadable (null), never a guess.
 */
public final class SwissDateParser {

    public record Parsed(LocalDate date, String precision) {
        static final Parsed NONE = new Parsed(null, null);
    }

    private static final Pattern DAY = Pattern.compile("(\\d{1,2})[./-](\\d{1,2})[./-](\\d{2}|\\d{4})");
    private static final Pattern MONTH = Pattern.compile("(\\d{1,2})[./-](\\d{4}|\\d{2})");
    private static final Pattern YEAR = Pattern.compile("(19|20)\\d{2}");

    /** Languages whose month names a booklet may use: the four Swiss national languages + English. */
    private static final List<Locale> LOCALES = Stream.of("de-CH", "fr-CH", "it-CH", "rm-CH", "en")
            .map(Locale::forLanguageTag).toList();

    /**
     * Index = month - 1. Built from the JDK's locale data (CLDR), not typed in: full and short names,
     * written and stand-alone forms, accents folded, lowercase, dots removed ("févr." -> "fevr").
     * German umlauts are also kept as "ae/oe/ue" ("März" -> "marz" and "maerz"); Romansh articles
     * ("da schaner", "d’avrigl") are accepted before the month.
     */
    private static final List<Set<String>> MONTH_NAMES = buildMonthNames();

    static List<Set<String>> buildMonthNames() {
        List<Set<String>> months = new ArrayList<>();
        for (Month month : Month.values()) {
            Set<String> names = new LinkedHashSet<>();
            for (Locale locale : LOCALES)
                for (TextStyle style : List.of(TextStyle.FULL_STANDALONE, TextStyle.FULL, TextStyle.SHORT_STANDALONE, TextStyle.SHORT)) {
                    String[] words = month.getDisplayName(style, locale).toLowerCase(locale).split("[\\s'’]+");
                    String word = words[words.length - 1];
                    for (String v : List.of(word, word.replace("ä", "ae").replace("ö", "oe").replace("ü", "ue"))) {
                        String f = fold(v);
                        if (f.length() >= 3 && f.chars().allMatch(c -> c >= 'a' && c <= 'z')) names.add(f);
                    }
                }
            months.add(Set.copyOf(names));
        }
        return List.copyOf(months);
    }

    private static String fold(String s) {
        return Normalizer.normalize(s, Normalizer.Form.NFKD).replaceAll("\\p{M}", "")
                .toLowerCase(Locale.ROOT).replaceAll("[. ]", "");
    }

    private static final Pattern NAMED = Pattern.compile(
            "(?:(\\d{1,2})\\s*[./-]?\\s*)?(?:(?i:da\\s+|d[’']))?(\\p{L}+)\\.?\\s*[./-]?\\s*(\\d{4}|\\d{2})");

    private SwissDateParser() {
    }

    /** Month word -> 1..12, or 0 when unknown or ambiguous ("Jui"). */
    static int monthNumber(String word) {
        String w = fold(word);
        if (w.length() < 3 || !w.chars().allMatch(Character::isLetter)) return 0;
        Set<Integer> hits = new HashSet<>();
        for (int i = 0; i < MONTH_NAMES.size(); i++)
            for (String name : MONTH_NAMES.get(i)) if (name.startsWith(w)) hits.add(i + 1);
        return hits.size() == 1 ? hits.iterator().next() : 0;
    }

    /** "02. JUNI 1996" -> "02.06.1996", "Juli 98" -> "07.98"; anything else is returned unchanged. */
    public static String normalizeMonthNames(String text) {
        if (text == null) return null;
        Matcher m = NAMED.matcher(text.strip());
        if (!m.matches()) return text;
        int mo = monthNumber(m.group(2));
        if (mo == 0) return text;
        return m.group(1) != null
                ? String.format("%02d.%02d.%s", Integer.parseInt(m.group(1)), mo, m.group(3))
                : String.format("%02d.%s", mo, m.group(3));
    }

    public static Parsed parse(String text, LocalDate today) {
        if (text == null || text.isBlank()) return Parsed.NONE;
        String t = normalizeMonthNames(text).strip().replace(" ", "");
        try {
            Matcher m = DAY.matcher(t);
            if (m.matches()) {
                LocalDate d = LocalDate.of(year(m.group(3), today), Integer.parseInt(m.group(2)), Integer.parseInt(m.group(1)));
                return d.isAfter(today) ? Parsed.NONE : new Parsed(d, "day");
            }
            m = MONTH.matcher(t);
            if (m.matches() && Integer.parseInt(m.group(1)) >= 1 && Integer.parseInt(m.group(1)) <= 12) {
                LocalDate d = LocalDate.of(year(m.group(2), today), Integer.parseInt(m.group(1)), 1);
                return d.isAfter(today) ? Parsed.NONE : new Parsed(d, "month");
            }
            if (YEAR.matcher(t).matches()) {
                LocalDate d = LocalDate.of(Integer.parseInt(t), 1, 1);
                return d.isAfter(today) ? Parsed.NONE : new Parsed(d, "year");
            }
        } catch (DateTimeException e) {   // 31.02.20, month 13, ...
            return Parsed.NONE;
        }
        return Parsed.NONE;
    }

    /** Two-digit years: up to this year's two digits -> 20xx, otherwise 19xx ("98" -> 1998, "19" -> 2019). */
    private static int year(String y, LocalDate today) {
        int v = Integer.parseInt(y);
        if (v < 100) v += (v <= today.getYear() % 100) ? 2000 : 1900;
        return v;
    }
}
