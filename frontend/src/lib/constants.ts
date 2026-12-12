export const RECURRENCE_LABELS: Record<string, string> = {
  none: "One-time",
  monthly: "Every month",
  quarterly: "Every 3 months",
  half_yearly: "Every 6 months",
  yearly: "Every year",
};

export const URGENCY_META: Record<string, { label: string; tone: "neutral" | "amber" | "red" }> = {
  routine: { label: "Routine", tone: "neutral" },
  soon: { label: "Address soon", tone: "amber" },
  urgent: { label: "Urgent — safety first", tone: "red" },
};

export const PRIORITY_META: Record<string, { label: string; tone: "neutral" | "blue" | "amber" }> = {
  low: { label: "Seasonal / Low", tone: "neutral" },
  medium: { label: "Recommended", tone: "blue" },
  high: { label: "Due soon", tone: "amber" },
};

export const URBAN_COMPANY_PUBLIC_URL = "https://www.urbancompany.com";
