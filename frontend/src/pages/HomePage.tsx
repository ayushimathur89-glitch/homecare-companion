import { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Cpu, Home as HomeIcon, Pencil, Plus, Trash2, User } from "lucide-react";
import { toast } from "sonner";
import { CategoryIcon } from "@/components/CategoryIcon";
import { DemoBanner } from "@/components/DemoBanner";
import { EmptyState } from "@/components/EmptyState";
import { PageHero } from "@/components/PageHero";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input, Label, Textarea } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useCategoryLabel, useMeta } from "@/hooks/useMeta";
import { api } from "@/lib/api";
import {
  assetFormSchema,
  homeFormSchema,
  type Asset,
  type AssetFormValues,
  type Home,
  type HomeFormValues,
} from "@/lib/schemas";
import { formatDate } from "@/lib/utils";

export function HomePage() {
  const qc = useQueryClient();
  const labelFor = useCategoryLabel();
  const { data: meta } = useMeta();
  const { data: profile } = useQuery({ queryKey: ["me"], queryFn: api.me });
  const { data: homes = [] } = useQuery({ queryKey: ["homes"], queryFn: api.listHomes });
  const { data: assets = [] } = useQuery({ queryKey: ["assets"], queryFn: () => api.listAssets() });

  const [displayName, setDisplayName] = useState("");
  const [city, setCity] = useState("");
  const [homeModal, setHomeModal] = useState<{ open: boolean; editing: Home | null }>({ open: false, editing: null });
  const [assetModal, setAssetModal] = useState<{ open: boolean; editing: Asset | null }>({ open: false, editing: null });

  useEffect(() => {
    if (profile) {
      setDisplayName(profile.display_name ?? "");
      setCity(profile.city ?? "");
    }
  }, [profile]);

  const saveProfileMut = useMutation({
    mutationFn: () => api.updateMe({ display_name: displayName || null, city: city || null, onboarded: true }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["me"] });
      qc.invalidateQueries({ queryKey: ["dashboard"] });
      toast.success("Personal information saved.");
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const deleteHomeMut = useMutation({
    mutationFn: api.deleteHome,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["homes"] });
      qc.invalidateQueries({ queryKey: ["assets"] });
      qc.invalidateQueries({ queryKey: ["dashboard"] });
      toast.success("Home deleted.");
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const deleteAssetMut = useMutation({
    mutationFn: api.deleteAsset,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["assets"] });
      qc.invalidateQueries({ queryKey: ["dashboard"] });
      toast.success("Appliance deleted.");
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const hasDemo = homes.some((h) => h.is_demo) || assets.some((a) => a.is_demo);

  return (
    <div className="space-y-8">
      {hasDemo && <DemoBanner />}

      <PageHero
        eyebrow="Household Setup"
        title="Home Profile & Appliances"
        description="Manage your home configuration, household preferences, appliances, and personal details."
        icon={<HomeIcon className="h-6 w-6" />}
        image="/images/hero-home.jpg"
      />

      {/* Personal Information */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <User className="h-4 w-4 text-[#1d4478]" /> Personal Information
          </CardTitle>
          <CardDescription>Used for your personalised greeting and city-specific seasonal guidance.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="hp-name">Display name</Label>
              <Input id="hp-name" placeholder="e.g. Aarav" value={displayName} onChange={(e) => setDisplayName(e.target.value)} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="hp-city">City</Label>
              <Input id="hp-city" placeholder="e.g. Bengaluru" value={city} onChange={(e) => setCity(e.target.value)} />
            </div>
          </div>
          <Button size="sm" onClick={() => saveProfileMut.mutate()} disabled={saveProfileMut.isPending}>
            {saveProfileMut.isPending ? "Saving…" : "Save personal details"}
          </Button>
        </CardContent>
      </Card>

      {/* Homes & Household Preferences */}
      <section className="space-y-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="font-display text-xl font-bold text-[#0b1f3a]">Homes &amp; Household Preferences</h2>
            <p className="mt-1 text-sm text-slate-500">
              Home type, BHK configuration, and any special preferences (pets, hard water, timings).
            </p>
          </div>
          <Button onClick={() => setHomeModal({ open: true, editing: null })}>
            <Plus className="h-4 w-4" /> Add home
          </Button>
        </div>

        {homes.length === 0 ? (
          <EmptyState
            icon={<HomeIcon className="h-6 w-6" />}
            title="No homes added yet"
            description="Add your apartment or house to record BHK configuration, preferences, and appliances."
            action={
              <Button onClick={() => setHomeModal({ open: true, editing: null })}>
                <Plus className="h-4 w-4" /> Add home
              </Button>
            }
          />
        ) : (
          <div className="grid gap-4 md:grid-cols-2">
            {homes.map((h) => (
              <Card key={h.id}>
                <CardHeader className="flex flex-row items-start justify-between">
                  <div>
                    <div className="flex items-center gap-2">
                      <CardTitle>{h.name}</CardTitle>
                      {h.is_demo && <Badge variant="demo">Demo</Badge>}
                    </div>
                    <CardDescription>
                      {meta?.home_types[h.home_type] ?? h.home_type}
                      {h.city ? ` · ${h.city}` : ""}
                      {h.bedrooms ? ` · ${h.bedrooms} BHK` : ""}
                      {h.bathrooms ? ` · ${h.bathrooms} bath` : ""}
                    </CardDescription>
                  </div>
                  <div className="flex gap-1">
                    <Button
                      size="icon"
                      variant="ghost"
                      aria-label="Edit home"
                      onClick={() => setHomeModal({ open: true, editing: h })}
                    >
                      <Pencil className="h-4 w-4" />
                    </Button>
                    <Button
                      size="icon"
                      variant="ghost"
                      aria-label="Delete home"
                      onClick={() => deleteHomeMut.mutate(h.id)}
                    >
                      <Trash2 className="h-4 w-4 text-slate-400 hover:text-red-600" />
                    </Button>
                  </div>
                </CardHeader>
                {h.notes && (
                  <CardContent>
                    <div className="text-xs font-medium uppercase tracking-wider text-slate-400">
                      Household preferences
                    </div>
                    <p className="mt-1 text-sm text-slate-600">{h.notes}</p>
                  </CardContent>
                )}
              </Card>
            ))}
          </div>
        )}
      </section>

      {/* Appliances */}
      <section className="space-y-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="font-display text-xl font-bold text-[#0b1f3a]">Appliances &amp; Fixtures</h2>
            <p className="mt-1 text-sm text-slate-500">Track installation dates, models, and warranties.</p>
          </div>
          <Button
            variant="secondary"
            disabled={homes.length === 0}
            onClick={() => setAssetModal({ open: true, editing: null })}
          >
            <Plus className="h-4 w-4" /> Add appliance
          </Button>
        </div>

        {assets.length === 0 ? (
          <EmptyState
            icon={<Cpu className="h-6 w-6" />}
            title="No appliances tracked yet"
            description={
              homes.length === 0
                ? "Add a home first, then list your ACs, water purifier, washing machine, or geyser."
                : "Add your ACs, RO purifier, or appliances to get timely maintenance reminders."
            }
          />
        ) : (
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {assets.map((a) => (
              <Card key={a.id} className="card-shadow-hover">
                <CardContent className="space-y-2 pt-5">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-start gap-3">
                      <CategoryIcon category={a.category} size="sm" />
                      <div>
                        <div className="flex flex-wrap items-center gap-1.5">
                          <h3 className="font-display text-base font-semibold text-[#0b1f3a]">{a.name}</h3>
                          {a.is_demo && <Badge variant="demo">Demo</Badge>}
                        </div>
                        <div className="text-xs text-slate-500">
                          {labelFor(a.category)}
                          {a.brand ? ` · ${a.brand}` : ""}
                          {a.model ? ` ${a.model}` : ""}
                        </div>
                      </div>
                    </div>
                    <div className="flex gap-1">
                      <Button
                        size="icon"
                        variant="ghost"
                        aria-label="Edit appliance"
                        onClick={() => setAssetModal({ open: true, editing: a })}
                      >
                        <Pencil className="h-4 w-4" />
                      </Button>
                      <Button
                        size="icon"
                        variant="ghost"
                        aria-label="Delete appliance"
                        onClick={() => deleteAssetMut.mutate(a.id)}
                      >
                        <Trash2 className="h-4 w-4 text-slate-400 hover:text-red-600" />
                      </Button>
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-2 text-xs text-slate-500">
                    {a.installed_on && <span>Installed: {formatDate(a.installed_on)}</span>}
                    {a.warranty_until && <Badge variant="green">Warranty until {formatDate(a.warranty_until)}</Badge>}
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </section>

      <HomeFormDialog
        open={homeModal.open}
        editing={homeModal.editing}
        onOpenChange={(open) => setHomeModal((s) => ({ ...s, open }))}
      />
      <AssetFormDialog
        open={assetModal.open}
        editing={assetModal.editing}
        homes={homes}
        onOpenChange={(open) => setAssetModal((s) => ({ ...s, open }))}
      />
    </div>
  );
}

function HomeFormDialog({
  open,
  editing,
  onOpenChange,
}: {
  open: boolean;
  editing: Home | null;
  onOpenChange: (v: boolean) => void;
}) {
  const qc = useQueryClient();
  const { data: meta } = useMeta();
  const form = useForm<HomeFormValues>({
    resolver: zodResolver(homeFormSchema),
    values: editing
      ? {
          name: editing.name,
          home_type: editing.home_type as HomeFormValues["home_type"],
          city: editing.city ?? "",
          bedrooms: editing.bedrooms,
          bathrooms: editing.bathrooms,
          year_built: editing.year_built,
          notes: editing.notes ?? "",
        }
      : { name: "", home_type: "apartment", city: "", bedrooms: 2, bathrooms: 2, year_built: null, notes: "" },
  });

  const saveMut = useMutation({
    mutationFn: (v: HomeFormValues) => (editing ? api.updateHome(editing.id, v) : api.createHome(v)),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["homes"] });
      qc.invalidateQueries({ queryKey: ["dashboard"] });
      toast.success(editing ? "Home updated." : "Home added.");
      onOpenChange(false);
    },
    onError: (e: Error) => toast.error(e.message),
  });

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{editing ? "Edit home" : "Add a home"}</DialogTitle>
        </DialogHeader>
        <form onSubmit={form.handleSubmit((v) => saveMut.mutate(v))} className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="home-name">Name</Label>
            <Input id="home-name" placeholder="e.g. Indiranagar 2BHK" {...form.register("name")} />
            {form.formState.errors.name && <p className="text-xs text-red-600">{form.formState.errors.name.message}</p>}
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label>Type</Label>
              <Select
                value={form.watch("home_type")}
                onValueChange={(v) => form.setValue("home_type", v as HomeFormValues["home_type"])}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {Object.entries(meta?.home_types ?? {}).map(([k, l]) => (
                    <SelectItem key={k} value={k}>
                      {l}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="home-city">City</Label>
              <Input id="home-city" placeholder="Bengaluru" {...form.register("city")} />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label htmlFor="home-bed">Bedrooms (BHK)</Label>
              <Input id="home-bed" type="number" min="0" {...form.register("bedrooms")} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="home-bath">Bathrooms</Label>
              <Input id="home-bath" type="number" min="0" {...form.register("bathrooms")} />
            </div>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="home-notes">Household preferences (optional)</Label>
            <Textarea
              id="home-notes"
              rows={2}
              placeholder="e.g. Pet-friendly products only, hard water area"
              {...form.register("notes")}
            />
          </div>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={saveMut.isPending}>
              {saveMut.isPending ? "Saving…" : "Save"}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function AssetFormDialog({
  open,
  editing,
  homes,
  onOpenChange,
}: {
  open: boolean;
  editing: Asset | null;
  homes: Home[];
  onOpenChange: (v: boolean) => void;
}) {
  const qc = useQueryClient();
  const { data: meta } = useMeta();
  const form = useForm<AssetFormValues>({
    resolver: zodResolver(assetFormSchema),
    values: editing
      ? {
          home_id: editing.home_id,
          category: editing.category,
          name: editing.name,
          brand: editing.brand ?? "",
          model: editing.model ?? "",
          installed_on: editing.installed_on ?? "",
          warranty_until: editing.warranty_until ?? "",
          notes: editing.notes ?? "",
        }
      : {
          home_id: homes[0]?.id ?? "",
          category: "ac_service",
          name: "",
          brand: "",
          model: "",
          installed_on: "",
          warranty_until: "",
          notes: "",
        },
  });

  const saveMut = useMutation({
    mutationFn: (v: AssetFormValues) => {
      const payload = {
        ...v,
        installed_on: v.installed_on || null,
        warranty_until: v.warranty_until || null,
      };
      return editing ? api.updateAsset(editing.id, payload) : api.createAsset(payload);
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["assets"] });
      qc.invalidateQueries({ queryKey: ["dashboard"] });
      toast.success(editing ? "Appliance updated." : "Appliance added.");
      onOpenChange(false);
    },
    onError: (e: Error) => toast.error(e.message),
  });

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{editing ? "Edit appliance" : "Add appliance or fixture"}</DialogTitle>
        </DialogHeader>
        <form onSubmit={form.handleSubmit((v) => saveMut.mutate(v))} className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label>Home</Label>
              <Select value={form.watch("home_id")} onValueChange={(v) => form.setValue("home_id", v)}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {homes.map((h) => (
                    <SelectItem key={h.id} value={h.id}>
                      {h.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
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
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="asset-name">Name</Label>
            <Input id="asset-name" placeholder="e.g. Bedroom Split AC" {...form.register("name")} />
            {form.formState.errors.name && <p className="text-xs text-red-600">{form.formState.errors.name.message}</p>}
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label htmlFor="asset-brand">Brand</Label>
              <Input id="asset-brand" placeholder="Daikin" {...form.register("brand")} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="asset-model">Model</Label>
              <Input id="asset-model" placeholder="1.5T Inverter" {...form.register("model")} />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label htmlFor="asset-inst">Installed on</Label>
              <Input id="asset-inst" type="date" {...form.register("installed_on")} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="asset-war">Warranty until</Label>
              <Input id="asset-war" type="date" {...form.register("warranty_until")} />
            </div>
          </div>

          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={saveMut.isPending}>
              {saveMut.isPending ? "Saving…" : "Save"}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
