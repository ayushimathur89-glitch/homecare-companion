import type { ReactNode } from "react";

export function PageHero({
  eyebrow,
  title,
  description,
  icon,
  image,
  actions,
}: {
  eyebrow?: string;
  title: string;
  description: string;
  icon?: ReactNode;
  image?: string;
  actions?: ReactNode;
}) {
  return (
    <div className="relative overflow-hidden rounded-3xl border border-[#cfe2f7] bg-gradient-to-br from-[#f4f8fd] via-white to-[#e7f0fb]/70 p-5 shadow-xs sm:p-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-start gap-4">
          {icon && (
            <div className="hidden h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-[#0b1f3a] text-[#9cc3ff] shadow-sm sm:flex">
              {icon}
            </div>
          )}
          <div>
            {eyebrow && (
              <div className="mb-1 text-[11px] font-semibold uppercase tracking-wider text-[#1d4478]">
                {eyebrow}
              </div>
            )}
            <h1 className="font-display text-2xl font-extrabold tracking-tight text-[#0b1f3a] sm:text-3xl">
              {title}
            </h1>
            <p className="mt-1 max-w-2xl text-sm text-slate-600">{description}</p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {image && (
            <img
              src={image}
              alt=""
              aria-hidden="true"
              className="hidden h-16 w-24 rounded-xl border border-[#cfe2f7] object-cover shadow-xs xl:block"
            />
          )}
          {actions}
        </div>
      </div>
    </div>
  );
}
