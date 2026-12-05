package com.predictor.app.service;

import java.time.DateTimeException;
import java.time.LocalDate;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/**
 * Dates as written in Swiss booklets -> ISO date + precision. Same rules as parse_date in app/extract.py:
 * "12.03.19" -> 2019-03-12 (day), "3/2021" -> 2021-03-01 (month), "2015" -> 2015-01-01 (year).
 * Month/year-only dates get the EARLIEST possible day (a booster then shows as due sooner, never later).
 * Anything else, impossible dates (31.02.) and future dates -> unreadable (null), never a guess.
 */
public final class SwissDateParser {

    public record Parsed(LocalDate date, String precision) {
        static final Parsed NONE = new Parsed(null, null);
    }

    private static final Pattern DAY = Pattern.compile("(\\d{1,2})[./-](\\d{1,2})[./-](\\d{2}|\\d{4})");
    private static final Pattern MONTH = Pattern.compile("(\\d{1,2})[./-](\\d{4}|\\d{2})");
    private static final Pattern YEAR = Pattern.compile("(19|20)\\d{2}");

    private SwissDateParser() {
    }

    public static Parsed parse(String text, LocalDate today) {
        if (text == null || text.isBlank()) return Parsed.NONE;
        String t = text.strip().replace(" ", "");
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
