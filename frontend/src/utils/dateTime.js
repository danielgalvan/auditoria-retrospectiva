/** Formata datas e horários para as telas em português do Brasil. */
export function formatDateTime(value, fallback = "—", options = {}) {
  if (!value) return fallback;

  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) {
    return options.invalidValue === "raw" ? String(value) : fallback;
  }

  if (options.localeDefault) return date.toLocaleString("pt-BR");
  if (options.hourMinute24) {
    const formattedDate = date.toLocaleDateString("pt-BR");
    const formattedTime = date.toLocaleTimeString("pt-BR", {
      hour: "2-digit",
      minute: "2-digit",
      hour12: false,
    });
    return `${formattedDate} ${formattedTime}`;
  }

  const formatOptions = { dateStyle: options.dateStyle || "short" };
  const hasTimeStyle = Object.prototype.hasOwnProperty.call(options, "timeStyle");
  if (hasTimeStyle ? options.timeStyle : true) {
    formatOptions.timeStyle = hasTimeStyle ? options.timeStyle : "short";
  }
  if (options.hour12 !== undefined) formatOptions.hour12 = options.hour12;

  const formatted = new Intl.DateTimeFormat("pt-BR", formatOptions).format(date);
  return options.separator ? formatted.replace(", ", options.separator) : formatted;
}

export function formatLocaleDateTime(value, fallback = "—", invalidValue = "fallback") {
  return formatDateTime(value, fallback, { localeDefault: true, invalidValue });
}

export function formatIsoDate(value, fallback = "") {
  if (!value) return fallback;
  const match = String(value)
    .slice(0, 10)
    .match(/^(\d{4})-(\d{2})-(\d{2})$/);
  return match ? `${match[3]}/${match[2]}/${match[1]}` : fallback;
}
