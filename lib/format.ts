const MONTHS = ["янв", "фев", "мар", "апр", "май", "июн", "июл", "авг", "сен", "окт", "ноя", "дек"];

/** "2022-03" → "мар 2022"; "present" → "н. в." */
export function formatYearMonth(value?: string) {
  if (!value) return "";
  if (value === "present") return "н. в.";
  const [y, m] = value.split("-");
  return `${MONTHS[Number(m) - 1]} ${y}`;
}

export function formatPeriod(start?: string, end?: string) {
  const a = formatYearMonth(start);
  const b = formatYearMonth(end);
  return a && b ? `${a} — ${b}` : a || b;
}

const rtf = new Intl.RelativeTimeFormat("ru", { numeric: "auto" });

/** "5 минут назад", "вчера", or a date for anything older than a week. */
export function formatRelative(ts: number, now = Date.now()) {
  // clocks are rounded to the minute in the UI → never show a change "in the future"
  const diff = Math.min(0, Math.round((ts - now) / 1000));
  const abs = Math.abs(diff);
  if (abs < 45) return "только что";
  if (abs < 3600) return rtf.format(Math.round(diff / 60), "minute");
  if (abs < 86400) return rtf.format(Math.round(diff / 3600), "hour");
  if (abs < 7 * 86400) return rtf.format(Math.round(diff / 86400), "day");
  return new Date(ts).toLocaleDateString("ru-RU", { day: "numeric", month: "long", year: "numeric" });
}

export function pluralRu(n: number, forms: [string, string, string]) {
  const m10 = n % 10;
  const m100 = n % 100;
  if (m10 === 1 && m100 !== 11) return forms[0];
  if (m10 >= 2 && m10 <= 4 && (m100 < 12 || m100 > 14)) return forms[1];
  return forms[2];
}
