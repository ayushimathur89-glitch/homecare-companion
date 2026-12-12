import { Link } from "react-router-dom";
import { ArrowRight, Bell, CheckCircle2, ClipboardCheck, History, Lock, ShieldCheck, Sparkles } from "lucide-react";
import { BrandMark } from "@/components/BrandMark";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { useAuth } from "@/hooks/useAuth";

export function LandingPage() {
  const { user } = useAuth();

  return (
    <div className="min-h-screen bg-white text-slate-900">
      {/* Header */}
      <header className="sticky top-0 z-20 border-b border-slate-100 bg-white/90 backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3.5 sm:px-8">
          <BrandMark />
          <div className="flex items-center gap-3">
            {user ? (
              <Button asChild>
                <Link to="/app">
                  Open my home <ArrowRight className="h-4 w-4" />
                </Link>
              </Button>
            ) : (
              <>
                <Button variant="ghost" asChild>
                  <Link to="/auth">Sign in</Link>
                </Button>
                <Button asChild>
                  <Link to="/auth?mode=signup">
                    Get started <ArrowRight className="h-4 w-4" />
                  </Link>
                </Button>
              </>
            )}
          </div>
        </div>
      </header>

      {/* Hero */}
      <section className="relative overflow-hidden bg-gradient-to-b from-[#f4f8fd] via-white to-white py-14 sm:py-22">
        <div className="mx-auto grid max-w-6xl gap-12 px-4 sm:px-8 lg:grid-cols-12 lg:items-center">
          <div className="lg:col-span-6">
            <Badge variant="blue" className="mb-4 px-3 py-1">
              <ShieldCheck className="h-3.5 w-3.5 text-emerald-700" />
              Your private home-service memory &amp; planning assistant
            </Badge>
            <h1 className="font-display text-4xl font-extrabold tracking-tight text-[#0b1f3a] sm:text-5xl sm:leading-[1.1]">
              Remember every home service. Plan what’s next.
            </h1>
            <p className="mt-5 text-lg leading-relaxed text-slate-600">
              HomeCare Companion organises your past AC servicing, RO filter changes, deep cleaning, plumbing, and
              repairs in one calm vault — so you know what maintenance may be due, keep gentle reminders, and prepare
              before your next visit.
            </p>
            <div className="mt-8 flex flex-wrap items-center gap-3">
              <Button size="lg" asChild>
                <Link to={user ? "/app" : "/auth?mode=signup"}>
                  {user ? "Go to dashboard" : "Create free account"} <ArrowRight className="h-4 w-4" />
                </Link>
              </Button>
              {!user && (
                <Button size="lg" variant="outline" asChild>
                  <Link to="/auth">Sign in</Link>
                </Button>
              )}
            </div>
            <div className="mt-5 flex items-start gap-2 rounded-xl border border-emerald-200/70 bg-emerald-50/60 px-3.5 py-2.5 text-xs text-emerald-950">
              <Lock className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-700" />
              <span>
                <strong>Privacy-first by design:</strong> Your records stay isolated to your account. We never book
                services, message providers, scrape external sites, or access external customer accounts.
              </span>
            </div>
          </div>

          {/* Illustrative Dashboard Preview */}
          <div className="lg:col-span-6">
            <div className="rounded-3xl border border-[#cfe2f7] bg-[#0b1f3a] p-5 text-white shadow-xl sm:p-6">
              <div className="mb-4 flex items-center justify-between">
                <span className="text-xs font-semibold uppercase tracking-wider text-[#9cc3ff]">
                  Home Dashboard Preview
                </span>
                <span className="rounded-full bg-sky-400/20 px-2.5 py-0.5 text-xs font-medium text-sky-200">
                  Illustrative sample
                </span>
              </div>

              <div className="mb-3 grid grid-cols-3 gap-2.5">
                {[
                  { label: "Services", val: "12" },
                  { label: "Upcoming", val: "3" },
                  { label: "Appliances", val: "5" },
                ].map((m) => (
                  <div key={m.label} className="rounded-xl bg-white/10 p-3">
                    <div className="text-[11px] text-slate-300">{m.label}</div>
                    <div className="mt-0.5 font-display text-xl font-bold">{m.val}</div>
                  </div>
                ))}
              </div>

              <div className="space-y-3">
                <div className="rounded-2xl bg-white/10 p-4 backdrop-blur-xs">
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-semibold">Living room split AC</span>
                    <span className="rounded-full bg-amber-400/20 px-2 py-0.5 text-xs text-amber-200">Due in 12 days</span>
                  </div>
                  <p className="mt-1 text-xs text-slate-300">
                    Last serviced 6 months ago (Jet wash · ₹599). Note: check gas pressure next visit.
                  </p>
                </div>
                <div className="rounded-2xl bg-white/10 p-4 backdrop-blur-xs">
                  <div className="flex items-center gap-2 text-sm font-semibold text-[#9cc3ff]">
                    <Sparkles className="h-4 w-4" /> Service Brief Generator
                  </div>
                  <ul className="mt-2 space-y-1.5 text-xs text-slate-200">
                    <li className="flex items-center gap-2">
                      <CheckCircle2 className="h-3.5 w-3.5 text-emerald-300" /> Clear 1–2m below the indoor unit
                    </li>
                    <li className="flex items-center gap-2">
                      <CheckCircle2 className="h-3.5 w-3.5 text-emerald-300" /> Confirm: Is a wet/jet wash or dry service needed?
                    </li>
                  </ul>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Features */}
      <section id="how-it-works" className="mx-auto max-w-6xl px-4 py-16 sm:px-8 sm:py-20">
        <div className="max-w-2xl">
          <h2 className="font-display text-2xl font-bold text-[#0b1f3a] sm:text-3xl">
            Built for calm, organised households
          </h2>
          <p className="mt-2 text-slate-600">
            No clutter, no spam, no automatic actions. Just the memory and clarity you need between service visits.
          </p>
        </div>

        <div className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
          {[
            {
              icon: History,
              title: "Home Service Vault",
              desc: "Log work from Urban Company, local technicians, or brand service centres with warranties and notes.",
            },
            {
              icon: Sparkles,
              title: "AI Maintenance Planner",
              desc: "See what may be due soon based on your actual history, appliances, and general household guidance.",
            },
            {
              icon: Bell,
              title: "Reminders & Calendar",
              desc: "Turn any suggestion into a reminder. View by list or calendar, and postpone or complete in one click.",
            },
            {
              icon: ClipboardCheck,
              title: "Service Brief Generator",
              desc: "Generate a tailored checklist and questions to ask any provider — optionally using your past history.",
            },
          ].map((f) => {
            const Icon = f.icon;
            return (
              <Card key={f.title} className="card-shadow-hover border-slate-200/80">
                <CardContent className="pt-6">
                  <div className="mb-4 flex h-10 w-10 items-center justify-center rounded-xl bg-[#e7f0fb] text-[#1d4478]">
                    <Icon className="h-5 w-5" />
                  </div>
                  <h3 className="font-display text-base font-semibold text-[#0b1f3a]">{f.title}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-slate-600">{f.desc}</p>
                </CardContent>
              </Card>
            );
          })}
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-slate-100 bg-slate-50/60 py-8">
        <div className="mx-auto flex max-w-6xl flex-col items-start justify-between gap-4 px-4 text-xs text-slate-500 sm:flex-row sm:items-center sm:px-8">
          <BrandMark size={24} />
          <p>
            HomeCare Companion is an independent planning assistant. It never books services, messages providers, or
            accesses external accounts.
          </p>
        </div>
      </footer>
    </div>
  );
}
