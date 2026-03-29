import { format, addDays, subDays } from "date-fns";

export function formatDate(date: Date): string {
  return format(date, "yyyy-MM-dd");
}

export function today(): string {
  return formatDate(new Date());
}

export function displayDate(dateStr: string): string {
  const date = new Date(dateStr + "T00:00:00");
  return format(date, "EEEE, MMMM d, yyyy");
}

export function nextDay(dateStr: string): string {
  return formatDate(addDays(new Date(dateStr + "T00:00:00"), 1));
}

export function prevDay(dateStr: string): string {
  return formatDate(subDays(new Date(dateStr + "T00:00:00"), 1));
}
