import {
  Bug,
  Droplets,
  Flame,
  Hammer,
  Paintbrush,
  Settings2,
  ShowerHead,
  Sofa,
  Sparkles,
  Utensils,
  Waves,
  Wind,
  Wrench,
  Zap,
} from "lucide-react";

const CATEGORY_ICON_MAP: Record<
  string,
  { icon: typeof Wind; bg: string; fg: string }
> = {
  ac_service: { icon: Wind, bg: "bg-sky-50", fg: "text-sky-700" },
  water_purifier: { icon: Droplets, bg: "bg-cyan-50", fg: "text-cyan-700" },
  geyser: { icon: Flame, bg: "bg-amber-50", fg: "text-amber-700" },
  appliance_repair: { icon: Settings2, bg: "bg-[#e7f0fb]", fg: "text-[#1d4478]" },
  home_cleaning: { icon: Sparkles, bg: "bg-emerald-50", fg: "text-emerald-700" },
  bathroom_cleaning: { icon: ShowerHead, bg: "bg-teal-50", fg: "text-teal-700" },
  kitchen_cleaning: { icon: Utensils, bg: "bg-emerald-50", fg: "text-emerald-700" },
  sofa_carpet_cleaning: { icon: Sofa, bg: "bg-indigo-50", fg: "text-indigo-700" },
  water_tank_cleaning: { icon: Waves, bg: "bg-sky-50", fg: "text-sky-700" },
  pest_control: { icon: Bug, bg: "bg-lime-50", fg: "text-lime-700" },
  plumbing: { icon: Wrench, bg: "bg-[#e7f0fb]", fg: "text-[#1d4478]" },
  electrical: { icon: Zap, bg: "bg-amber-50", fg: "text-amber-700" },
  carpentry: { icon: Hammer, bg: "bg-slate-100", fg: "text-slate-700" },
  painting: { icon: Paintbrush, bg: "bg-blue-50", fg: "text-blue-700" },
  other: { icon: Wrench, bg: "bg-slate-100", fg: "text-slate-600" },
};

export function CategoryIcon({
  category,
  size = "md",
}: {
  category: string;
  size?: "sm" | "md";
}) {
  const cfg = CATEGORY_ICON_MAP[category] ?? CATEGORY_ICON_MAP.other;
  const Icon = cfg.icon;
  const box = size === "sm" ? "h-8 w-8 rounded-lg" : "h-10 w-10 rounded-xl";
  const ico = size === "sm" ? "h-4 w-4" : "h-5 w-5";

  return (
    <div className={`flex shrink-0 items-center justify-center ${box} ${cfg.bg} ${cfg.fg}`}>
      <Icon className={ico} />
    </div>
  );
}
