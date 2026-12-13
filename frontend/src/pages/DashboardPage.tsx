import { useEffect } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  AlertTriangle,
  ArrowRight,
  BarChart3,
  Bell,
  Check,
  ClipboardCheck,
  Clock,
  Cpu,
  FlaskConical,
  History,
  LayoutDashboard,
  Plus,
  Sparkles,
} from "lucide-react";
import { toast } from "sonner";
import { CategoryIcon } from "@/components/CategoryIcon";
import { DemoBanner } from "@/components/DemoBanner";
import { NudgeBanner } from "@/components/NudgeBanner";
import { PageHero } from "@/components/PageHero";
import { UrbanCompanyButton } from "@/components/UrbanCompanyButton";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { useCategoryLabel, useMeta } from "@/hooks/useMeta";
import { api } from "@/lib/api";
import { maybeNotifyDueReminders } from "@/lib/notifications";
import { formatCurrency, formatDate, relativeDueLabel } from "@/lib/utils";

export function DashboardPage() {
  const navigate = useNavigate();
  const qc = useQueryClient();
  const labelFor = useCategoryLabel();
  const { data: meta } = useMeta();
  const { data, isLoading } = useQuery({ queryKey: ["dashboard"], queryFn: api.dashboard });

  useEffect(() => {
    if (!data) return;
    // Automatically guide brand-new users through the welcome & setup flow once.
    if (
      !data.profile.onboarded &&
      data.counts.homes === 0 &&
      data.counts.services === 0 &&
      data.counts.pending_reminders === 0
    ) {
      navigate("/app/onboarding", { replace: true });
      return;
    }
    const today = new Date().toISOString().slice(0, 10);
    const dueToday = data.upcoming.filter((r) => r.due_date === today);
    const first = data.overdue[0] ?? dueToday[0];
    maybeNotifyDueReminders(data.overdue.length, dueToday.length, first?.title);
  }, [data, navigate]);

  const loadDemoMut = useMutation({
    mutationFn: api.loadDemo,
    onSuccess: () => {
      qc.invalidateQueries();
      toast.success("Sample demo data loaded.");
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const completeMut = useMutation({
    mutationFn: api.completeReminder,
    onSuccess: (res) => {
      qc.invalidateQueries({ queryKey: ["dashboard"] });
      qc.invalidateQueries({ queryKey: ["reminders"] });
      toast.success(
        res.next ? `Done! Next reminder scheduled for ${formatDate(res.next.due_date)}.` : "Reminder marked done."
      );
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const snoozeMut = useMutation({
    mutationFn: ({ id, days }: { id: string; days: number }) => api.snoozeReminder(id, days),
    onSuccess: (r) => {
      qc.invalidateQueries({ queryKey: ["dashboard"] });
      qc.invalidateQueries({ queryKey: ["reminders"] });
      toast.success(`Snoozed until ${formatDate(r.due_date)}.`);
    },
    onError: (e: Error) => toast.error(e.message),
  });

  if (isLoading || !data) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-28 w-full rounded-3xl" />
        <div className="grid gap-4 sm:grid-cols-3">
          {[1, 2, 3].map((i) => (
            <Skeleton key={i} className="h-28 rounded-2xl" />
          ))}
        </div>
        <Skeleton className="h-64 rounded-2xl" />
      </div>
    );
  }

  const isBrandNew = data.counts.services === 0 && data.counts.homes === 0 && data.counts.pending_reminders === 0;
  const greeting = data.profile.display_name ? `Welcome back, ${data.profile.display_name}` : "Welcome to your home";

  const soonDate = (() => {
    const d = new Date();
    d.setDate(d.getDate() + 14);
    return d.toISOString().slice(0, 10);
  })();
  const dueSoonCount = data.upcoming.filter((r) => r.due_date <= soonDate).length;
  const maxCatCount = Math.max(1, ...data.category_breakdown.map((b) => b.count));

  return (
    <div className="space-y-6">
      {data.has_demo_data && <DemoBanner />}
      <NudgeBanner overdueCount={data.overdue.length} dueSoonCount={dueSoonCount} />

      <PageHero
        eyebrow="Home Overview"
        title={greeting}
        description="Track completed visits, stay ahead of upkeep, and prepare for your next household service."
        icon={<LayoutDashboard className="h-6 w-6" />}
        image="/images/hero-home.jpg"
        actions={
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" className="bg-white" asChild>
              <Link to="/app/planner">
                <Sparkles className="h-4 w-4 text-[#1d4478]" /> AI maintenance plan
              </Link>
            </Button>
            <Button asChild>
              <Link to="/app/services/new">
                <Plus className="h-4 w-4" /> Add service
              </Link>
            </Button>
          </div>
        }
      />

      {/* Prominent Prepare my next service CTA */}
      <Card className="overflow-hidden border-0 bg-gradient-to-r from-[#0b1f3a] via-[#133159] to-[#1d4478] text-white shadow-lg">
        <CardContent className="flex flex-col gap-4 pt-6 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-4">
            <div className="hidden h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-white/10 text-[#9cc3ff] sm:flex">
              <ClipboardCheck className="h-6 w-6" />
            </div>
            <div className="space-y-1">
              <div className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-[#9cc3ff]">
                Next-visit readiness
              </div>
              <h2 className="font-display text-xl font-bold text-white">Need a household service soon?</h2>
              <p className="max-w-xl text-sm text-slate-200">
                Generate a personalised service brief with questions to ask, details to confirm, and relevant history
                before you contact any provider.
              </p>
            </div>
          </div>
          <Button size="lg" className="shrink-0 bg-[#9cc3ff] text-[#061326] hover:bg-[#cfe2f7] font-semibold" asChild>
            <Link to="/app/brief">
              Prepare my next service <ArrowRight className="h-4 w-4" />
            </Link>
          </Button>
        </CardContent>
      </Card>

      {/* Onboarding prompt for brand new accounts */}
      {isBrandNew && (
        <Card className="border-[#cfe2f7] bg-gradient-to-br from-[#f4f8fd] to-white">
          <CardHeader>
            <CardTitle>Set up your household in 2 minutes</CardTitle>
            <CardDescription>
              Tell us your home type and appliances, or load clearly labelled demo data to explore the interface first.
            </CardDescription>
          </CardHeader>
          <CardContent className="flex flex-wrap gap-3">
            {!data.profile.onboarded && (
              <Button asChild>
                <Link to="/app/onboarding">
                  Start guided setup <ArrowRight className="h-4 w-4" />
                </Link>
              </Button>
            )}
            <Button variant="secondary" asChild>
              <Link to="/app/services/new">
                <Plus className="h-4 w-4" /> Log your first service
              </Link>
            </Button>
            <Button variant="outline" onClick={() => loadDemoMut.mutate()} disabled={loadDemoMut.isPending}>
              <FlaskConical className="h-4 w-4" />
              {loadDemoMut.isPending ? "Loading demo…" : "Load sample demo data"}
            </Button>
          </CardContent>
        </Card>
      )}

      {/* Stat cards */}
      <div className="grid gap-4 sm:grid-cols-3">
        <Card className="card-shadow-hover border-t-4 border-t-[#1d4478]">
          <CardContent className="flex items-start justify-between pt-5">
            <div>
              <div className="text-xs font-medium uppercase tracking-wider text-slate-500">Total service records</div>
              <div className="mt-2 font-display text-3xl font-bold text-[#0b1f3a]">{data.counts.services}</div>
              <Link
                to="/app/vault"
                className="mt-2 inline-flex items-center gap-1 text-xs font-medium text-[#1d4478] hover:underline"
              >
                Open Service Vault <ArrowRight className="h-3 w-3" />
              </Link>
            </div>
            <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[#e7f0fb] text-[#1d4478]">
              <History className="h-5 w-5" />
            </div>
          </CardContent>
        </Card>

        <Card className="card-shadow-hover border-t-4 border-t-amber-500">
          <CardContent className="flex items-start justify-between pt-5">
            <div>
              <div className="text-xs font-medium uppercase tracking-wider text-slate-500">Upcoming reminders</div>
              <div className="mt-2 flex items-baseline gap-2">
                <span className="font-display text-3xl font-bold text-[#0b1f3a]">{data.counts.pending_reminders}</span>
                {data.overdue.length > 0 && <Badge variant="amber">{data.overdue.length} overdue</Badge>}
              </div>
              <Link
                to="/app/reminders"
                className="mt-2 inline-flex items-center gap-1 text-xs font-medium text-[#1d4478] hover:underline"
              >
                View reminders &amp; calendar <ArrowRight className="h-3 w-3" />
              </Link>
            </div>
            <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-amber-50 text-amber-700">
              <Bell className="h-5 w-5" />
            </div>
          </CardContent>
        </Card>

        <Card className="card-shadow-hover border-t-4 border-t-emerald-600">
          <CardContent className="flex items-start justify-between pt-5">
            <div>
              <div className="text-xs font-medium uppercase tracking-wider text-slate-500">Home items tracked</div>
              <div className="mt-2 font-display text-3xl font-bold text-[#0b1f3a]">{data.counts.assets}</div>
              <Link
                to="/app/home"
                className="mt-2 inline-flex items-center gap-1 text-xs font-medium text-[#1d4478] hover:underline"
              >
                Manage Home Profile <ArrowRight className="h-3 w-3" />
              </Link>
            </div>
            <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-700">
              <Cpu className="h-5 w-5" />
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Main grid */}
      <div className="grid gap-6 lg:grid-cols-12">
        {/* Upcoming maintenance tasks */}
        <Card className="lg:col-span-7">
          <CardHeader className="flex flex-row items-center justify-between">
            <div>
              <CardTitle className="flex items-center gap-2">
                <Bell className="h-4 w-4 text-[#1d4478]" /> Upcoming maintenance tasks
              </CardTitle>
              <CardDescription>Overdue and scheduled reminders</CardDescription>
            </div>
            <Button variant="ghost" size="sm" asChild>
              <Link to="/app/reminders">All reminders</Link>
            </Button>
          </CardHeader>
          <CardContent>
            {data.overdue.length === 0 && data.upcoming.length === 0 ? (
              <p className="py-6 text-center text-sm text-slate-500">
                No pending reminders yet.{" "}
                <Link to="/app/planner" className="font-medium text-[#1d4478] hover:underline">
                  Generate an AI maintenance plan
                </Link>
              </p>
            ) : (
              <div className="divide-y divide-slate-100">
                {[...data.overdue, ...data.upcoming].slice(0, 6).map((r) => {
                  const isOverdue = data.overdue.some((o) => o.id === r.id);
                  const rel = relativeDueLabel(r.due_date);
                  return (
                    <div key={r.id} className="flex flex-col gap-2 py-3 sm:flex-row sm:items-center sm:justify-between">
                      <div className="flex items-start gap-3">
                        <CategoryIcon category={r.category} size="sm" />
                        <div>
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-medium text-slate-900">{r.title}</span>
                            {r.is_demo && <Badge variant="demo">Demo</Badge>}
                            {isOverdue ? (
                              <Badge variant="amber">
                                <AlertTriangle className="h-3 w-3" /> {rel.text}
                              </Badge>
                            ) : (
                              <Badge variant={rel.tone === "blue" ? "blue" : "neutral"}>{rel.text}</Badge>
                            )}
                          </div>
                          <div className="mt-0.5 text-xs text-slate-500">
                            {labelFor(r.category)} · Due {formatDate(r.due_date)}
                          </div>
                        </div>
                      </div>
                      <div className="flex flex-wrap items-center gap-1.5">
                        <UrbanCompanyButton label="Explore on Urban Company" />
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => snoozeMut.mutate({ id: r.id, days: 7 })}
                          disabled={snoozeMut.isPending}
                        >
                          <Clock className="h-3.5 w-3.5" /> +7d
                        </Button>
                        <Button
                          size="sm"
                          variant="success"
                          onClick={() => completeMut.mutate(r.id)}
                          disabled={completeMut.isPending}
                        >
                          <Check className="h-3.5 w-3.5" /> Done
                        </Button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </CardContent>
        </Card>

        {/* Visual Category & Spend Breakdown + Suggestions */}
        <div className="space-y-6 lg:col-span-5">
          {data.category_breakdown.length > 0 && (
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-base">
                  <BarChart3 className="h-4 w-4 text-[#1d4478]" /> Last 12 months activity
                </CardTitle>
                <CardDescription>
                  Total recorded spend: <strong className="text-[#0b1f3a]">{formatCurrency(data.spend_last_12_months)}</strong>
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-3">
                {data.category_breakdown.slice(0, 4).map((b) => (
                  <div key={b.category} className="space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-medium text-slate-700">{b.label}</span>
                      <span className="text-slate-500">
                        {b.count} visit{b.count > 1 ? "s" : ""} · {formatCurrency(b.spend)}
                      </span>
                    </div>
                    <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100">
                      <div
                        className="h-full rounded-full bg-gradient-to-r from-[#0b1f3a] to-[#1d4478]"
                        style={{ width: `${Math.round((b.count / maxCatCount) * 100)}%` }}
                      />
                    </div>
                  </div>
                ))}
              </CardContent>
            </Card>
          )}

          <Card>
            <CardHeader className="flex flex-row items-center justify-between">
              <div>
                <CardTitle className="flex items-center gap-2 text-base">
                  <Sparkles className="h-4 w-4 text-[#1d4478]" /> Maintenance Planner
                </CardTitle>
                <CardDescription>Personalised suggestions</CardDescription>
              </div>
              <Button variant="ghost" size="sm" asChild>
                <Link to="/app/planner">Open</Link>
              </Button>
            </CardHeader>
            <CardContent>
              {data.suggestions.length === 0 ? (
                <div className="py-4 text-center">
                  <p className="text-sm text-slate-500">No active suggestions right now.</p>
                  <Button size="sm" variant="secondary" className="mt-3" asChild>
                    <Link to="/app/planner">Generate maintenance plan</Link>
                  </Button>
                </div>
              ) : (
                <div className="space-y-3">
                  {data.suggestions.map((s) => (
                    <div key={s.id} className="rounded-xl border border-[#cfe2f7]/80 bg-[#f4f8fd] p-3.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-sm font-semibold text-[#0b1f3a]">{s.title}</span>
                        <Badge variant={s.source === "ai" ? "blue" : "neutral"}>
                          {s.source === "ai" ? "AI" : "Rules"}
                        </Badge>
                      </div>
                      <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-slate-600">{s.rationale}</p>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      </div>

      {/* Recently completed services */}
      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <div>
            <CardTitle className="flex items-center gap-2">
              <History className="h-4 w-4 text-[#1d4478]" /> Recently completed services
            </CardTitle>
            <CardDescription>Your latest recorded visits</CardDescription>
          </div>
          <Button variant="ghost" size="sm" asChild>
            <Link to="/app/vault">Open Vault</Link>
          </Button>
        </CardHeader>
        <CardContent>
          {data.recent_services.length === 0 ? (
            <p className="py-6 text-center text-sm text-slate-500">No services logged yet.</p>
          ) : (
            <div className="divide-y divide-slate-100">
              {data.recent_services.map((s) => (
                <div key={s.id} className="flex flex-col gap-1 py-3 sm:flex-row sm:items-center sm:justify-between">
                  <div className="flex items-start gap-3">
                    <CategoryIcon category={s.category} size="sm" />
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-medium text-slate-900">{s.title}</span>
                        {s.is_demo && <Badge variant="demo">Demo</Badge>}
                      </div>
                      <div className="text-xs text-slate-500">
                        {labelFor(s.category)} · {meta?.provider_types[s.provider_type] ?? s.provider_type}
                        {s.provider_name ? ` (${s.provider_name})` : ""}
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-4 text-sm">
                    <span className="font-medium text-[#0b1f3a]">{formatCurrency(s.cost, s.currency)}</span>
                    <span className="text-xs text-slate-500">{formatDate(s.service_date)}</span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
