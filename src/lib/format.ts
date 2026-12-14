const DATE = new Intl.DateTimeFormat("en-GB", {
  day: "2-digit",
  month: "short",
  year: "numeric",
  timeZone: "UTC",
});

const DATE_TIME = new Intl.DateTimeFormat("en-GB", {
  day: "2-digit",
  month: "short",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
  hour12: false,
  timeZone: "UTC",
});

export const formatDate = (timestamp: number): string =>
  Number.isFinite(timestamp) && timestamp > 0
    ? DATE.format(new Date(timestamp))
    : "—";

export const formatDateTime = (timestamp: number): string =>
  Number.isFinite(timestamp) && timestamp > 0
    ? `${DATE_TIME.format(new Date(timestamp))} UTC`
    : "Timestamp unavailable";

export const formatNumber = (value: number): string =>
  Number.isFinite(value) ? Math.round(value).toLocaleString("en-US") : "0";
