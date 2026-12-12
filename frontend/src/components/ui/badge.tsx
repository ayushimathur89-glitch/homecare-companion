import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const badgeVariants = cva(
  "inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-medium",
  {
    variants: {
      variant: {
        neutral: "bg-slate-100 text-slate-700",
        navy: "bg-[#0b1f3a] text-white",
        blue: "bg-[#e7f0fb] text-[#133159]",
        green: "bg-emerald-50 text-emerald-800 border border-emerald-200/80",
        amber: "bg-amber-50 text-amber-800 border border-amber-200/80",
        red: "bg-red-50 text-red-700 border border-red-200/80",
        demo: "bg-sky-50 text-sky-800 border border-sky-200",
      },
    },
    defaultVariants: {
      variant: "neutral",
    },
  }
);

export interface BadgeProps extends React.HTMLAttributes<HTMLSpanElement>, VariantProps<typeof badgeVariants> {}

export function Badge({ className, variant, ...props }: BadgeProps) {
  return <span className={cn(badgeVariants({ variant }), className)} {...props} />;
}
