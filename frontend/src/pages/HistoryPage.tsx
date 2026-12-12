import { useState } from "react";
import { Link } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Calendar, Eye, History, Pencil, Plus, Search, ShieldCheck, Star, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { CategoryIcon } from "@/components/CategoryIcon";
import { DemoBanner } from "@/components/DemoBanner";
import { EmptyState } from "@/components/EmptyState";
import { ServiceDialog } from "@/components/ServiceDialog";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { useCategoryLabel, useMeta } from "@/hooks/useMeta";
import { api } from "@/lib/api";
import type { ServiceRecord } from "@/lib/schemas";
import { formatCurrency, formatDate } from "@/lib/utils";

const YEARS = ["all", "2026", "2025", "2024", "2023"];

export function HistoryPage() {
  const qc = useQueryClient();
  const labelFor = useCategoryLabel();
  const { data: meta } = useMeta();

  const [q, setQ] = useState("");
  const [category, setCategory] = useState("all");
  const [year, setYear] = useState("all");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<ServiceRecord | null>(null);
  const [viewing, setViewing] = useState<ServiceRecord | null>(null);

  const { data: rawServices = [], isLoading } = useQuery({
    queryKey: ["services", { q, category, year }],
    queryFn: () =>
      api.listServices({
        q: q.trim() || undefined,
        category: category === "all" ? undefined : category,
        year: year === "all" ? undefined : year,
      }),
  });

  const services = rawServices.filter((s) => {
    if (dateFrom && (!s.service_date || s.service_date < dateFrom)) return false;
    if (dateTo && (!s.service_date || s.service_date > dateTo)) return false;
    return true;
  });

  const deleteMut = useMutation({
    mutationFn: api.deleteService,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["services"] });
      qc.invalidateQueries({ queryKey: ["dashboard"] });
      setViewing(null);
      toast.success("Service record deleted.");
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const hasDemo = services.some((s) => s.is_demo);

  return (
    <div className="space-y-6">
      {hasDemo && <DemoBanner />}

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="font-display text-2xl font-bold text-[#0b1f3a]">Home Service Vault</h1>
          <p className="mt-1 text-sm text-slate-500">
            Every completed repair, cleaning, and maintenance visit in one searchable vault.
          </p>
        </div>
        <Button asChild>
          <Link to="/app/services/new">
            <Plus className="h-4 w-4" /> Add service
          </Link>
        </Button>
      </div>

      {/* Filters */}
      <Card>
        <CardContent className="grid gap-3 pt-5 sm:grid-cols-2 lg:grid-cols-4">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-slate-400" />
            <Input
              className="pl-9"
              aria-label="Search service records"
              placeholder="Search title, provider, notes…"
              value={q}
              onChange={(e) => setQ(e.target.value)}
            />
          </div>
          <Select value={category} onValueChange={setCategory}>
            <SelectTrigger aria-label="Filter by category">
              <SelectValue placeholder="All categories" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All categories</SelectItem>
              {(meta?.categories ?? []).map((c) => (
                <SelectItem key={c.key} value={c.key}>
                  {c.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Select value={year} onValueChange={setYear}>
            <SelectTrigger aria-label="Filter by year">
              <SelectValue placeholder="All years" />
            </SelectTrigger>
            <SelectContent>
              {YEARS.map((y) => (
                <SelectItem key={y} value={y}>
                  {y === "all" ? "All years" : y}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <div className="flex items-center gap-2">
            <Input
              type="date"
              aria-label="From date"
              value={dateFrom}
              onChange={(e) => setDateFrom(e.target.value)}
              title="From date"
            />
            <Input
              type="date"
              aria-label="To date"
              value={dateTo}
              onChange={(e) => setDateTo(e.target.value)}
              title="To date"
            />
          </div>
        </CardContent>
      </Card>

      {isLoading ? (
        <div className="space-y-3">
          {[1, 2, 3].map((i) => (
            <Skeleton key={i} className="h-24" />
          ))}
        </div>
      ) : services.length === 0 ? (
        <EmptyState
          icon={<History className="h-6 w-6" />}
          title="No service records found"
          description="Log a past service to start building your Home Service Vault, or clear your search filters."
          action={
            <Button asChild>
              <Link to="/app/services/new">
                <Plus className="h-4 w-4" /> Add your first service
              </Link>
            </Button>
          }
        />
      ) : (
        <div className="grid gap-3 md:grid-cols-2">
          {services.map((s) => (
            <Card
              key={s.id}
              className="card-shadow-hover flex flex-col justify-between cursor-pointer"
              onClick={() => setViewing(s)}
            >
              <CardContent className="space-y-3 pt-5">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-start gap-3">
                    <CategoryIcon category={s.category} />
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <Badge variant="blue">{labelFor(s.category)}</Badge>
                        {s.is_demo && <Badge variant="demo">Demo</Badge>}
                        {s.warranty_until && (
                          <Badge variant="green">
                            <ShieldCheck className="h-3 w-3" /> Warranty {formatDate(s.warranty_until)}
                          </Badge>
                        )}
                      </div>
                      <h3 className="font-display text-base font-semibold text-[#0b1f3a]">{s.title}</h3>
                    </div>
                  </div>
                  <div className="font-display text-base font-bold text-[#0b1f3a]">
                    {formatCurrency(s.cost, s.currency)}
                  </div>
                </div>

                {s.notes && <p className="line-clamp-2 text-sm text-slate-600">{s.notes}</p>}

                <div className="flex items-center justify-between border-t border-slate-100 pt-3 text-xs text-slate-500">
                  <span className="inline-flex items-center gap-1">
                    <Calendar className="h-3.5 w-3.5" />{" "}
                    {s.service_date ? formatDate(s.service_date) : s.approximate_date_text || "Date unknown"}
                  </span>
                  <span className="inline-flex items-center gap-1 font-medium text-[#1d4478]">
                    <Eye className="h-3.5 w-3.5" /> View details
                  </span>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {/* Service Detail Modal */}
      <Dialog open={Boolean(viewing)} onOpenChange={(o) => !o && setViewing(null)}>
        <DialogContent className="max-w-lg">
          {viewing && (
            <>
              <DialogHeader>
                <div className="flex flex-wrap items-center gap-2">
                  <Badge variant="blue">{labelFor(viewing.category)}</Badge>
                  {viewing.is_demo && <Badge variant="demo">Demo</Badge>}
                </div>
                <DialogTitle className="mt-1">{viewing.title}</DialogTitle>
                <DialogDescription>
                  Completed{" "}
                  {viewing.service_date
                    ? `on ${formatDate(viewing.service_date)}`
                    : viewing.approximate_date_text || "at an approximate date"}
                </DialogDescription>
              </DialogHeader>

              <div className="space-y-4 text-sm">
                <div className="grid grid-cols-2 gap-3 rounded-xl bg-slate-50 p-3.5">
                  <div>
                    <div className="text-xs text-slate-500">Provider</div>
                    <div className="font-medium text-slate-900">
                      {meta?.provider_types[viewing.provider_type] ?? viewing.provider_type}
                      {viewing.provider_name ? ` — ${viewing.provider_name}` : ""}
                    </div>
                  </div>
                  <div>
                    <div className="text-xs text-slate-500">Cost</div>
                    <div className="font-medium text-slate-900">{formatCurrency(viewing.cost, viewing.currency)}</div>
                  </div>
                  <div>
                    <div className="text-xs text-slate-500">Warranty until</div>
                    <div className="font-medium text-slate-900">{formatDate(viewing.warranty_until)}</div>
                  </div>
                  <div>
                    <div className="text-xs text-slate-500">Rating</div>
                    <div className="font-medium text-slate-900">
                      {viewing.rating ? (
                        <span className="inline-flex items-center gap-1">
                          <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-500" /> {viewing.rating}/5
                        </span>
                      ) : (
                        "—"
                      )}
                    </div>
                  </div>
                </div>

                <div>
                  <div className="text-xs font-medium uppercase tracking-wider text-slate-500">
                    Work &amp; follow-up notes
                  </div>
                  <p className="mt-1 whitespace-pre-wrap text-slate-700">
                    {viewing.notes || "No additional notes recorded."}
                  </p>
                </div>

                <div className="flex justify-end gap-2 border-t border-slate-100 pt-4">
                  <AlertDialog>
                    <AlertDialogTrigger asChild>
                      <Button variant="outline" className="text-red-600 hover:bg-red-50">
                        <Trash2 className="h-4 w-4" /> Delete
                      </Button>
                    </AlertDialogTrigger>
                    <AlertDialogContent>
                      <AlertDialogHeader>
                        <AlertDialogTitle>Delete this service record?</AlertDialogTitle>
                        <AlertDialogDescription>
                          This permanently removes “{viewing.title}” from your Home Service Vault.
                        </AlertDialogDescription>
                      </AlertDialogHeader>
                      <AlertDialogFooter>
                        <AlertDialogCancel asChild>
                          <Button variant="outline">Cancel</Button>
                        </AlertDialogCancel>
                        <AlertDialogAction destructive onClick={() => deleteMut.mutate(viewing.id)}>
                          Delete
                        </AlertDialogAction>
                      </AlertDialogFooter>
                    </AlertDialogContent>
                  </AlertDialog>

                  <Button
                    onClick={() => {
                      setEditing(viewing);
                      setViewing(null);
                      setDialogOpen(true);
                    }}
                  >
                    <Pencil className="h-4 w-4" /> Edit record
                  </Button>
                </div>
              </div>
            </>
          )}
        </DialogContent>
      </Dialog>

      <ServiceDialog open={dialogOpen} onOpenChange={setDialogOpen} editing={editing} />
    </div>
  );
}
