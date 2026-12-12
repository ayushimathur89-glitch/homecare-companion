import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, CheckCircle2, Sparkles } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Input, Label, Textarea } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useMeta } from "@/hooks/useMeta";
import { api } from "@/lib/api";
import { serviceFormSchema, type ServiceFormValues } from "@/lib/schemas";

const todayIso = () => new Date().toISOString().slice(0, 10);

function fallbackParseNote(text: string): Partial<ServiceFormValues> {
  const lower = text.toLowerCase();
  let category = "other";
  if (/\b(ac|air\s*cond|cooling|split)\b/.test(lower)) category = "ac_service";
  else if (/\b(ro|purifier|water\s*filter|tds)\b/.test(lower)) category = "water_purifier";
  else if (/\b(geyser|water\s*heater)\b/.test(lower)) category = "geyser";
  else if (/\b(pest|cockroach|termite|ant)\b/.test(lower)) category = "pest_control";
  else if (/\b(leak|tap|pipe|plumb|sink|drain)\b/.test(lower)) category = "plumbing";
  else if (/\b(switch|socket|wire|mcb|electric|fan)\b/.test(lower)) category = "electrical";
  else if (/\b(clean|sofa|bathroom|kitchen|chimney|tank)\b/.test(lower)) category = "home_cleaning";

  let provider_type: ServiceFormValues["provider_type"] = "other";
  if (/\b(urban\s*company|uc)\b/.test(lower)) provider_type = "urban_company";
  else if (/\b(brand|voltas|lg|samsung|bosch|kent|aquaguard|daikin)\b/.test(lower)) provider_type = "brand_service";
  else if (/\b(local|plumber|electrician|technician)\b/.test(lower)) provider_type = "local_provider";

  const costMatch = text.match(/(?:rs\.?|inr|₹)\s*(\d+(?:\.\d+)?)|\bfor\s+(\d{3,6})\b/i);
  const cost = costMatch ? Number(costMatch[1] || costMatch[2]) : undefined;

  return {
    category,
    title: text.trim().slice(0, 80),
    provider_type,
    cost: cost ?? "",
    notes: text.trim(),
  };
}

export function AddServicePage() {
  const navigate = useNavigate();
  const qc = useQueryClient();
  const { data: meta } = useMeta();
  const { data: homes = [] } = useQuery({ queryKey: ["homes"], queryFn: api.listHomes });
  const { data: assets = [] } = useQuery({ queryKey: ["assets"], queryFn: () => api.listAssets() });

  const [nlNote, setNlNote] = useState("");
  const [organising, setOrganising] = useState(false);
  const [draftSource, setDraftSource] = useState<"ai" | "rules" | null>(null);
  const [missingInfo, setMissingInfo] = useState<string[]>([]);
  const [useApproxDate, setUseApproxDate] = useState(false);

  const form = useForm<ServiceFormValues>({
    resolver: zodResolver(serviceFormSchema),
    defaultValues: {
      home_id: null,
      asset_id: null,
      category: "ac_service",
      title: "",
      service_date: todayIso(),
      approximate_date_text: "",
      provider_type: "urban_company",
      provider_name: "",
      cost: "",
      currency: "INR",
      rating: "",
      warranty_until: "",
      notes: "",
      source_type: "manual",
      create_reminder: true,
      reminder_due_date: "",
    },
  });

  useEffect(() => {
    if (homes.length === 1 && !form.getValues("home_id")) {
      form.setValue("home_id", homes[0].id);
    }
  }, [homes]);

  async function handleOrganiseWithAI() {
    if (!nlNote.trim()) return;
    setOrganising(true);
    try {
      if (meta?.ai_enabled) {
        const draft = await api.parseServiceText(nlNote.trim());
        form.setValue("category", draft.category);
        form.setValue("title", draft.work_completed || draft.title);
        if (draft.service_date) {
          setUseApproxDate(false);
          form.setValue("service_date", draft.service_date);
          form.setValue("approximate_date_text", "");
        } else if (draft.approximate_date_text) {
          setUseApproxDate(true);
          form.setValue("service_date", null);
          form.setValue("approximate_date_text", draft.approximate_date_text);
        }
        form.setValue("provider_type", draft.provider_type as ServiceFormValues["provider_type"]);
        if (draft.provider_name) form.setValue("provider_name", draft.provider_name);
        if (draft.cost !== null) form.setValue("cost", Number(draft.cost));
        if (draft.notes) form.setValue("notes", draft.notes);
        setMissingInfo(draft.missing_information ?? []);
        form.setValue("source_type", "ai_assisted");
        setDraftSource("ai");
        toast.success("Organised with AI — review and edit below before saving.");
      } else {
        const draft = fallbackParseNote(nlNote);
        if (draft.category) form.setValue("category", draft.category);
        if (draft.title) form.setValue("title", draft.title);
        if (draft.provider_type) form.setValue("provider_type", draft.provider_type);
        if (draft.cost !== undefined) form.setValue("cost", draft.cost);
        if (draft.notes) form.setValue("notes", draft.notes);
        setDraftSource("rules");
        toast.success("Structured using rule-based parser — review and edit below before saving.");
      }
    } catch {
      const draft = fallbackParseNote(nlNote);
      if (draft.category) form.setValue("category", draft.category);
      if (draft.title) form.setValue("title", draft.title);
      if (draft.provider_type) form.setValue("provider_type", draft.provider_type);
      if (draft.cost !== undefined) form.setValue("cost", draft.cost);
      if (draft.notes) form.setValue("notes", draft.notes);
      setDraftSource("rules");
      toast.info("AI unavailable — filled using rule-based parsing. Review before saving.");
    } finally {
      setOrganising(false);
    }
  }

  const saveMut = useMutation({
    mutationFn: (values: ServiceFormValues) =>
      api.createService({
        ...values,
        home_id: values.home_id || null,
        asset_id: values.asset_id || null,
        service_date: useApproxDate ? null : values.service_date || null,
        approximate_date_text: useApproxDate ? values.approximate_date_text || null : null,
        provider_name: values.provider_name || null,
        cost: values.cost === "" || values.cost === undefined ? null : Number(values.cost),
        rating: values.rating === "" || values.rating === undefined ? null : Number(values.rating),
        warranty_until: values.warranty_until || null,
        notes: values.notes || null,
        source_type: values.source_type || "manual",
        reminder_due_date: values.reminder_due_date || null,
      }),
    onSuccess: (res) => {
      qc.invalidateQueries({ queryKey: ["services"] });
      qc.invalidateQueries({ queryKey: ["reminders"] });
      qc.invalidateQueries({ queryKey: ["dashboard"] });
      toast.success(res.reminder ? "Service saved and follow-up reminder created." : "Service saved to your vault.");
      navigate("/app/vault");
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const selectedHome = form.watch("home_id");
  const filteredAssets = selectedHome ? assets.filter((a) => a.home_id === selectedHome) : assets;

  return (
    <div className="max-w-3xl space-y-6">
      <div className="flex items-center gap-3">
        <Button variant="ghost" size="icon" onClick={() => navigate(-1)} aria-label="Go back">
          <ArrowLeft className="h-4 w-4" />
        </Button>
        <div>
          <h1 className="font-display text-2xl font-bold text-[#0b1f3a]">Add Service Record</h1>
          <p className="text-sm text-slate-500">
            Describe what happened in plain language, or fill in the structured fields directly.
          </p>
        </div>
      </div>

      {/* Natural language quick capture */}
      <Card className="border-[#cfe2f7] bg-gradient-to-br from-[#f4f8fd] to-white">
        <CardHeader>
          <div className="flex items-center justify-between gap-2">
            <CardTitle className="flex items-center gap-2 text-base">
              <Sparkles className="h-4 w-4 text-[#1d4478]" /> Describe in natural language
            </CardTitle>
            {draftSource && (
              <Badge variant="green">
                <CheckCircle2 className="h-3 w-3" />
                {draftSource === "ai" ? "AI draft ready" : "Rule-based draft ready"}
              </Badge>
            )}
          </div>
          <CardDescription>
            Paste or type a quick note and click “Organise with AI”. You can review and edit everything below before saving.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          <Textarea
            rows={2}
            value={nlNote}
            onChange={(e) => setNlNote(e.target.value)}
            placeholder="e.g. Got living room split AC jet serviced by Urban Company last Sunday for ₹599, technician said gas pressure is fine for 6 months."
            className="bg-white"
          />
          <Button
            type="button"
            variant="secondary"
            onClick={handleOrganiseWithAI}
            disabled={organising || nlNote.trim().length < 4}
          >
            <Sparkles className="h-4 w-4" />
            {organising ? "Organising…" : "Organise with AI"}
          </Button>
          {missingInfo.length > 0 && (
            <div className="rounded-xl border border-amber-200 bg-amber-50/70 p-3 text-xs text-amber-900">
              <span className="font-semibold">Missing details not invented: </span>
              {missingInfo.join(" · ")}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Structured review & edit form */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Review &amp; save details</CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={form.handleSubmit((v) => saveMut.mutate(v))} className="space-y-4">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label>Service category</Label>
                <Select value={form.watch("category")} onValueChange={(v) => form.setValue("category", v)}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {(meta?.categories ?? []).map((c) => (
                      <SelectItem key={c.key} value={c.key}>
                        {c.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <Label htmlFor="add-date">{useApproxDate ? "Approximate date" : "Service date"}</Label>
                  <button
                    type="button"
                    onClick={() => {
                      const next = !useApproxDate;
                      setUseApproxDate(next);
                      if (next) form.setValue("service_date", null);
                      else form.setValue("service_date", todayIso());
                    }}
                    className="text-xs font-medium text-[#1d4478] hover:underline cursor-pointer"
                  >
                    {useApproxDate ? "Use exact date" : "Date unknown? Use approximate"}
                  </button>
                </div>
                {useApproxDate ? (
                  <Input
                    id="add-date"
                    placeholder="e.g. March 2025 or Last summer"
                    {...form.register("approximate_date_text")}
                  />
                ) : (
                  <Input id="add-date" type="date" {...form.register("service_date")} />
                )}
                {form.formState.errors.service_date && (
                  <p className="text-xs text-red-600">{form.formState.errors.service_date.message}</p>
                )}
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="add-title">Work completed (summary)</Label>
              <Input id="add-title" placeholder="e.g. Split AC jet wash & filter clean" {...form.register("title")} />
              {form.formState.errors.title && (
                <p className="text-xs text-red-600">{form.formState.errors.title.message}</p>
              )}
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label>Provider type</Label>
                <Select
                  value={form.watch("provider_type")}
                  onValueChange={(v) => form.setValue("provider_type", v as ServiceFormValues["provider_type"])}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {Object.entries(meta?.provider_types ?? {}).map(([k, label]) => (
                      <SelectItem key={k} value={k}>
                        {label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="add-pname">Provider / technician name (optional)</Label>
                <Input id="add-pname" placeholder="e.g. Rajesh / Voltas Care" {...form.register("provider_name")} />
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <div className="space-y-1.5">
                <Label htmlFor="add-cost">Cost (INR, optional)</Label>
                <Input id="add-cost" type="number" min="0" step="1" placeholder="599" {...form.register("cost")} />
              </div>
              <div className="space-y-1.5">
                <Label>Rating (optional)</Label>
                <Select
                  value={form.watch("rating") ? String(form.watch("rating")) : "none"}
                  onValueChange={(v) => form.setValue("rating", v === "none" ? "" : Number(v))}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Optional" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">No rating</SelectItem>
                    {[5, 4, 3, 2, 1].map((n) => (
                      <SelectItem key={n} value={String(n)}>
                        {n} / 5
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="add-war">Warranty valid until (optional)</Label>
                <Input id="add-war" type="date" {...form.register("warranty_until")} />
              </div>
            </div>

            {homes.length > 0 && (
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label>Home (optional)</Label>
                  <Select
                    value={form.watch("home_id") ?? "none"}
                    onValueChange={(v) => {
                      form.setValue("home_id", v === "none" ? null : v);
                      form.setValue("asset_id", null);
                    }}
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="none">Unassigned</SelectItem>
                      {homes.map((h) => (
                        <SelectItem key={h.id} value={h.id}>
                          {h.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                {filteredAssets.length > 0 && (
                  <div className="space-y-1.5">
                    <Label>Appliance (optional)</Label>
                    <Select
                      value={form.watch("asset_id") ?? "none"}
                      onValueChange={(v) => form.setValue("asset_id", v === "none" ? null : v)}
                    >
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="none">None</SelectItem>
                        {filteredAssets.map((a) => (
                          <SelectItem key={a.id} value={a.id}>
                            {a.name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                )}
              </div>
            )}

            <div className="space-y-1.5">
              <Label htmlFor="add-notes">Provider &amp; service notes (optional)</Label>
              <Textarea
                id="add-notes"
                rows={3}
                placeholder="Parts replaced, technician recommendations, or warranty terms…"
                {...form.register("notes")}
              />
            </div>

            <div className="flex items-start gap-2.5 rounded-xl border border-slate-200 bg-slate-50/70 p-3">
              <Checkbox
                id="add-create-rem"
                checked={Boolean(form.watch("create_reminder"))}
                onCheckedChange={(v) => form.setValue("create_reminder", Boolean(v))}
                className="mt-0.5"
              />
              <label htmlFor="add-create-rem" className="cursor-pointer text-sm text-slate-700">
                Create a follow-up maintenance reminder based on the typical interval for this category
              </label>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <Button type="button" variant="outline" onClick={() => navigate("/app/vault")}>
                Cancel
              </Button>
              <Button type="submit" disabled={saveMut.isPending}>
                {saveMut.isPending ? "Saving…" : "Save to Service Vault"}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
