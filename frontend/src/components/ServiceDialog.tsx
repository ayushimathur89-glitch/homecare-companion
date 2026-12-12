import { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Sparkles } from "lucide-react";
import { toast } from "sonner";
import { api } from "@/lib/api";
import { serviceFormSchema, type ServiceFormValues, type ServiceRecord } from "@/lib/schemas";
import { useMeta } from "@/hooks/useMeta";
import { Button } from "./ui/button";
import { Checkbox } from "./ui/checkbox";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "./ui/dialog";
import { Input, Label, Textarea } from "./ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "./ui/select";

interface Props {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  editing?: ServiceRecord | null;
}

const todayIso = () => new Date().toISOString().slice(0, 10);

export function ServiceDialog({ open, onOpenChange, editing }: Props) {
  const qc = useQueryClient();
  const { data: meta } = useMeta();
  const { data: homes = [] } = useQuery({ queryKey: ["homes"], queryFn: api.listHomes, enabled: open });
  const { data: assets = [] } = useQuery({ queryKey: ["assets"], queryFn: () => api.listAssets(), enabled: open });

  const [quickText, setQuickText] = useState("");
  const [parsing, setParsing] = useState(false);

  const form = useForm<ServiceFormValues>({
    resolver: zodResolver(serviceFormSchema),
    defaultValues: {
      home_id: null,
      asset_id: null,
      category: "ac_service",
      title: "",
      service_date: todayIso(),
      provider_type: "urban_company",
      provider_name: "",
      cost: "",
      currency: "INR",
      rating: "",
      warranty_until: "",
      notes: "",
      create_reminder: true,
      reminder_due_date: "",
    },
  });

  useEffect(() => {
    if (!open) return;
    if (editing) {
      form.reset({
        home_id: editing.home_id,
        asset_id: editing.asset_id,
        category: editing.category,
        title: editing.title,
        service_date: editing.service_date ?? "",
        approximate_date_text: editing.approximate_date_text ?? "",
        provider_type: editing.provider_type as ServiceFormValues["provider_type"],
        provider_name: editing.provider_name ?? "",
        cost: editing.cost === null ? "" : Number(editing.cost),
        currency: editing.currency || "INR",
        rating: editing.rating ?? "",
        warranty_until: editing.warranty_until ?? "",
        notes: editing.notes ?? "",
        create_reminder: false,
        reminder_due_date: "",
      });
    } else {
      form.reset({
        home_id: homes.length === 1 ? homes[0].id : null,
        asset_id: null,
        category: "ac_service",
        title: "",
        service_date: todayIso(),
        provider_type: "urban_company",
        provider_name: "",
        cost: "",
        currency: "INR",
        rating: "",
        warranty_until: "",
        notes: "",
        create_reminder: true,
        reminder_due_date: "",
      });
      setQuickText("");
    }
  }, [open, editing, homes.length]);

  const saveMut = useMutation({
    mutationFn: async (values: ServiceFormValues) => {
      const payload = {
        ...values,
        home_id: values.home_id || null,
        asset_id: values.asset_id || null,
        service_date: values.service_date || null,
        approximate_date_text: values.approximate_date_text || null,
        provider_name: values.provider_name || null,
        cost: values.cost === "" || values.cost === undefined ? null : Number(values.cost),
        rating: values.rating === "" || values.rating === undefined ? null : Number(values.rating),
        warranty_until: values.warranty_until || null,
        notes: values.notes || null,
        reminder_due_date: values.reminder_due_date || null,
      };
      if (editing) {
        await api.updateService(editing.id, payload);
        return { reminderCreated: false };
      }
      const res = await api.createService(payload);
      return { reminderCreated: Boolean(res.reminder) };
    },
    onSuccess: ({ reminderCreated }) => {
      qc.invalidateQueries({ queryKey: ["services"] });
      qc.invalidateQueries({ queryKey: ["reminders"] });
      qc.invalidateQueries({ queryKey: ["dashboard"] });
      toast.success(
        editing
          ? "Service updated."
          : reminderCreated
          ? "Service logged and follow-up reminder created."
          : "Service logged."
      );
      onOpenChange(false);
    },
    onError: (e: Error) => toast.error(e.message),
  });

  async function handleQuickFill() {
    if (!quickText.trim()) return;
    setParsing(true);
    try {
      const draft = await api.parseServiceText(quickText.trim());
      form.setValue("category", draft.category);
      form.setValue("title", draft.title);
      if (draft.service_date) form.setValue("service_date", draft.service_date);
      form.setValue("provider_type", draft.provider_type as ServiceFormValues["provider_type"]);
      if (draft.provider_name) form.setValue("provider_name", draft.provider_name);
      if (draft.cost !== null) form.setValue("cost", Number(draft.cost));
      if (draft.notes) form.setValue("notes", draft.notes);
      toast.success("Draft filled — review and save when ready.");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Could not parse note");
    } finally {
      setParsing(false);
    }
  }

  const selectedHome = form.watch("home_id");
  const filteredAssets = selectedHome ? assets.filter((a) => a.home_id === selectedHome) : assets;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-xl">
        <DialogHeader>
          <DialogTitle>{editing ? "Edit service record" : "Log a completed service"}</DialogTitle>
          <DialogDescription>
            Keep a clear record of what was done, who did it, and what it cost.
          </DialogDescription>
        </DialogHeader>

        {!editing && meta?.ai_enabled && (
          <div className="mb-5 rounded-xl border border-[#cfe2f7] bg-[#f4f8fd] p-3.5">
            <Label className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-[#1d4478]">
              <Sparkles className="h-3.5 w-3.5" /> Quick fill from a note (AI draft)
            </Label>
            <div className="mt-2 flex gap-2">
              <Input
                value={quickText}
                onChange={(e) => setQuickText(e.target.value)}
                placeholder="e.g. AC jet service by Urban Company last Sunday for 599"
                className="bg-white"
              />
              <Button type="button" variant="secondary" onClick={handleQuickFill} disabled={parsing || !quickText.trim()}>
                {parsing ? "Filling…" : "Fill"}
              </Button>
            </div>
          </div>
        )}

        <form onSubmit={form.handleSubmit((v) => saveMut.mutate(v))} className="space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label>Category</Label>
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
              <Label htmlFor="svc-date">Service date</Label>
              <Input id="svc-date" type="date" {...form.register("service_date")} />
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="svc-title">What was done?</Label>
            <Input id="svc-title" placeholder="e.g. Split AC jet wash & filter clean" {...form.register("title")} />
            {form.formState.errors.title && (
              <p className="text-xs text-red-600">{form.formState.errors.title.message}</p>
            )}
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label>Who did it?</Label>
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
              <Label htmlFor="svc-pname">Provider / technician name (optional)</Label>
              <Input id="svc-pname" placeholder="e.g. Rajesh / Voltas Care" {...form.register("provider_name")} />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div className="space-y-1.5">
              <Label htmlFor="svc-cost">Cost (INR)</Label>
              <Input id="svc-cost" type="number" min="0" step="1" placeholder="599" {...form.register("cost")} />
            </div>
            <div className="space-y-1.5">
              <Label>Rating (1–5)</Label>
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
              <Label htmlFor="svc-war">Service warranty until</Label>
              <Input id="svc-war" type="date" {...form.register("warranty_until")} />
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
                    <SelectValue placeholder="Select home" />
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
                  <Label>Appliance / fixture (optional)</Label>
                  <Select
                    value={form.watch("asset_id") ?? "none"}
                    onValueChange={(v) => form.setValue("asset_id", v === "none" ? null : v)}
                  >
                    <SelectTrigger>
                      <SelectValue placeholder="Select appliance" />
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
            <Label htmlFor="svc-notes">Notes (parts replaced, technician advice, etc.)</Label>
            <Textarea id="svc-notes" rows={2} placeholder="Anything worth remembering next time…" {...form.register("notes")} />
          </div>

          {!editing && (
            <div className="flex items-start gap-2.5 rounded-xl border border-slate-200 bg-slate-50/70 p-3">
              <Checkbox
                id="create-rem"
                checked={Boolean(form.watch("create_reminder"))}
                onCheckedChange={(v) => form.setValue("create_reminder", Boolean(v))}
                className="mt-0.5"
              />
              <label htmlFor="create-rem" className="cursor-pointer text-sm text-slate-700">
                Create a follow-up maintenance reminder based on the typical interval for this category
              </label>
            </div>
          )}

          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={saveMut.isPending}>
              {saveMut.isPending ? "Saving…" : editing ? "Save changes" : "Save service"}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
