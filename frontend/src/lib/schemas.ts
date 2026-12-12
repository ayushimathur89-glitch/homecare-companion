import { z } from "zod";

export const profileUpdateSchema = z.object({
  display_name: z.string().max(120).optional().nullable(),
  city: z.string().max(120).optional().nullable(),
  onboarded: z.boolean().optional(),
});

export const homeFormSchema = z.object({
  name: z.string().trim().min(1, "Please enter a name for this home").max(120),
  home_type: z.enum(["apartment", "independent_house", "villa", "other"]),
  city: z.string().max(120).optional().nullable(),
  bedrooms: z.coerce.number().int().min(0).max(50).optional().nullable(),
  bathrooms: z.coerce.number().int().min(0).max(50).optional().nullable(),
  year_built: z.coerce.number().int().min(1800).max(2100).optional().nullable(),
  notes: z.string().max(2000).optional().nullable(),
});

export const assetFormSchema = z.object({
  home_id: z.string().uuid("Select a home"),
  category: z.string().min(1, "Select a category"),
  name: z.string().trim().min(1, "Enter an appliance or fixture name").max(120),
  brand: z.string().max(120).optional().nullable(),
  model: z.string().max(120).optional().nullable(),
  installed_on: z.string().optional().nullable(),
  warranty_until: z.string().optional().nullable(),
  notes: z.string().max(2000).optional().nullable(),
});

export const serviceFormSchema = z
  .object({
    home_id: z.string().uuid().optional().nullable(),
    asset_id: z.string().uuid().optional().nullable(),
    category: z.string().min(1, "Select a category"),
    title: z.string().trim().min(1, "Enter a short title").max(200),
    service_date: z.string().optional().nullable(),
    approximate_date_text: z.string().max(120).optional().nullable(),
    provider_type: z.enum(["urban_company", "local_provider", "brand_service", "self", "other"]),
    provider_name: z.string().max(160).optional().nullable(),
    cost: z.union([z.coerce.number().min(0).max(10000000), z.literal(""), z.null()]).optional(),
    currency: z.string().length(3),
    rating: z.union([z.coerce.number().int().min(1).max(5), z.literal(""), z.null()]).optional(),
    warranty_until: z.string().optional().nullable(),
    notes: z.string().max(4000).optional().nullable(),
    source_type: z.enum(["manual", "ai_assisted"]).optional(),
    create_reminder: z.boolean().optional(),
    reminder_due_date: z.string().optional().nullable(),
  })
  .refine((d) => Boolean((d.service_date && d.service_date.trim()) || (d.approximate_date_text && d.approximate_date_text.trim())), {
    message: "Provide either an exact service date or an approximate date",
    path: ["service_date"],
  });

export const reminderFormSchema = z.object({
  home_id: z.string().uuid().optional().nullable(),
  category: z.string().min(1, "Select a category"),
  title: z.string().trim().min(1, "Enter a reminder title").max(200),
  due_date: z.string().min(1, "Select a due date"),
  recurrence: z.enum(["none", "monthly", "quarterly", "half_yearly", "yearly"]),
  notes: z.string().max(2000).optional().nullable(),
});

export const prepBriefFormSchema = z.object({
  problem_description: z.string().trim().min(5, "Describe the issue or upcoming job (at least 5 characters)").max(2000),
  category: z.string().optional().nullable(),
  home_id: z.string().uuid().optional().nullable(),
  asset_id: z.string().uuid().optional().nullable(),
  include_history: z.boolean().optional(),
});

// API response schemas (validated at boundary)
export const profileOutSchema = z.object({
  id: z.string().uuid(),
  email: z.string().nullable(),
  display_name: z.string().nullable(),
  city: z.string().nullable(),
  onboarded: z.boolean(),
  email_nudges_enabled: z.boolean().optional(),
  created_at: z.string(),
});

export const homeOutSchema = z.object({
  id: z.string().uuid(),
  name: z.string(),
  home_type: z.string(),
  city: z.string().nullable(),
  bedrooms: z.number().nullable(),
  bathrooms: z.number().nullable(),
  year_built: z.number().nullable(),
  notes: z.string().nullable(),
  is_demo: z.boolean(),
  created_at: z.string(),
});

export const assetOutSchema = z.object({
  id: z.string().uuid(),
  home_id: z.string().uuid(),
  category: z.string(),
  name: z.string(),
  brand: z.string().nullable(),
  model: z.string().nullable(),
  installed_on: z.string().nullable(),
  warranty_until: z.string().nullable(),
  notes: z.string().nullable(),
  is_demo: z.boolean(),
  created_at: z.string(),
});

export const serviceOutSchema = z.object({
  id: z.string().uuid(),
  home_id: z.string().uuid().nullable(),
  asset_id: z.string().uuid().nullable(),
  category: z.string(),
  title: z.string(),
  service_date: z.string().nullable(),
  approximate_date_text: z.string().nullable().optional(),
  provider_type: z.string(),
  provider_name: z.string().nullable(),
  cost: z.union([z.string(), z.number()]).nullable(),
  currency: z.string(),
  rating: z.number().nullable(),
  warranty_until: z.string().nullable(),
  notes: z.string().nullable(),
  source_type: z.string().optional(),
  is_demo: z.boolean(),
  created_at: z.string(),
});

export const reminderOutSchema = z.object({
  id: z.string().uuid(),
  home_id: z.string().uuid().nullable(),
  service_record_id: z.string().uuid().nullable(),
  category: z.string(),
  title: z.string(),
  due_date: z.string(),
  recurrence: z.string(),
  status: z.string(),
  source: z.string(),
  notes: z.string().nullable(),
  completed_at: z.string().nullable(),
  is_demo: z.boolean(),
  created_at: z.string(),
});

export const suggestionOutSchema = z.object({
  id: z.string().uuid(),
  home_id: z.string().uuid().nullable(),
  category: z.string(),
  title: z.string(),
  rationale: z.string(),
  suggested_timing: z.string().nullable().optional(),
  suggested_date: z.string().nullable(),
  evidence_basis: z.string().optional(),
  supporting_information: z.string().nullable().optional(),
  recommended_next_step: z.string().nullable().optional(),
  confidence_label: z.string().optional(),
  priority: z.string(),
  status: z.string(),
  source: z.string(),
  model: z.string().nullable(),
  reminder_id: z.string().uuid().nullable().optional(),
  created_at: z.string(),
});

export const prepBriefOutSchema = z.object({
  id: z.string().uuid(),
  home_id: z.string().uuid().nullable(),
  asset_id: z.string().uuid().nullable(),
  category: z.string(),
  title: z.string(),
  problem_description: z.string(),
  previous_work: z.string().nullable().optional(),
  questions_to_ask: z.array(z.string()).optional(),
  information_to_confirm: z.array(z.string()).optional(),
  urgency: z.string(),
  summary: z.string(),
  content: z.record(z.any()),
  source: z.string(),
  model: z.string().nullable(),
  created_at: z.string(),
});

export const prepBriefDraftSchema = z.object({
  home_id: z.string().uuid().nullable(),
  asset_id: z.string().uuid().nullable(),
  category: z.string(),
  title: z.string(),
  requirement: z.string(),
  previous_work: z.string().nullable(),
  questions_to_ask: z.array(z.string()),
  information_to_confirm: z.array(z.string()),
  urgency: z.string(),
  summary: z.string(),
  content: z.record(z.any()),
  source: z.string(),
  model: z.string().nullable(),
  notice: z.string().nullable().optional(),
});

export const metaOutSchema = z.object({
  version: z.string(),
  ai_enabled: z.boolean(),
  ai_model: z.string().nullable(),
  email_enabled: z.boolean().optional(),
  categories: z.array(
    z.object({
      key: z.string(),
      label: z.string(),
      group: z.string(),
      interval_months: z.number().nullable(),
      interval_note: z.string(),
    })
  ),
  provider_types: z.record(z.string()),
  recurrences: z.record(z.number()),
  home_types: z.record(z.string()),
});

export const dashboardOutSchema = z.object({
  profile: profileOutSchema,
  counts: z.record(z.number()),
  spend_last_12_months: z.union([z.string(), z.number()]),
  overdue: z.array(reminderOutSchema),
  upcoming: z.array(reminderOutSchema),
  recent_services: z.array(serviceOutSchema),
  suggestions: z.array(suggestionOutSchema),
  category_breakdown: z.array(
    z.object({
      category: z.string(),
      label: z.string(),
      count: z.number(),
      spend: z.number(),
    })
  ),
  has_demo_data: z.boolean(),
});

export type Profile = z.infer<typeof profileOutSchema>;
export type Home = z.infer<typeof homeOutSchema>;
export type Asset = z.infer<typeof assetOutSchema>;
export type ServiceRecord = z.infer<typeof serviceOutSchema>;
export type Reminder = z.infer<typeof reminderOutSchema>;
export type Suggestion = z.infer<typeof suggestionOutSchema>;
export type PrepBrief = z.infer<typeof prepBriefOutSchema>;
export type PrepBriefDraft = z.infer<typeof prepBriefDraftSchema>;
export type Meta = z.infer<typeof metaOutSchema>;
export type DashboardData = z.infer<typeof dashboardOutSchema>;
export type HomeFormValues = z.infer<typeof homeFormSchema>;
export type AssetFormValues = z.infer<typeof assetFormSchema>;
export type ServiceFormValues = z.infer<typeof serviceFormSchema>;
export type ReminderFormValues = z.infer<typeof reminderFormSchema>;
export type PrepBriefFormValues = z.infer<typeof prepBriefFormSchema>;
