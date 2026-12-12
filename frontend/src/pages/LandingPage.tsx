import { Link } from "react-router-dom";
import {
  ArrowRight,
  Bell,
  CheckCircle2,
  ClipboardCheck,
  History,
  Lock,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import { BrandMark } from "@/components/BrandMark";
import { CategoryIcon } from "@/components/CategoryIcon";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { useAuth } from "@/hooks/useAuth";

const COVERAGE_PILLS = [
  { key: "ac_service", label: "AC Servicing" },
  { key: "water_purifier", label: "RO Purifier" },
  { key: "geyser", label: "Geyser" },
  { key: "home_cleaning", label: "Deep Cleaning" },
  { key: "pest_control", label: "Pest Control" },
  { key: "plumbing", label: "Plumbing" },
  { key: "electrical", label: "Electrical" },
  { key: "painting", label: "Painting" },
];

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
      <section className="relative overflow-hidden bg-gradient-to-b from-[#f4f8fd] via-white to-white py-12 sm:py-20">
        <div className="mx-auto grid max-w-6xl gap-10 px-4 sm:px-8 lg:grid-cols-12 lg:items-center">
          <div className="lg:col-span-6">
            <Badge variant="blue" className="mb-4 px-3 py-1">
              <ShieldCheck className="h-3.5 w-3.5 text-emerald-700" />
              Private home-service memory &amp; planning
            </Badge>
            <h1 className="font-display text-4xl font-extrabold tracking-tight text-[#0b1f3a] sm:text-5xl sm:leading-[1.1]">
              Remember every home service. Plan what’s next.
            </h1>
            <p className="mt-5 text-base leading-relaxed text-slate-600 sm:text-lg">
              Keep your AC servicing, RO filters, deep cleaning, and repairs in one calm vault — with gentle reminders
              and ready-to-share briefs before your next visit.
            </p>
            <div className="mt-7 flex flex-wrap items-center gap-3">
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
                <strong>Privacy-first:</strong> Isolated to your account. We never book services, message providers, or
                access external customer accounts.
              </span>
            </div>
          </div>

          {/* Hero Visual */}
          <div className="lg:col-span-6">
            <div className="relative overflow-hidden rounded-3xl border border-[#cfe2f7] bg-[#f4f8fd] shadow-xl">
              <img
                src="/images/hero-home.jpg"
                alt="Modern apartment interior with AC unit, water purifier, and home maintenance cards"
                className="h-64 w-full object-cover sm:h-80"
              />
              <div className="border-t border-[#cfe2f7] bg-[#0b1f3a] p-4 text-white sm:p-5">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold uppercase tracking-wider text-[#9cc3ff]">
                    Illustrative Home Preview
                  </span>
                  <span className="rounded-full bg-emerald-500/20 px-2.5 py-0.5 font-medium text-emerald-200">
                    Sample view
                  </span>
                </div>
                <div className="mt-3 grid grid-cols-3 gap-2.5 text-center">
                  <div className="rounded-xl bg-white/10 p-2.5">
                    <div className="font-display text-lg font-bold">12</div>
                    <div className="text-[11px] text-slate-300">Services</div>
                  </div>
                  <div className="rounded-xl bg-white/10 p-2.5">
                    <div className="font-display text-lg font-bold text-[#9cc3ff]">3</div>
                    <div className="text-[11px] text-slate-300">Reminders</div>
                  </div>
                  <div className="rounded-xl bg-white/10 p-2.5">
                    <div className="font-display text-lg font-bold text-emerald-300">5</div>
                    <div className="text-[11px] text-slate-300">Appliances</div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Visual Category Strip */}
      <section className="border-y border-slate-100 bg-slate-50/50 py-8">
        <div className="mx-auto max-w-6xl px-4 sm:px-8">
          <p className="mb-4 text-center text-xs font-semibold uppercase tracking-wider text-slate-500">
            Track every household service in one place
          </p>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-8">
            {COVERAGE_PILLS.map((c) => (
              <div
                key={c.key}
                className="flex flex-col items-center gap-2 rounded-2xl border border-slate-200/70 bg-white p-3 text-center shadow-2xs"
              >
                <CategoryIcon category={c.key} size="sm" />
                <span className="text-xs font-medium text-slate-700">{c.label}</span>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Visual Feature Highlights */}
      <section id="how-it-works" className="mx-auto max-w-6xl px-4 py-16 sm:px-8 sm:py-20">
        <div className="max-w-2xl">
          <h2 className="font-display text-2xl font-bold text-[#0b1f3a] sm:text-3xl">
            Built for calm, organised households
          </h2>
          <p className="mt-2 text-slate-600">
            Visual history, evidence-based planning, and ready-to-share briefs — without clutter or automatic actions.
          </p>
        </div>

        <div className="mt-10 grid gap-6 lg:grid-cols-2">
          <Card className="overflow-hidden border-slate-200/80 card-shadow-hover">
            <img
              src="/images/feature-vault.jpg"
              alt="Home Service Vault illustration"
              className="h-52 w-full object-cover bg-[#f4f8fd]"
            />
            <CardContent className="pt-5">
              <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#1d4478]">
                <History className="h-4 w-4" /> Home Service Vault
              </div>
              <h3 className="mt-1 font-display text-xl font-bold text-[#0b1f3a]">
                Every visit, warranty, and note searchable
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-slate-600">
                Paste a plain-language note and click <strong>Organise with AI</strong> to structure dates, costs, and
                work completed — or log approximate dates when exact ones are forgotten.
              </p>
            </CardContent>
          </Card>

          <Card className="overflow-hidden border-slate-200/80 card-shadow-hover">
            <img
              src="/images/feature-planner.jpg"
              alt="AI Maintenance Planner and Calendar illustration"
              className="h-52 w-full object-cover bg-[#f4f8fd]"
            />
            <CardContent className="pt-5">
              <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#1d4478]">
                <Sparkles className="h-4 w-4" /> AI Maintenance Planner &amp; Calendar
              </div>
              <h3 className="mt-1 font-display text-xl font-bold text-[#0b1f3a]">
                Honest reminders with browser &amp; email nudges
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-slate-600">
                See suggestions backed by your real records alongside general guidance, convert them into calendar
                reminders, and opt in to browser or daily email nudges.
              </p>
            </CardContent>
          </Card>
        </div>

        <div className="mt-6 grid gap-6 sm:grid-cols-2">
          <Card className="border-slate-200/80">
            <CardContent className="flex items-start gap-4 pt-6">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#e7f0fb] text-[#1d4478]">
                <ClipboardCheck className="h-5 w-5" />
              </div>
              <div>
                <h3 className="font-display text-base font-semibold text-[#0b1f3a]">Service Brief Generator</h3>
                <p className="mt-1 text-sm text-slate-600">
                  Generate a provider-neutral checklist, questions to ask, and relevant past work before contacting any
                  provider.
                </p>
              </div>
            </CardContent>
          </Card>

          <Card className="border-slate-200/80">
            <CardContent className="flex items-start gap-4 pt-6">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700">
                <Bell className="h-5 w-5" />
              </div>
              <div>
                <h3 className="font-display text-base font-semibold text-[#0b1f3a]">Full Data Ownership</h3>
                <p className="mt-1 text-sm text-slate-600">
                  Export your records as JSON or delete individual items or your entire history anytime in Settings.
                </p>
              </div>
            </CardContent>
          </Card>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-slate-100 bg-slate-50/60 py-8">
        <div className="mx-auto flex max-w-6xl flex-col items-start justify-between gap-4 px-4 text-xs text-slate-500 sm:flex-row sm:items-center sm:px-8">
          <BrandMark size={24} />
          <p className="flex items-center gap-1.5">
            <CheckCircle2 className="h-3.5 w-3.5 text-emerald-700" />
            Independent planning assistant — never books services, messages providers, or accesses external accounts.
          </p>
        </div>
      </footer>
    </div>
  );
}
