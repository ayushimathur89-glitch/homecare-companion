import { Link, useNavigate } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Download, FlaskConical, LogOut, Mail, Send, ShieldCheck, Trash2, UserCheck } from "lucide-react";
import { toast } from "sonner";
import { BrowserNotificationControls } from "@/components/BrowserNotificationCard";
import { PageHero } from "@/components/PageHero";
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
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useAuth } from "@/hooks/useAuth";
import { useMeta } from "@/hooks/useMeta";
import { api } from "@/lib/api";
import { formatDate } from "@/lib/utils";

export function SettingsPage() {
  const { signOut } = useAuth();
  const navigate = useNavigate();
  const qc = useQueryClient();

  const { data: meta } = useMeta();
  const { data: profile } = useQuery({ queryKey: ["me"], queryFn: api.me });

  const toggleEmailMut = useMutation({
    mutationFn: (enabled: boolean) => api.updateMe({ email_nudges_enabled: enabled }),
    onSuccess: (p) => {
      qc.invalidateQueries({ queryKey: ["me"] });
      toast.success(p.email_nudges_enabled ? "Daily email nudges enabled." : "Daily email nudges turned off.");
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const testEmailMut = useMutation({
    mutationFn: api.sendTestEmail,
    onSuccess: () => toast.success(`Test email sent to ${profile?.email ?? "your email"}.`),
    onError: (e: Error) => toast.error(e.message),
  });
  const { data: dash } = useQuery({ queryKey: ["dashboard"], queryFn: api.dashboard });
  const { data: services = [] } = useQuery({ queryKey: ["services"], queryFn: () => api.listServices() });
  const { data: reminders = [] } = useQuery({ queryKey: ["reminders"], queryFn: () => api.listReminders() });
  const { data: briefs = [] } = useQuery({ queryKey: ["prep-briefs"], queryFn: api.listPrepBriefs });

  const loadDemoMut = useMutation({
    mutationFn: api.loadDemo,
    onSuccess: () => {
      qc.invalidateQueries();
      toast.success("Sample demo data loaded.");
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const clearDemoMut = useMutation({
    mutationFn: api.clearDemo,
    onSuccess: () => {
      qc.invalidateQueries();
      toast.success("Demo data removed.");
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const deleteServiceMut = useMutation({
    mutationFn: api.deleteService,
    onSuccess: () => {
      qc.invalidateQueries();
      toast.success("Service record deleted.");
    },
  });

  const deleteReminderMut = useMutation({
    mutationFn: api.deleteReminder,
    onSuccess: () => {
      qc.invalidateQueries();
      toast.success("Reminder deleted.");
    },
  });

  const deleteBriefMut = useMutation({
    mutationFn: api.deletePrepBrief,
    onSuccess: () => {
      qc.invalidateQueries();
      toast.success("Service brief deleted.");
    },
  });

  const deleteAllMut = useMutation({
    mutationFn: api.deleteAllData,
    onSuccess: () => {
      qc.invalidateQueries();
      toast.success("All your HomeCare Companion data has been deleted.");
    },
    onError: (e: Error) => toast.error(e.message),
  });

  async function handleExport() {
    try {
      const payload = await api.exportData();
      const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `homecare-companion-export-${new Date().toISOString().slice(0, 10)}.json`;
      a.click();
      URL.revokeObjectURL(url);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Export failed");
    }
  }

  async function handleSignOut() {
    await signOut();
    navigate("/");
  }

  return (
    <div className="max-w-3xl space-y-6">
      <PageHero
        eyebrow="Account & Controls"
        title="Settings & Privacy"
        description="Manage your account, notification nudges, privacy controls, and individual records."
        icon={<ShieldCheck className="h-6 w-6" />}
      />

      {/* Account Details */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <UserCheck className="h-4 w-4 text-[#1d4478]" /> Account Details
          </CardTitle>
        </CardHeader>
        <CardContent className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="space-y-1 text-sm">
            <div>
              <span className="text-slate-500">Email: </span>
              <span className="font-medium text-slate-900">{profile?.email ?? "—"}</span>
            </div>
            <div>
              <span className="text-slate-500">Member since: </span>
              <span className="font-medium text-slate-900">{formatDate(profile?.created_at)}</span>
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button variant="secondary" asChild>
              <Link to="/app/onboarding">Replay welcome tour</Link>
            </Button>
            <Button variant="outline" onClick={handleSignOut}>
              <LogOut className="h-4 w-4" /> Sign out
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Privacy Explanation */}
      <Card className="border-emerald-200/70 bg-emerald-50/30">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <ShieldCheck className="h-4 w-4 text-emerald-700" /> How HomeCare Companion protects your privacy
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-2 text-sm text-slate-700">
          <p>• Every record you create is strictly scoped to your authenticated account.</p>
          <p>• HomeCare Companion never books services, messages technicians, or accesses external Urban Company accounts.</p>
          <p>• AI features only process the specific context you submit and never trigger actions automatically.</p>
        </CardContent>
      </Card>

      {/* Browser Nudges */}
      <BrowserNotificationControls />

      {/* Email Nudges */}
      <Card>
        <CardHeader>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <CardTitle className="flex items-center gap-2 text-base">
              <Mail className="h-4 w-4 text-[#1d4478]" /> Email reminder nudges
            </CardTitle>
            <Badge variant={profile?.email_nudges_enabled ? "green" : "neutral"}>
              {profile?.email_nudges_enabled ? "Enabled" : "Off"}
            </Badge>
          </div>
          <CardDescription>
            Receive at most one calm daily email digest when reminders are overdue or due today.
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-wrap items-center gap-2">
          <Button
            size="sm"
            variant={profile?.email_nudges_enabled ? "outline" : "default"}
            onClick={() => toggleEmailMut.mutate(!profile?.email_nudges_enabled)}
            disabled={toggleEmailMut.isPending}
          >
            {profile?.email_nudges_enabled ? "Turn off email nudges" : "Enable email nudges"}
          </Button>
          <Button
            size="sm"
            variant="secondary"
            onClick={() => testEmailMut.mutate()}
            disabled={testEmailMut.isPending || !meta?.email_enabled}
            title={!meta?.email_enabled ? "Set RESEND_API_KEY in backend/.env to enable email sending" : undefined}
          >
            <Send className="h-3.5 w-3.5" />
            {testEmailMut.isPending ? "Sending…" : "Send test email"}
          </Button>
          {!meta?.email_enabled && (
            <span className="text-xs text-slate-500">
              Requires <code className="rounded bg-slate-100 px-1">RESEND_API_KEY</code> in <code className="rounded bg-slate-100 px-1">backend/.env</code>.
            </span>
          )}
        </CardContent>
      </Card>

      {/* Demo Data */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <FlaskConical className="h-4 w-4 text-[#1d4478]" /> Sample Demo Data
          </CardTitle>
          <CardDescription>
            Load clearly labelled sample records to explore, or remove them at any time.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {dash?.has_demo_data ? (
            <Button variant="outline" onClick={() => clearDemoMut.mutate()} disabled={clearDemoMut.isPending}>
              <Trash2 className="h-4 w-4" /> Remove demo data
            </Button>
          ) : (
            <Button variant="secondary" onClick={() => loadDemoMut.mutate()} disabled={loadDemoMut.isPending}>
              <FlaskConical className="h-4 w-4" /> Load sample demo data
            </Button>
          )}
        </CardContent>
      </Card>

      {/* Delete Individual Records */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Manage &amp; Delete Individual Records</CardTitle>
          <CardDescription>Quickly remove specific services, reminders, or service briefs.</CardDescription>
        </CardHeader>
        <CardContent>
          <Tabs defaultValue="services">
            <TabsList>
              <TabsTrigger value="services">Services ({services.length})</TabsTrigger>
              <TabsTrigger value="reminders">Reminders ({reminders.length})</TabsTrigger>
              <TabsTrigger value="briefs">Briefs ({briefs.length})</TabsTrigger>
            </TabsList>
            <TabsContent value="services" className="max-h-60 space-y-2 overflow-y-auto">
              {services.length === 0 ? (
                <p className="py-4 text-xs text-slate-500">No service records.</p>
              ) : (
                services.map((s) => (
                  <div key={s.id} className="flex items-center justify-between rounded-xl border border-slate-100 px-3 py-2 text-sm">
                    <span className="truncate">
                      {s.title} <span className="text-xs text-slate-400">({formatDate(s.service_date)})</span>
                    </span>
                    <Button
                      size="icon"
                      variant="ghost"
                      aria-label={`Delete ${s.title}`}
                      onClick={() => deleteServiceMut.mutate(s.id)}
                    >
                      <Trash2 className="h-4 w-4 text-slate-400 hover:text-red-600" />
                    </Button>
                  </div>
                ))
              )}
            </TabsContent>
            <TabsContent value="reminders" className="max-h-60 space-y-2 overflow-y-auto">
              {reminders.length === 0 ? (
                <p className="py-4 text-xs text-slate-500">No reminders.</p>
              ) : (
                reminders.map((r) => (
                  <div key={r.id} className="flex items-center justify-between rounded-xl border border-slate-100 px-3 py-2 text-sm">
                    <span className="truncate">
                      {r.title} <span className="text-xs text-slate-400">({formatDate(r.due_date)})</span>
                    </span>
                    <Button
                      size="icon"
                      variant="ghost"
                      aria-label={`Delete ${r.title}`}
                      onClick={() => deleteReminderMut.mutate(r.id)}
                    >
                      <Trash2 className="h-4 w-4 text-slate-400 hover:text-red-600" />
                    </Button>
                  </div>
                ))
              )}
            </TabsContent>
            <TabsContent value="briefs" className="max-h-60 space-y-2 overflow-y-auto">
              {briefs.length === 0 ? (
                <p className="py-4 text-xs text-slate-500">No service briefs.</p>
              ) : (
                briefs.map((b) => (
                  <div key={b.id} className="flex items-center justify-between rounded-xl border border-slate-100 px-3 py-2 text-sm">
                    <span className="truncate">{b.title}</span>
                    <Button
                      size="icon"
                      variant="ghost"
                      aria-label={`Delete ${b.title}`}
                      onClick={() => deleteBriefMut.mutate(b.id)}
                    >
                      <Trash2 className="h-4 w-4 text-slate-400 hover:text-red-600" />
                    </Button>
                  </div>
                ))
              )}
            </TabsContent>
          </Tabs>
        </CardContent>
      </Card>

      {/* Export & Delete All */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Data Export &amp; Account Reset</CardTitle>
          <CardDescription>Download all your records as JSON or permanently clear your account data.</CardDescription>
        </CardHeader>
        <CardContent className="flex flex-wrap gap-3">
          <Button variant="outline" onClick={handleExport}>
            <Download className="h-4 w-4" /> Export my data (JSON)
          </Button>

          <AlertDialog>
            <AlertDialogTrigger asChild>
              <Button variant="destructive">
                <Trash2 className="h-4 w-4" /> Delete all account data
              </Button>
            </AlertDialogTrigger>
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle>Delete all HomeCare Companion data?</AlertDialogTitle>
                <AlertDialogDescription>
                  This permanently deletes all your homes, appliances, service vault records, reminders, suggestions, and
                  service briefs.
                </AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel asChild>
                  <Button variant="outline">Cancel</Button>
                </AlertDialogCancel>
                <AlertDialogAction destructive onClick={() => deleteAllMut.mutate()}>
                  Yes, delete everything
                </AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
        </CardContent>
      </Card>
    </div>
  );
}
