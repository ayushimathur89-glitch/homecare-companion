import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  AlertTriangle,
  BookmarkCheck,
  CheckCircle2,
  ClipboardCheck,
  Copy,
  ExternalLink,
  HelpCircle,
  History,
  Info,
  Pencil,
  ShieldAlert,
  Sparkles,
  Trash2,
} from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Input, Label, Textarea } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useCategoryLabel, useMeta } from "@/hooks/useMeta";
import { api } from "@/lib/api";
import { URBAN_COMPANY_PUBLIC_URL, URGENCY_META } from "@/lib/constants";
import { prepBriefFormSchema, type PrepBrief, type PrepBriefDraft, type PrepBriefFormValues } from "@/lib/schemas";
import { formatDate } from "@/lib/utils";

interface HistoryItem {
  date: string;
  title: string;
  provider: string;
  notes?: string | null;
}

export function PreparePage() {
  const qc = useQueryClient();
  const labelFor = useCategoryLabel();
  const { data: meta } = useMeta();
  const { data: homes = [] } = useQuery({ queryKey: ["homes"], queryFn: api.listHomes });
  const { data: assets = [] } = useQuery({ queryKey: ["assets"], queryFn: () => api.listAssets() });
  const { data: briefs = [] } = useQuery({ queryKey: ["prep-briefs"], queryFn: api.listPrepBriefs });

  const [draft, setDraft] = useState<PrepBriefDraft | null>(null);
  const [selected, setSelected] = useState<PrepBrief | null>(null);
  const [editingMode, setEditingMode] = useState(false);
  const [editTitle, setEditTitle] = useState("");
  const [editSummary, setEditSummary] = useState("");
  const [editQuestions, setEditQuestions] = useState("");
  const [editConfirm, setEditConfirm] = useState("");

  const form = useForm<PrepBriefFormValues>({
    resolver: zodResolver(prepBriefFormSchema),
    defaultValues: {
      problem_description: "",
      category: null,
      home_id: null,
      asset_id: null,
      include_history: true,
    },
  });

  const generateMut = useMutation({
    mutationFn: (v: PrepBriefFormValues) =>
      api.generatePrepBrief({
        problem_description: v.problem_description,
        category: v.category || null,
        home_id: v.home_id || null,
        asset_id: v.asset_id || null,
        include_history: v.include_history ?? true,
      }),
    onSuccess: (res) => {
      setDraft(res);
      setSelected(null);
      setEditingMode(false);
      toast.success("Service brief generated — review, edit, copy, or save to your account.");
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const saveDraftMut = useMutation({
    mutationFn: (d: PrepBriefDraft) => api.savePrepBrief(d),
    onSuccess: (saved) => {
      setDraft(null);
      setSelected(saved);
      setEditingMode(false);
      qc.invalidateQueries({ queryKey: ["prep-briefs"] });
      toast.success("Brief saved to your account.");
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const updateSavedMut = useMutation({
    mutationFn: ({ id, payload }: { id: string; payload: { title: string; summary: string; questions_to_ask: string[]; information_to_confirm: string[] } }) =>
      api.updatePrepBrief(id, payload),
    onSuccess: (updated) => {
      setSelected(updated);
      setEditingMode(false);
      qc.invalidateQueries({ queryKey: ["prep-briefs"] });
      toast.success("Saved brief updated.");
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const deleteMut = useMutation({
    mutationFn: api.deletePrepBrief,
    onSuccess: (_, id) => {
      if (selected?.id === id) setSelected(null);
      qc.invalidateQueries({ queryKey: ["prep-briefs"] });
      toast.success("Brief deleted.");
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const active = draft ?? selected ?? briefs[0] ?? null;
  const isUnsavedDraft = Boolean(draft);
  const questionsList =
    (active && "questions_to_ask" in active && active.questions_to_ask) ||
    (active?.content?.questions_to_ask as string[] | undefined) ||
    [];
  const confirmList =
    (active && "information_to_confirm" in active && active.information_to_confirm) ||
    (active?.content?.info_to_share as string[] | undefined) ||
    [];
  const previousServices = (active?.content?.history?.previous_services as HistoryItem[] | undefined) ?? [];

  function startEditing() {
    if (!active) return;
    setEditTitle(active.title);
    setEditSummary(active.summary);
    setEditQuestions(questionsList.join("\n"));
    setEditConfirm(confirmList.join("\n"));
    setEditingMode(true);
  }

  function applyEdits() {
    if (!active) return;
    const qs = editQuestions.split("\n").map((s) => s.trim()).filter(Boolean);
    const cs = editConfirm.split("\n").map((s) => s.trim()).filter(Boolean);
    if (isUnsavedDraft && draft) {
      setDraft({
        ...draft,
        title: editTitle.trim() || draft.title,
        summary: editSummary.trim() || draft.summary,
        questions_to_ask: qs,
        information_to_confirm: cs,
      });
      setEditingMode(false);
      toast.success("Draft updated.");
    } else if ("id" in active) {
      updateSavedMut.mutate({
        id: active.id,
        payload: {
          title: editTitle.trim() || active.title,
          summary: editSummary.trim() || active.summary,
          questions_to_ask: qs,
          information_to_confirm: cs,
        },
      });
    }
  }

  function copyShareSummary() {
    if (!active) return;
    const req = "requirement" in active ? active.requirement : active.problem_description;
    const text = [
      active.title,
      `Summary: ${active.summary}`,
      `Requirement: ${req}`,
      confirmList.length ? `\nInformation to confirm:\n${confirmList.map((i) => `• ${i}`).join("\n")}` : "",
      questionsList.length ? `\nQuestions to ask:\n${questionsList.map((q) => `• ${q}`).join("\n")}` : "",
    ]
      .filter(Boolean)
      .join("\n");
    navigator.clipboard.writeText(text);
    toast.success("Brief copied to clipboard.");
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold text-[#0b1f3a]">Service Brief Generator</h1>
        <p className="mt-1 text-sm text-slate-500">
          Describe a new household requirement to generate a provider-neutral brief. Edit, copy, or save it to your
          account. HomeCare Companion never books or messages providers automatically.
        </p>
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        <div className="space-y-6 lg:col-span-5">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Sparkles className="h-4 w-4 text-[#1d4478]" /> Describe your requirement
              </CardTitle>
              <CardDescription>Get a structured brief you can edit and share with any provider.</CardDescription>
            </CardHeader>
            <CardContent>
              <form onSubmit={form.handleSubmit((v) => generateMut.mutate(v))} className="space-y-4">
                <div className="space-y-1.5">
                  <Label htmlFor="prep-desc">What do you need help with?</Label>
                  <Textarea
                    id="prep-desc"
                    rows={3}
                    placeholder="e.g. Living room split AC isn't cooling well and drips a little water"
                    {...form.register("problem_description")}
                  />
                  {form.formState.errors.problem_description && (
                    <p className="text-xs text-red-600">{form.formState.errors.problem_description.message}</p>
                  )}
                </div>

                <div className="space-y-1.5">
                  <Label>Category (optional)</Label>
                  <Select
                    value={form.watch("category") ?? "auto"}
                    onValueChange={(v) => form.setValue("category", v === "auto" ? null : v)}
                  >
                    <SelectTrigger>
                      <SelectValue placeholder="Auto-detect" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="auto">Auto-detect from description</SelectItem>
                      {(meta?.categories ?? []).map((c) => (
                        <SelectItem key={c.key} value={c.key}>
                          {c.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                {homes.length > 0 && (
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <div className="space-y-1.5">
                      <Label>Home (optional)</Label>
                      <Select
                        value={form.watch("home_id") ?? "none"}
                        onValueChange={(v) => form.setValue("home_id", v === "none" ? null : v)}
                      >
                        <SelectTrigger>
                          <SelectValue placeholder="Any" />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="none">Any</SelectItem>
                          {homes.map((h) => (
                            <SelectItem key={h.id} value={h.id}>
                              {h.name}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>

                    {assets.length > 0 && (
                      <div className="space-y-1.5">
                        <Label>Appliance (optional)</Label>
                        <Select
                          value={form.watch("asset_id") ?? "none"}
                          onValueChange={(v) => form.setValue("asset_id", v === "none" ? null : v)}
                        >
                          <SelectTrigger>
                            <SelectValue placeholder="None" />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="none">None</SelectItem>
                            {assets.map((a) => (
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

                <div className="flex items-start gap-2.5 rounded-xl border border-slate-200 bg-slate-50/70 p-3">
                  <Checkbox
                    id="brief-optin-history"
                    checked={Boolean(form.watch("include_history"))}
                    onCheckedChange={(v) => form.setValue("include_history", Boolean(v))}
                    className="mt-0.5"
                  />
                  <label htmlFor="brief-optin-history" className="cursor-pointer text-xs leading-relaxed text-slate-700">
                    Include relevant previous service history from my vault to personalise this brief
                  </label>
                </div>

                <Button type="submit" className="w-full" disabled={generateMut.isPending}>
                  <ClipboardCheck className="h-4 w-4" />
                  {generateMut.isPending ? "Generating brief…" : "Generate service brief"}
                </Button>
              </form>
            </CardContent>
          </Card>

          {briefs.length > 0 && (
            <Card>
              <CardHeader>
                <CardTitle className="text-base">Saved briefs</CardTitle>
              </CardHeader>
              <CardContent className="space-y-2">
                {briefs.map((b) => (
                  <div
                    key={b.id}
                    className={`flex items-center justify-between gap-2 rounded-xl border p-3 transition-colors cursor-pointer ${
                      !isUnsavedDraft && active && "id" in active && active.id === b.id
                        ? "border-[#1d4478] bg-[#f4f8fd]"
                        : "border-slate-100 hover:bg-slate-50"
                    }`}
                    onClick={() => {
                      setDraft(null);
                      setSelected(b);
                      setEditingMode(false);
                    }}
                  >
                    <div className="min-w-0">
                      <div className="truncate text-sm font-medium text-[#0b1f3a]">{b.title}</div>
                      <div className="text-xs text-slate-500">
                        {labelFor(b.category)} · {formatDate(b.created_at)}
                      </div>
                    </div>
                    <Button
                      size="icon"
                      variant="ghost"
                      aria-label="Delete brief"
                      onClick={(e) => {
                        e.stopPropagation();
                        deleteMut.mutate(b.id);
                      }}
                    >
                      <Trash2 className="h-4 w-4 text-slate-400 hover:text-red-600" />
                    </Button>
                  </div>
                ))}
              </CardContent>
            </Card>
          )}
        </div>

        {/* Active brief */}
        <div className="lg:col-span-7">
          {draft?.notice && (
            <div className="mb-4 flex items-center gap-2 rounded-xl border border-sky-200 bg-[#e7f0fb] px-4 py-2.5 text-sm text-[#0b1f3a]">
              <Info className="h-4 w-4 shrink-0 text-[#1d4478]" />
              <span>{draft.notice}</span>
            </div>
          )}

          {!active ? (
            <Card className="flex h-full min-h-[320px] items-center justify-center p-8 text-center">
              <div>
                <ClipboardCheck className="mx-auto h-10 w-10 text-[#9cc3ff]" />
                <h3 className="mt-3 font-display text-lg font-semibold text-[#0b1f3a]">
                  Your service brief will appear here
                </h3>
                <p className="mt-1 max-w-sm text-sm text-slate-500">
                  Generate a requirement summary, relevant past work, questions to ask, and details to confirm.
                </p>
              </div>
            </Card>
          ) : (
            <Card>
              <CardHeader className="border-b border-slate-100">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge variant="blue">{labelFor(active.category)}</Badge>
                    <Badge variant={(URGENCY_META[active.urgency]?.tone as "neutral" | "amber" | "red") ?? "neutral"}>
                      {URGENCY_META[active.urgency]?.label ?? active.urgency}
                    </Badge>
                    <Badge variant="neutral">{active.source === "ai" ? "AI" : "Rule-based"}</Badge>
                    {isUnsavedDraft && <Badge variant="amber">Unsaved draft</Badge>}
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5">
                    {!editingMode && (
                      <Button size="sm" variant="outline" onClick={startEditing}>
                        <Pencil className="h-3.5 w-3.5" /> Edit
                      </Button>
                    )}
                    <Button size="sm" variant="outline" onClick={copyShareSummary}>
                      <Copy className="h-3.5 w-3.5" /> Copy
                    </Button>
                    {isUnsavedDraft && draft && (
                      <Button size="sm" onClick={() => saveDraftMut.mutate(draft)} disabled={saveDraftMut.isPending}>
                        <BookmarkCheck className="h-3.5 w-3.5" />
                        {saveDraftMut.isPending ? "Saving…" : "Save to account"}
                      </Button>
                    )}
                  </div>
                </div>
                {!editingMode && (
                  <>
                    <CardTitle className="mt-2">{active.title}</CardTitle>
                    <CardDescription>{active.summary}</CardDescription>
                  </>
                )}
              </CardHeader>

              <CardContent className="space-y-6 pt-6">
                {editingMode ? (
                  <div className="space-y-4">
                    <div className="space-y-1.5">
                      <Label htmlFor="edit-brief-title">Brief title</Label>
                      <Input id="edit-brief-title" value={editTitle} onChange={(e) => setEditTitle(e.target.value)} />
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor="edit-brief-summary">Summary</Label>
                      <Textarea id="edit-brief-summary" rows={3} value={editSummary} onChange={(e) => setEditSummary(e.target.value)} />
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor="edit-brief-q">Questions to ask (one per line)</Label>
                      <Textarea id="edit-brief-q" rows={4} value={editQuestions} onChange={(e) => setEditQuestions(e.target.value)} />
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor="edit-brief-c">Information to confirm (one per line)</Label>
                      <Textarea id="edit-brief-c" rows={4} value={editConfirm} onChange={(e) => setEditConfirm(e.target.value)} />
                    </div>
                    <div className="flex justify-end gap-2">
                      <Button variant="outline" onClick={() => setEditingMode(false)}>
                        Cancel
                      </Button>
                      <Button onClick={applyEdits} disabled={updateSavedMut.isPending}>
                        {updateSavedMut.isPending ? "Saving…" : "Apply edits"}
                      </Button>
                    </div>
                  </div>
                ) : (
                  <>
                    {Array.isArray(active.content?.safety_notes) && active.content.safety_notes.length > 0 && (
                      <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800">
                        <div className="flex items-center gap-2 font-semibold">
                          <ShieldAlert className="h-4 w-4" /> Safety first
                        </div>
                        <ul className="mt-1.5 list-disc space-y-1 pl-5 text-xs leading-relaxed">
                          {(active.content.safety_notes as string[]).map((n, i) => (
                            <li key={i}>{n}</li>
                          ))}
                        </ul>
                      </div>
                    )}

                    {previousServices.length > 0 && (
                      <div>
                        <h4 className="flex items-center gap-2 font-display text-sm font-semibold text-[#0b1f3a]">
                          <History className="h-4 w-4 text-[#1d4478]" /> Previous work completed
                        </h4>
                        <div className="mt-2 space-y-2">
                          {previousServices.map((p, idx) => (
                            <div key={idx} className="rounded-xl border border-slate-100 bg-slate-50/70 p-3 text-xs text-slate-700">
                              <div className="font-semibold text-[#0b1f3a]">
                                {p.title} · {formatDate(p.date)} ({p.provider})
                              </div>
                              {p.notes && <p className="mt-1 text-slate-600">{p.notes}</p>}
                            </div>
                          ))}
                        </div>
                      </div>
                    )}

                    <BriefSection
                      icon={<HelpCircle className="h-4 w-4 text-[#1d4478]" />}
                      title="Questions to ask a service provider"
                      items={questionsList}
                    />

                    <BriefSection
                      icon={<Info className="h-4 w-4 text-[#1d4478]" />}
                      title="Information to confirm before proceeding"
                      items={confirmList}
                    />

                    <BriefSection
                      icon={<CheckCircle2 className="h-4 w-4 text-emerald-700" />}
                      title="Preparation checklist"
                      items={active.content?.checklist as string[] | undefined}
                    />

                    <BriefSection
                      icon={<Info className="h-4 w-4 text-slate-600" />}
                      title="Important considerations"
                      items={active.content?.important_considerations as string[] | undefined}
                    />

                    {Array.isArray(active.content?.diy_checks) && active.content.diy_checks.length > 0 && (
                      <BriefSection
                        icon={<AlertTriangle className="h-4 w-4 text-amber-600" />}
                        title="Safe quick checks"
                        items={active.content.diy_checks as string[]}
                      />
                    )}
                  </>
                )}

                <div className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-slate-50/70 p-4 sm:flex-row sm:items-center sm:justify-between">
                  <p className="text-xs text-slate-600">
                    Ready to arrange a visit? Use any provider you prefer — HomeCare Companion never books on your behalf.
                  </p>
                  <Button size="sm" variant="outline" asChild className="shrink-0 bg-white">
                    <a href={URBAN_COMPANY_PUBLIC_URL} target="_blank" rel="noopener noreferrer">
                      Open Urban Company <ExternalLink className="h-3.5 w-3.5" />
                    </a>
                  </Button>
                </div>
              </CardContent>
            </Card>
          )}
        </div>
      </div>
    </div>
  );
}

function BriefSection({ icon, title, items }: { icon: React.ReactNode; title: string; items?: string[] }) {
  if (!items || items.length === 0) return null;
  return (
    <div>
      <h4 className="flex items-center gap-2 font-display text-sm font-semibold text-[#0b1f3a]">
        {icon} {title}
      </h4>
      <ul className="mt-2 list-disc space-y-1.5 pl-6 text-sm text-slate-700">
        {items.map((item, idx) => (
          <li key={idx}>{item}</li>
        ))}
      </ul>
    </div>
  );
}
