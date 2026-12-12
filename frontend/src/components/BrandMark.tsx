export function BrandMark({ light = false, size = 32 }: { light?: boolean; size?: number }) {
  return (
    <div className="inline-flex items-center gap-2.5">
      <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden="true" className="shrink-0">
        <rect width="64" height="64" rx="16" fill={light ? "#133159" : "#0b1f3a"} />
        <path
          d="M16 31 32 18l16 13v15a2 2 0 0 1-2 2H18a2 2 0 0 1-2-2z"
          fill="none"
          stroke="#9CC3FF"
          strokeWidth="4"
          strokeLinejoin="round"
        />
        <path
          d="m25 36 5 5 9-10"
          fill="none"
          stroke="#34D399"
          strokeWidth="4"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
      <div className="leading-tight">
        <span className={`font-display text-base font-bold tracking-tight ${light ? "text-white" : "text-[#0b1f3a]"}`}>
          HomeCare
        </span>
        <span className={`ml-1 font-display text-base font-medium ${light ? "text-[#9cc3ff]" : "text-[#1d4478]"}`}>
          Companion
        </span>
      </div>
    </div>
  );
}
