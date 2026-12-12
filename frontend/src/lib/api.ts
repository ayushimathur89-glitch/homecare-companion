import { z } from "zod";
import { supabase } from "./supabase";
import {
  assetOutSchema,
  dashboardOutSchema,
  homeOutSchema,
  metaOutSchema,
  prepBriefDraftSchema,
  prepBriefOutSchema,
  profileOutSchema,
  reminderOutSchema,
  serviceOutSchema,
  suggestionOutSchema,
} from "./schemas";

const BASE = (import.meta.env.VITE_API_URL || "").replace(/\/$/, "");

export class ApiError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

async function authHeaders(): Promise<Record<string, string>> {
  if (!supabase) return {};
  const { data } = await supabase.auth.getSession();
  const token = data.session?.access_token;
  return token ? { Authorization: `Bearer ${token}` } : {};
}

async function request<T>(
  path: string,
  options: RequestInit = {},
  schema?: z.ZodType<T>,
  requireAuth = true
): Promise<{ data: T; notice: string | null }> {
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    ...(options.headers as Record<string, string> | undefined),
  };
  if (requireAuth) {
    Object.assign(headers, await authHeaders());
  }

  const res = await fetch(`${BASE}/api${path}`, { ...options, headers });
  const notice = res.headers.get("X-HomeCare-Notice");

  if (!res.ok) {
    if (res.status === 401 && requireAuth && supabase) {
      // Handle expired or revoked session cleanly.
      await supabase.auth.signOut();
    }
    let detail = `Request failed (${res.status})`;
    try {
      const err = await res.json();
      if (typeof err?.detail === "string") detail = err.detail;
    } catch {
      // ignore non-json error body
    }
    throw new ApiError(res.status, detail);
  }

  if (res.status === 204) {
    return { data: undefined as T, notice };
  }

  const json = await res.json();
  const parsed = schema ? schema.parse(json) : (json as T);
  return { data: parsed, notice };
}

export const api = {
  meta: () => request("/meta", { method: "GET" }, metaOutSchema, false).then((r) => r.data),
  dashboard: () => request("/dashboard", { method: "GET" }, dashboardOutSchema).then((r) => r.data),

  me: () => request("/me", { method: "GET" }, profileOutSchema).then((r) => r.data),
  updateMe: (body: { display_name?: string | null; city?: string | null; onboarded?: boolean; email_nudges_enabled?: boolean }) =>
    request("/me", { method: "PATCH", body: JSON.stringify(body) }, profileOutSchema).then((r) => r.data),
  sendTestEmail: () => request<{ status: string }>("/me/test-email", { method: "POST" }).then((r) => r.data),
  exportData: () => request<Record<string, unknown>>("/me/export", { method: "GET" }).then((r) => r.data),
  deleteAllData: () => request<void>("/me/data", { method: "DELETE" }).then((r) => r.data),

  loadDemo: () => request<{ status: string }>("/demo", { method: "POST" }).then((r) => r.data),
  clearDemo: () => request<void>("/demo", { method: "DELETE" }).then((r) => r.data),

  listHomes: () => request("/homes", { method: "GET" }, z.array(homeOutSchema)).then((r) => r.data),
  createHome: (body: unknown) => request("/homes", { method: "POST", body: JSON.stringify(body) }, homeOutSchema).then((r) => r.data),
  updateHome: (id: string, body: unknown) =>
    request(`/homes/${id}`, { method: "PUT", body: JSON.stringify(body) }, homeOutSchema).then((r) => r.data),
  deleteHome: (id: string) => request<void>(`/homes/${id}`, { method: "DELETE" }).then((r) => r.data),

  listAssets: (homeId?: string) =>
    request(homeId ? `/assets?home_id=${encodeURIComponent(homeId)}` : "/assets", { method: "GET" }, z.array(assetOutSchema)).then(
      (r) => r.data
    ),
  createAsset: (body: unknown) =>
    request("/assets", { method: "POST", body: JSON.stringify(body) }, assetOutSchema).then((r) => r.data),
  updateAsset: (id: string, body: unknown) =>
    request(`/assets/${id}`, { method: "PUT", body: JSON.stringify(body) }, assetOutSchema).then((r) => r.data),
  deleteAsset: (id: string) => request<void>(`/assets/${id}`, { method: "DELETE" }).then((r) => r.data),

  listServices: (params: Record<string, string | undefined> = {}) => {
    const qs = new URLSearchParams();
    for (const [k, v] of Object.entries(params)) {
      if (v) qs.set(k, v);
    }
    const q = qs.toString();
    return request(`/services${q ? `?${q}` : ""}`, { method: "GET" }, z.array(serviceOutSchema)).then((r) => r.data);
  },
  createService: (body: unknown) =>
    request(
      "/services",
      { method: "POST", body: JSON.stringify(body) },
      z.object({ service: serviceOutSchema, reminder: reminderOutSchema.nullable() })
    ).then((r) => r.data),
  updateService: (id: string, body: unknown) =>
    request(`/services/${id}`, { method: "PUT", body: JSON.stringify(body) }, serviceOutSchema).then((r) => r.data),
  deleteService: (id: string) => request<void>(`/services/${id}`, { method: "DELETE" }).then((r) => r.data),

  listReminders: (status?: string) =>
    request(status ? `/reminders?status=${encodeURIComponent(status)}` : "/reminders", { method: "GET" }, z.array(reminderOutSchema)).then(
      (r) => r.data
    ),
  createReminder: (body: unknown) =>
    request("/reminders", { method: "POST", body: JSON.stringify(body) }, reminderOutSchema).then((r) => r.data),
  updateReminder: (id: string, body: unknown) =>
    request(`/reminders/${id}`, { method: "PUT", body: JSON.stringify(body) }, reminderOutSchema).then((r) => r.data),
  completeReminder: (id: string) =>
    request(
      `/reminders/${id}/complete`,
      { method: "POST" },
      z.object({ completed: reminderOutSchema, next: reminderOutSchema.nullable() })
    ).then((r) => r.data),
  snoozeReminder: (id: string, days: number) =>
    request(`/reminders/${id}/snooze`, { method: "POST", body: JSON.stringify({ days }) }, reminderOutSchema).then((r) => r.data),
  dismissReminder: (id: string) =>
    request(`/reminders/${id}/dismiss`, { method: "POST" }, reminderOutSchema).then((r) => r.data),
  reopenReminder: (id: string) =>
    request(`/reminders/${id}/reopen`, { method: "POST" }, reminderOutSchema).then((r) => r.data),
  deleteReminder: (id: string) => request<void>(`/reminders/${id}`, { method: "DELETE" }).then((r) => r.data),

  listSuggestions: (status = "new") =>
    request(`/suggestions?status=${encodeURIComponent(status)}`, { method: "GET" }, z.array(suggestionOutSchema)).then(
      (r) => r.data
    ),
  generateSuggestions: () =>
    request(
      "/suggestions/generate",
      { method: "POST" },
      z.object({
        suggestions: z.array(suggestionOutSchema),
        source: z.enum(["ai", "rules"]),
        notice: z.string().nullable(),
      })
    ).then((r) => r.data),
  acceptSuggestion: (
    id: string,
    body: { title?: string; description?: string; due_date?: string; recurrence?: string } = {}
  ) => request(`/suggestions/${id}/accept`, { method: "POST", body: JSON.stringify(body) }, reminderOutSchema).then((r) => r.data),
  dismissSuggestion: (id: string) =>
    request(`/suggestions/${id}/dismiss`, { method: "POST" }, suggestionOutSchema).then((r) => r.data),

  listPrepBriefs: () => request("/prep-briefs", { method: "GET" }, z.array(prepBriefOutSchema)).then((r) => r.data),
  generatePrepBrief: (body: unknown) =>
    request("/prep-briefs/generate", { method: "POST", body: JSON.stringify(body) }, prepBriefDraftSchema).then((r) => r.data),
  savePrepBrief: (body: unknown) =>
    request("/prep-briefs/save", { method: "POST", body: JSON.stringify(body) }, prepBriefOutSchema).then((r) => r.data),
  updatePrepBrief: (id: string, body: unknown) =>
    request(`/prep-briefs/${id}`, { method: "PUT", body: JSON.stringify(body) }, prepBriefOutSchema).then((r) => r.data),
  createPrepBrief: (body: unknown) =>
    request("/prep-briefs", { method: "POST", body: JSON.stringify(body) }, prepBriefOutSchema),
  deletePrepBrief: (id: string) => request<void>(`/prep-briefs/${id}`, { method: "DELETE" }).then((r) => r.data),

  parseServiceText: (text: string) =>
    request(
      "/assistant/parse-service",
      { method: "POST", body: JSON.stringify({ text }) },
      z.object({
        category: z.string(),
        title: z.string(),
        service_date: z.string().nullable(),
        approximate_date_text: z.string().nullable().optional(),
        work_completed: z.string().nullable().optional(),
        provider_type: z.string(),
        provider_name: z.string().nullable(),
        warranty_information: z.string().nullable().optional(),
        cost: z.union([z.string(), z.number()]).nullable(),
        notes: z.string().nullable(),
        missing_information: z.array(z.string()).optional(),
      })
    ).then((r) => r.data),
};
