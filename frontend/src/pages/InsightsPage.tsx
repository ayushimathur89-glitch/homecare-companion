import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { BellPlus, Info, Pencil, RefreshCw, Sparkles, X } from "lucide-react";
import { toast } from "sonner";
import { CategoryIcon } from "@/components/CategoryIcon";
import { EmptyState } from "@/components/EmptyState";
import { PageHero } from "@/components/PageHero";
import { UrbanCompanyButton } from "@/components/UrbanCompanyButton";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input, Label, Textarea } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { useCategoryLabel, useMeta } from "@/hooks/useMeta";
import { api } from "@/lib/api";
import { PRIORITY_META, RECURRENCE_LABELS } from "@/lib/constants";
import type { Suggestion } from "@/lib/schemas";
import { formatDate } from "@/lib/utils";

const BASIS_META: Record<string, { label: string; variant: "green" | "neutral" | "amber" }> = {
  user_records: { label: "Based on customer records", variant: "green" },
  general_guidance: { label: "General maintenance guidance", variant: "neutral" },
  requires_confirmation: { label: "Requires customer confirmation", variant: "amber" },
};

export function InsightsPage() {
  const qc = useQueryClient();
  const labelFor = useCategoryLabel();
  const { data: meta } = useMeta();
  const [notice, setNotice] = useState<string | null>(null);
  const [converting, setConverting] = useState<Suggestion | null>(null);
  const [remTitle, setRemTitle] = useState("");
  const [remDesc, setRemDesc] = useState("");
  const [dueDate, setDueDate] = useState("");
  const [recurrence, setRecurrence] = useState("half_yearly");

  const { data: suggestions = [], isLoading } = useQuery({
    queryKey: ["suggestions"],
    queryFn: () => api.listSuggestions("new"),
  });

  const generateMut = useMutation({
    mutationFn: api.generateSuggestions,
    onSuccess: (res) => {
      qc.setQueryData(["suggestions"], res.suggestions);
      setNotice(res.notice);
      toast.success(
        res.source === "ai"
          ? "AI maintenance plan updated."
          : "Rule-based maintenance plan updated."
      );
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const acceptMut = useMutation({
    mutationFn: ({
      id,
      title,
      description,
      due_date,
      rec,
    }: {
      id: string;
      title?: string;
      description?: string;
      due_date?: string;
      rec?: string;
    }) =>
      api.acceptSuggestion(id, {
        title: title || undefined,
        description: description !== undefined ? description : undefined,
        due_date: due_date || undefined,
        recurrence: rec || undefined,
      }),
    onSuccess: (rem) => {
      qc.invalidateQueries({ queryKey: ["suggestions"] });
      qc.invalidateQueries({ queryKey: ["reminders"] });
      qc.invalidateQueries({ queryKey: ["dashboard"] });
      setConverting(null);
      toast.success(`Reminder created for ${formatDate(rem.due_date)}.`);
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const dismissMut = useMutation({
    mutationFn: api.dismissSuggestion,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["suggestions"] });
      qc.invalidateQueries({ queryKey: ["dashboard"] });
      toast.success("Suggestion dismissed.");
    },
    onError: (e: Error) => toast.error(e.message),
  });

  function openConvertModal(s: Suggestion) {
    setConverting(s);
    setRemTitle(s.title);
    setRemDesc(s.rationale);
    setDueDate(s.suggested_date || new Date().toISOString().slice(0, 10));
    setRecurrence("half_yearly");
  }

  return (
    <div className="space-y-6">
      <PageHero
        eyebrow="AI Maintenance Planner"
        title="Smart Upkeep Suggestions"
        description="Personalised maintenance suggestions grounded in your records and seasonal guidance. Nothing is scheduled without your confirmation."
        icon={<Sparkles className="h-6 w-6" />}
        image="/images/feature-planner.jpg"
        actions={
          <Button onClick={() => generateMut.mutate()} disabled={generateMut.isPending}>
            <RefreshCw className={`h-4 w-4 ${generateMut.isPending ? "animate-spin" : ""}`} />
            {generateMut.isPending ? "Generating plan…" : "Generate maintenance plan"}
          </Button>
        }
      />

      {notice && (
        <div className="flex items-center gap-2 rounded-xl border border-sky-200 bg-[#e7f0fb] px-4 py-2.5 text-sm text-[#0b1f3a]">
          <Info className="h-4 w-4 shrink-0 text-[#1d4478]" />
          <span>{notice}</span>
        </div>
      )}

      {!meta?.ai_enabled && (
        <div className="flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-xs text-slate-600">
          <Info className="h-4 w-4 shrink-0 text-slate-400" />
          <span>
            Running in transparent <strong>rule-based mode</strong> (using standard maintenance intervals and your logged history).
          </span>
        </div>
      )}

      {isLoading ? (
        <div className="grid gap-4 md:grid-cols-2">
          {[1, 2, 3].map((i) => (
            <Skeleton key={i} className="h-44" />
          ))}
        </div>
      ) : suggestions.length === 0 ? (
        <EmptyState
          icon={<Sparkles className="h-6 w-6" />}
          title="No active suggestions"
          description="Click “Generate maintenance plan” to analyse your service vault, appliances, and seasonal needs."
          action={
            <Button onClick={() => generateMut.mutate()} disabled={generateMut.isPending}>
              <Sparkles className="h-4 w-4" /> Generate maintenance plan
            </Button>
          }
        />
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {suggestions.map((s) => {
            const p = PRIORITY_META[s.priority] ?? PRIORITY_META.medium;
            const basis = BASIS_META[s.evidence_basis || "general_guidance"] ?? BASIS_META.general_guidance;
            const borderAccent =
              s.priority === "high"
                ? "border-l-4 border-l-amber-500"
                : s.priority === "medium"
                ? "border-l-4 border-l-[#1d4478]"
                : "border-l-4 border-l-slate-300";
            return (
              <Card key={s.id} className={`card-shadow-hover flex flex-col justify-between ${borderAccent}`}>
                <CardContent className="space-y-3 pt-5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <Badge variant={p.tone}>{p.label}</Badge>
                      <Badge variant="blue">{labelFor(s.category)}</Badge>
                    </div>
                    <div className="flex flex-wrap items-center gap-1.5">
                      <Badge variant={basis.variant}>{basis.label}</Badge>
                      <Badge variant="neutral">{s.source === "ai" ? "AI" : "Rules"}</Badge>
                    </div>
                  </div>

                  <div className="flex items-start gap-3">
                    <CategoryIcon category={s.category} />
                    <div>
                      <h3 className="font-display text-base font-semibold text-[#0b1f3a]">{s.title}</h3>
                      <p className="mt-1 text-sm leading-relaxed text-slate-600">{s.rationale}</p>
                    </div>
                  </div>
                  {s.supporting_information && (
                    <div className="rounded-xl bg-slate-50 px-3 py-2 text-xs text-slate-600">
                      <span className="font-semibold text-slate-700">Supporting info: </span>
                      {s.supporting_information}
                    </div>
                  )}
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
                    <span>{s.suggested_timing || (s.suggested_date ? `Around ${formatDate(s.suggested_date)}` : "")}</span>
                    {s.confidence_label && <span className="capitalize">Confidence: {s.confidence_label}</span>}
                  </div>
                  {s.recommended_next_step && (
                    <div className="text-xs font-medium text-[#1d4478]">
                      Next step: {s.recommended_next_step}
                    </div>
                  )}

                  <div className="flex flex-wrap items-center gap-2 pt-2">
                    <Button size="sm" onClick={() => acceptMut.mutate({ id: s.id })} disabled={acceptMut.isPending}>
                      <BellPlus className="h-3.5 w-3.5" /> Accept as reminder
                    </Button>
                    <Button size="sm" variant="outline" onClick={() => openConvertModal(s)}>
                      <Pencil className="h-3.5 w-3.5" /> Edit &amp; convert
                    </Button>
                    <UrbanCompanyButton />
                    <Button size="sm" variant="ghost" onClick={() => dismissMut.mutate(s.id)} disabled={dismissMut.isPending}>
                      <X className="h-3.5 w-3.5" /> Dismiss
                    </Button>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      {/* Edit & Convert to Reminder dialog */}
      <Dialog open={Boolean(converting)} onOpenChange={(o) => !o && setConverting(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Convert suggestion to reminder</DialogTitle>
            <DialogDescription>Adjust the due date or repeat schedule before saving.</DialogDescription>
          </DialogHeader>
          {converting && (
            <div className="space-y-4">
              <div className="space-y-1.5">
                <Label htmlFor="conv-title">Reminder title</Label>
                <Input id="conv-title" value={remTitle} onChange={(e) => setRemTitle(e.target.value)} />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="conv-desc">Description</Label>
                <Textarea id="conv-desc" rows={3} value={remDesc} onChange={(e) => setRemDesc(e.target.value)} />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label htmlFor="conv-date">Due date</Label>
                  <Input id="conv-date" type="date" value={dueDate} onChange={(e) => setDueDate(e.target.value)} />
                </div>
                <div className="space-y-1.5">
                  <Label>Repeat</Label>
                  <Select value={recurrence} onValueChange={setRecurrence}>
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {Object.entries(RECURRENCE_LABELS).map(([k, l]) => (
                        <SelectItem key={k} value={k}>
                          {l}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <Button variant="outline" onClick={() => setConverting(null)}>
                  Cancel
                </Button>
                <Button
                  onClick={() =>
                    acceptMut.mutate({
                      id: converting.id,
                      title: remTitle,
                      description: remDesc,
                      due_date: dueDate,
                      rec: recurrence,
                    })
                  }
                  disabled={acceptMut.isPending}
                >
                  {acceptMut.isPending ? "Saving…" : "Save reminder"}
                </Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
