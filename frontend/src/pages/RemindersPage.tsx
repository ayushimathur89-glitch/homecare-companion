import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  addMonths,
  eachDayOfInterval,
  endOfMonth,
  endOfWeek,
  format,
  isSameMonth,
  startOfMonth,
  startOfWeek,
  subMonths,
} from "date-fns";
import {
  Bell,
  CalendarDays,
  Check,
  ChevronLeft,
  ChevronRight,
  Clock,
  List,
  Pencil,
  Plus,
  RotateCcw,
  Trash2,
} from "lucide-react";
import { toast } from "sonner";
import { BrowserNotificationControls } from "@/components/BrowserNotificationCard";
import { CategoryIcon } from "@/components/CategoryIcon";
import { DemoBanner } from "@/components/DemoBanner";
import { EmptyState } from "@/components/EmptyState";
import { PageHero } from "@/components/PageHero";
import { ReminderDialog } from "@/components/ReminderDialog";
import { UrbanCompanyButton } from "@/components/UrbanCompanyButton";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useCategoryLabel } from "@/hooks/useMeta";
import { api } from "@/lib/api";
import { RECURRENCE_LABELS } from "@/lib/constants";
import type { Reminder } from "@/lib/schemas";
import { formatDate, relativeDueLabel } from "@/lib/utils";

export function RemindersPage() {
  const qc = useQueryClient();
  const labelFor = useCategoryLabel();
  const [tab, setTab] = useState<"upcoming" | "due_soon" | "overdue" | "postponed" | "done">("upcoming");
  const [view, setView] = useState<"list" | "calendar">("list");
  const [month, setMonth] = useState(() => startOfMonth(new Date()));
  const [selectedDay, setSelectedDay] = useState<string | null>(null);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<Reminder | null>(null);

  const { data: allReminders = [], isLoading } = useQuery({
    queryKey: ["reminders"],
    queryFn: () => api.listReminders(),
  });

  const invalidate = () => {
    qc.invalidateQueries({ queryKey: ["reminders"] });
    qc.invalidateQueries({ queryKey: ["dashboard"] });
  };

  const completeMut = useMutation({
    mutationFn: api.completeReminder,
    onSuccess: (res) => {
      invalidate();
      toast.success(
        res.next ? `Done! Next repeat scheduled for ${formatDate(res.next.due_date)}.` : "Marked as done."
      );
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const snoozeMut = useMutation({
    mutationFn: ({ id, days }: { id: string; days: number }) => api.snoozeReminder(id, days),
    onSuccess: (r) => {
      invalidate();
      toast.success(`Postponed until ${formatDate(r.due_date)}.`);
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const reopenMut = useMutation({
    mutationFn: api.reopenReminder,
    onSuccess: () => {
      invalidate();
      toast.success("Reminder reopened.");
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const deleteMut = useMutation({
    mutationFn: api.deleteReminder,
    onSuccess: () => {
      invalidate();
      toast.success("Reminder deleted.");
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const today = new Date().toISOString().slice(0, 10);
  const soonDate = (() => {
    const d = new Date();
    d.setDate(d.getDate() + 14);
    return d.toISOString().slice(0, 10);
  })();
  const activeReminders = allReminders.filter((r) => r.status === "upcoming" || r.status === "postponed");
  const overdue = activeReminders.filter((r) => r.due_date < today);
  const dueSoon = activeReminders.filter((r) => r.due_date >= today && r.due_date <= soonDate);
  const upcoming = activeReminders.filter((r) => r.due_date > soonDate);
  const postponed = allReminders.filter((r) => r.status === "postponed");
  const completed = allReminders.filter((r) => r.status === "completed" || r.status === "done");

  const filtered =
    tab === "overdue"
      ? overdue
      : tab === "due_soon"
      ? dueSoon
      : tab === "postponed"
      ? postponed
      : tab === "done"
      ? completed
      : upcoming;
  const hasDemo = allReminders.some((r) => r.is_demo);

  const calendarDays = useMemo(() => {
    const start = startOfWeek(startOfMonth(month), { weekStartsOn: 1 });
    const end = endOfWeek(endOfMonth(month), { weekStartsOn: 1 });
    return eachDayOfInterval({ start, end });
  }, [month]);

  const byDate = useMemo(() => {
    const map = new Map<string, Reminder[]>();
    for (const r of allReminders.filter((x) => x.status === "upcoming" || x.status === "postponed")) {
      const list = map.get(r.due_date) ?? [];
      list.push(r);
      map.set(r.due_date, list);
    }
    return map;
  }, [allReminders]);

  const selectedList = selectedDay ? byDate.get(selectedDay) ?? [] : [];

  return (
    <div className="space-y-6">
      {hasDemo && <DemoBanner />}
      <BrowserNotificationControls compact />

      <PageHero
        eyebrow="Maintenance Schedule"
        title="Reminders & Calendar"
        description="Stay ahead of routine home maintenance in list or interactive calendar view."
        icon={<Bell className="h-6 w-6" />}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex rounded-xl border border-slate-200 bg-white p-1">
              <button
                type="button"
                onClick={() => setView("list")}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium cursor-pointer ${
                  view === "list" ? "bg-[#0b1f3a] text-white" : "text-slate-600 hover:text-slate-900"
                }`}
              >
                <List className="h-3.5 w-3.5" /> List
              </button>
              <button
                type="button"
                onClick={() => setView("calendar")}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium cursor-pointer ${
                  view === "calendar" ? "bg-[#0b1f3a] text-white" : "text-slate-600 hover:text-slate-900"
                }`}
              >
                <CalendarDays className="h-3.5 w-3.5" /> Calendar
              </button>
            </div>
            <Button
              onClick={() => {
                setEditing(null);
                setDialogOpen(true);
              }}
            >
              <Plus className="h-4 w-4" /> New reminder
            </Button>
          </div>
        }
      />

      {view === "calendar" ? (
        <div className="grid gap-6 lg:grid-cols-12">
          <Card className="lg:col-span-8">
            <CardHeader className="flex flex-row items-center justify-between">
              <CardTitle>{format(month, "MMMM yyyy")}</CardTitle>
              <div className="flex items-center gap-1">
                <Button size="icon" variant="outline" aria-label="Previous month" onClick={() => setMonth((m) => subMonths(m, 1))}>
                  <ChevronLeft className="h-4 w-4" />
                </Button>
                <Button size="sm" variant="outline" onClick={() => setMonth(startOfMonth(new Date()))}>
                  Today
                </Button>
                <Button size="icon" variant="outline" aria-label="Next month" onClick={() => setMonth((m) => addMonths(m, 1))}>
                  <ChevronRight className="h-4 w-4" />
                </Button>
              </div>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-7 gap-1 text-center text-xs font-medium text-slate-500">
                {["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((d) => (
                  <div key={d} className="py-1.5">
                    {d}
                  </div>
                ))}
              </div>
              <div className="mt-1 grid grid-cols-7 gap-1">
                {calendarDays.map((day) => {
                  const key = format(day, "yyyy-MM-dd");
                  const items = byDate.get(key) ?? [];
                  const inMonth = isSameMonth(day, month);
                  const isToday = key === today;
                  const isSelected = key === selectedDay;
                  return (
                    <button
                      key={key}
                      type="button"
                      onClick={() => setSelectedDay(key)}
                      className={`flex min-h-[68px] flex-col items-start justify-between rounded-xl border p-2 text-left transition-colors cursor-pointer ${
                        isSelected
                          ? "border-[#0b1f3a] bg-[#e7f0fb]"
                          : isToday
                          ? "border-[#1d4478]/40 bg-[#f4f8fd]"
                          : "border-slate-100 hover:bg-slate-50"
                      } ${!inMonth ? "opacity-40" : ""}`}
                    >
                      <span className={`text-xs font-medium ${isToday ? "font-bold text-[#0b1f3a]" : "text-slate-700"}`}>
                        {format(day, "d")}
                      </span>
                      {items.length > 0 && (
                        <span className="w-full truncate rounded-md bg-[#0b1f3a] px-1.5 py-0.5 text-[10px] font-medium text-white">
                          {items.length} due
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </CardContent>
          </Card>

          <Card className="lg:col-span-4">
            <CardHeader>
              <CardTitle className="text-base">
                {selectedDay ? `Due on ${formatDate(selectedDay)}` : "Select a day"}
              </CardTitle>
            </CardHeader>
            <CardContent>
              {!selectedDay ? (
                <p className="text-sm text-slate-500">Click any date on the calendar to inspect or complete reminders.</p>
              ) : selectedList.length === 0 ? (
                <p className="text-sm text-slate-500">No pending reminders due on this date.</p>
              ) : (
                <div className="space-y-3">
                  {selectedList.map((r) => (
                    <div key={r.id} className="rounded-xl border border-slate-100 bg-[#f4f8fd]/70 p-3 space-y-2">
                      <div className="font-medium text-sm text-[#0b1f3a]">{r.title}</div>
                      <div className="text-xs text-slate-500">{labelFor(r.category)}</div>
                      <div className="flex flex-wrap gap-1.5">
                        <Button size="sm" variant="success" onClick={() => completeMut.mutate(r.id)}>
                          <Check className="h-3.5 w-3.5" /> Done
                        </Button>
                        <Button size="sm" variant="outline" onClick={() => snoozeMut.mutate({ id: r.id, days: 7 })}>
                          +7d
                        </Button>
                        <UrbanCompanyButton label="Explore on Urban Company" />
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      ) : (
        <Tabs value={tab} onValueChange={(v) => setTab(v as typeof tab)}>
          <TabsList className="flex-wrap h-auto">
            <TabsTrigger value="upcoming">Upcoming ({upcoming.length})</TabsTrigger>
            <TabsTrigger value="due_soon">Due soon ({dueSoon.length})</TabsTrigger>
            <TabsTrigger value="overdue">Overdue ({overdue.length})</TabsTrigger>
            <TabsTrigger value="postponed">Postponed ({postponed.length})</TabsTrigger>
            <TabsTrigger value="done">Completed ({completed.length})</TabsTrigger>
          </TabsList>

          <TabsContent value={tab}>
            {isLoading ? (
              <div className="space-y-3">
                {[1, 2, 3].map((i) => (
                  <Skeleton key={i} className="h-20" />
                ))}
              </div>
            ) : filtered.length === 0 ? (
              <EmptyState
                icon={<Bell className="h-6 w-6" />}
                title={`No ${tab} reminders`}
                description={
                  tab === "upcoming"
                    ? "Create a reminder manually or accept one from your AI Maintenance Planner."
                    : "Nothing here right now."
                }
              />
            ) : (
              <div className="space-y-3">
                {filtered.map((r) => {
                  const rel = relativeDueLabel(r.due_date);
                  return (
                  <Card key={r.id} className="card-shadow-hover">
                    <CardContent className="flex flex-col gap-3 pt-5 sm:flex-row sm:items-center sm:justify-between">
                      <div className="flex items-start gap-3">
                        <CategoryIcon category={r.category} />
                        <div className="space-y-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-display text-base font-semibold text-[#0b1f3a]">{r.title}</span>
                            {r.is_demo && <Badge variant="demo">Demo</Badge>}
                            <Badge variant="blue">{labelFor(r.category)}</Badge>
                            {r.status !== "completed" && (
                              <Badge variant={rel.tone === "amber" ? "amber" : rel.tone === "blue" ? "blue" : "neutral"}>
                                {rel.text}
                              </Badge>
                            )}
                          </div>
                          <div className="text-xs text-slate-500">
                            Due {formatDate(r.due_date)} · {RECURRENCE_LABELS[r.recurrence] ?? r.recurrence}
                          </div>
                          {r.notes && <p className="text-sm text-slate-600">{r.notes}</p>}
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-1.5">
                        {r.status === "upcoming" || r.status === "postponed" ? (
                          <>
                            <UrbanCompanyButton />
                            <Button size="sm" variant="success" onClick={() => completeMut.mutate(r.id)}>
                              <Check className="h-3.5 w-3.5" /> Done
                            </Button>
                            <Button size="sm" variant="outline" onClick={() => snoozeMut.mutate({ id: r.id, days: 7 })}>
                              <Clock className="h-3.5 w-3.5" /> Postpone 7d
                            </Button>
                            <Button
                              size="icon"
                              variant="ghost"
                              aria-label="Edit reminder"
                              onClick={() => {
                                setEditing(r);
                                setDialogOpen(true);
                              }}
                            >
                              <Pencil className="h-4 w-4" />
                            </Button>
                            <Button
                              size="icon"
                              variant="ghost"
                              aria-label="Delete reminder"
                              onClick={() => deleteMut.mutate(r.id)}
                            >
                              <Trash2 className="h-4 w-4 text-slate-400 hover:text-red-600" />
                            </Button>
                          </>
                        ) : (
                          <>
                            <Button size="sm" variant="outline" onClick={() => reopenMut.mutate(r.id)}>
                              <RotateCcw className="h-3.5 w-3.5" /> Reopen
                            </Button>
                            <Button
                              size="icon"
                              variant="ghost"
                              aria-label="Delete reminder"
                              onClick={() => deleteMut.mutate(r.id)}
                            >
                              <Trash2 className="h-4 w-4 text-slate-400 hover:text-red-600" />
                            </Button>
                          </>
                        )}
                      </div>
                    </CardContent>
                  </Card>
                  );
                })}
              </div>
            )}
          </TabsContent>
        </Tabs>
      )}

      <ReminderDialog open={dialogOpen} onOpenChange={setDialogOpen} editing={editing} />
    </div>
  );
}
