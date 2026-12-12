import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";
import { differenceInCalendarDays, format, parseISO } from "date-fns";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function formatDate(value?: string | null): string {
  if (!value) return "—";
  try {
    return format(parseISO(value), "dd MMM yyyy");
  } catch {
    return value;
  }
}

export function formatCurrency(value?: number | string | null, currency = "INR"): string {
  if (value === null || value === undefined || value === "") return "—";
  const num = typeof value === "string" ? Number(value) : value;
  if (Number.isNaN(num)) return "—";
  try {
    return new Intl.NumberFormat("en-IN", {
      style: "currency",
      currency,
      maximumFractionDigits: 0,
    }).format(num);
  } catch {
    return `${currency} ${num}`;
  }
}

export function relativeDueLabel(dateStr: string): { text: string; tone: "red" | "amber" | "blue" | "neutral" } {
  try {
    const diff = differenceInCalendarDays(parseISO(dateStr), new Date());
    if (diff < 0) return { text: `${Math.abs(diff)}d overdue`, tone: "amber" };
    if (diff === 0) return { text: "Due today", tone: "amber" };
    if (diff <= 14) return { text: `In ${diff}d`, tone: "blue" };
    return { text: `In ${diff}d`, tone: "neutral" };
  } catch {
    return { text: dateStr, tone: "neutral" };
  }
}
