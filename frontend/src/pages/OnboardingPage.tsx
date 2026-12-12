import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, ArrowRight, Building2, Check, Home as HomeIcon, Plus, Sparkles, Trees } from "lucide-react";
import { toast } from "sonner";
import { BrandMark } from "@/components/BrandMark";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input, Label, Textarea } from "@/components/ui/input";
import { api } from "@/lib/api";

const HOME_TYPES = [
  { key: "apartment", label: "Apartment", desc: "Flat in a residential building or society", icon: Building2 },
  { key: "independent_house", label: "Independent House", desc: "Standalone house or duplex", icon: HomeIcon },
  { key: "villa", label: "Villa", desc: "Gated or independent villa with outdoor space", icon: Trees },
  { key: "other", label: "Other", desc: "Studio, townhouse, or other home", icon: HomeIcon },
] as const;

const APPLIANCE_PRESETS = [
  { key: "ac_service", name: "Air Conditioner (AC)", label: "AC" },
  { key: "appliance_repair", name: "Refrigerator", label: "Refrigerator" },
  { key: "appliance_repair_wm", category: "appliance_repair", name: "Washing Machine", label: "Washing Machine" },
  { key: "water_purifier", name: "Water Purifier (RO)", label: "Water Purifier" },
  { key: "geyser", name: "Geyser / Water Heater", label: "Geyser" },
];

export function OnboardingPage() {
  const navigate = useNavigate();
  const qc = useQueryClient();

  const [step, setStep] = useState(1);
  const [homeType, setHomeType] = useState<"apartment" | "independent_house" | "villa" | "other">("apartment");
  const [homeName, setHomeName] = useState("My Home");
  const [city, setCity] = useState("");
  const [bedrooms, setBedrooms] = useState("2");
  const [bathrooms, setBathrooms] = useState("2");
  const [selectedAppliances, setSelectedAppliances] = useState<string[]>(["ac_service", "water_purifier"]);
  const [customAppliance, setCustomAppliance] = useState("");
  const [customList, setCustomList] = useState<string[]>([]);
  const [preferences, setPreferences] = useState("");

  const finishMut = useMutation({
    mutationFn: async (nextRoute: string) => {
      const home = await api.createHome({
        name: homeName.trim() || "My Home",
        home_type: homeType,
        city: city.trim() || null,
        bedrooms: bedrooms ? Number(bedrooms) : null,
        bathrooms: bathrooms ? Number(bathrooms) : null,
        notes: preferences.trim() || null,
      });

      const presetItems = APPLIANCE_PRESETS.filter((p) => selectedAppliances.includes(p.key)).map((p) => ({
        home_id: home.id,
        category: "category" in p && p.category ? p.category : p.key,
        name: p.name,
      }));
      const customItems = customList.map((name) => ({
        home_id: home.id,
        category: "other",
        name,
      }));

      await Promise.all([...presetItems, ...customItems].map((a) => api.createAsset(a)));
      await api.updateMe({ city: city.trim() || null, onboarded: true });
      return nextRoute;
    },
    onSuccess: (nextRoute) => {
      qc.invalidateQueries();
      toast.success("Your home profile is ready!");
      navigate(nextRoute);
    },
    onError: (e: Error) => toast.error(e.message),
  });

  function toggleAppliance(key: string) {
    setSelectedAppliances((prev) => (prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key]));
  }

  function addCustom() {
    const val = customAppliance.trim();
    if (!val) return;
    setCustomList((prev) => [...prev, val]);
    setCustomAppliance("");
  }

  return (
    <div className="min-h-screen bg-[#f4f8fd] px-4 py-8 sm:py-12">
      <div className="mx-auto max-w-2xl">
        <div className="mb-8 flex items-center justify-between">
          <BrandMark />
          <Badge variant="blue">Step {step} of 5</Badge>
        </div>

        {/* Progress bar */}
        <div className="mb-6 grid grid-cols-5 gap-2">
          {[1, 2, 3, 4, 5].map((n) => (
            <div
              key={n}
              className={`h-1.5 rounded-full transition-colors ${n <= step ? "bg-[#0b1f3a]" : "bg-slate-200"}`}
            />
          ))}
        </div>

        <Card>
          {step === 1 && (
            <>
              <CardHeader>
                <CardTitle>What type of home do you live in?</CardTitle>
                <CardDescription>This helps tailor maintenance suggestions for your space.</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid gap-3 sm:grid-cols-2">
                  {HOME_TYPES.map((t) => {
                    const Icon = t.icon;
                    const active = homeType === t.key;
                    return (
                      <button
                        key={t.key}
                        type="button"
                        onClick={() => setHomeType(t.key)}
                        className={`flex items-start gap-3 rounded-2xl border p-4 text-left transition-all cursor-pointer ${
                          active
                            ? "border-[#0b1f3a] bg-[#f4f8fd] ring-2 ring-[#0b1f3a]/10"
                            : "border-slate-200 hover:border-slate-300"
                        }`}
                      >
                        <div className="rounded-xl bg-white p-2 text-[#1d4478] shadow-xs">
                          <Icon className="h-5 w-5" />
                        </div>
                        <div>
                          <div className="font-display text-sm font-semibold text-[#0b1f3a]">{t.label}</div>
                          <div className="mt-0.5 text-xs text-slate-500">{t.desc}</div>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </CardContent>
            </>
          )}

          {step === 2 && (
            <>
              <CardHeader>
                <CardTitle>Home configuration</CardTitle>
                <CardDescription>Tell us a little about the size and location. All fields are optional.</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <Label htmlFor="ob-name">Home label</Label>
                    <Input id="ob-name" value={homeName} onChange={(e) => setHomeName(e.target.value)} placeholder="My Home" />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="ob-city">City (optional)</Label>
                    <Input id="ob-city" value={city} onChange={(e) => setCity(e.target.value)} placeholder="e.g. Bengaluru" />
                  </div>
                </div>
                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <Label htmlFor="ob-bhk">BHK / Bedrooms</Label>
                    <Input id="ob-bhk" type="number" min="0" max="20" value={bedrooms} onChange={(e) => setBedrooms(e.target.value)} />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="ob-bath">Bathrooms</Label>
                    <Input id="ob-bath" type="number" min="0" max="20" value={bathrooms} onChange={(e) => setBathrooms(e.target.value)} />
                  </div>
                </div>
              </CardContent>
            </>
          )}

          {step === 3 && (
            <>
              <CardHeader>
                <CardTitle>Which key appliances do you have?</CardTitle>
                <CardDescription>Select the items you’d like to keep maintenance records for.</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="flex flex-wrap gap-2.5">
                  {APPLIANCE_PRESETS.map((p) => {
                    const active = selectedAppliances.includes(p.key);
                    return (
                      <button
                        key={p.key}
                        type="button"
                        onClick={() => toggleAppliance(p.key)}
                        className={`inline-flex items-center gap-2 rounded-full border px-4 py-2 text-sm font-medium transition-colors cursor-pointer ${
                          active
                            ? "border-[#0b1f3a] bg-[#0b1f3a] text-white"
                            : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
                        }`}
                      >
                        {active && <Check className="h-3.5 w-3.5" />}
                        {p.label}
                      </button>
                    );
                  })}
                  {customList.map((item, idx) => (
                    <Badge key={idx} variant="blue" className="px-3 py-1.5 text-sm">
                      {item}
                    </Badge>
                  ))}
                </div>

                <div className="flex gap-2 pt-2">
                  <Input
                    value={customAppliance}
                    onChange={(e) => setCustomAppliance(e.target.value)}
                    placeholder="Add another appliance (e.g. Chimney, Microwave)"
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        e.preventDefault();
                        addCustom();
                      }
                    }}
                  />
                  <Button type="button" variant="secondary" onClick={addCustom}>
                    <Plus className="h-4 w-4" /> Add
                  </Button>
                </div>
              </CardContent>
            </>
          )}

          {step === 4 && (
            <>
              <CardHeader>
                <CardTitle>Household preferences (optional)</CardTitle>
                <CardDescription>
                  Share anything helpful to keep in mind — e.g. pets at home, hard water, preferred service timings, or
                  child-safe products.
                </CardDescription>
              </CardHeader>
              <CardContent>
                <Textarea
                  rows={4}
                  value={preferences}
                  onChange={(e) => setPreferences(e.target.value)}
                  placeholder="e.g. We have a dog so pest control needs to be odourless/pet-safe. Hard water area — RO filters need checking often."
                />
              </CardContent>
            </>
          )}

          {step === 5 && (
            <>
              <CardHeader>
                <CardTitle>Would you like to add past service history now?</CardTitle>
                <CardDescription>
                  Logging even 1 or 2 recent services helps HomeCare Companion give much better maintenance reminders.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-3">
                <Button className="w-full justify-between" onClick={() => finishMut.mutate("/app/services/new")} disabled={finishMut.isPending}>
                  <span>Yes, log a previous service now</span>
                  <ArrowRight className="h-4 w-4" />
                </Button>
                <Button
                  variant="outline"
                  className="w-full justify-between"
                  onClick={() => finishMut.mutate("/app")}
                  disabled={finishMut.isPending}
                >
                  <span>Not now — take me to my dashboard</span>
                  <Sparkles className="h-4 w-4" />
                </Button>
              </CardContent>
            </>
          )}

          {/* Footer navigation */}
          <div className="flex items-center justify-between border-t border-slate-100 px-6 py-4">
            {step > 1 ? (
              <Button variant="ghost" onClick={() => setStep((s) => s - 1)} disabled={finishMut.isPending}>
                <ArrowLeft className="h-4 w-4" /> Back
              </Button>
            ) : (
              <Button variant="ghost" onClick={() => finishMut.mutate("/app")} disabled={finishMut.isPending}>
                Skip setup
              </Button>
            )}

            {step < 5 && (
              <div className="flex items-center gap-2">
                {step >= 2 && step <= 4 && (
                  <Button variant="ghost" onClick={() => setStep((s) => s + 1)}>
                    Skip
                  </Button>
                )}
                <Button onClick={() => setStep((s) => s + 1)}>
                  Continue <ArrowRight className="h-4 w-4" />
                </Button>
              </div>
            )}
          </div>
        </Card>
      </div>
    </div>
  );
}
