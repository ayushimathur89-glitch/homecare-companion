import { useState } from "react";
import { Link } from "react-router-dom";
import { BellRing, X } from "lucide-react";
import { Button } from "./ui/button";

export function NudgeBanner({
  overdueCount,
  dueSoonCount,
}: {
  overdueCount: number;
  dueSoonCount: number;
}) {
  const [dismissed, setDismissed] = useState(false);

  if (dismissed || (overdueCount === 0 && dueSoonCount === 0)) return null;

  const parts: string[] = [];
  if (overdueCount > 0) parts.push(`${overdueCount} overdue`);
  if (dueSoonCount > 0) parts.push(`${dueSoonCount} due within 14 days`);

  return (
    <div className="flex flex-col gap-3 rounded-2xl border border-amber-200 bg-amber-50/80 px-4 py-3 text-sm text-amber-950 sm:flex-row sm:items-center sm:justify-between">
      <div className="flex items-start gap-2.5 sm:items-center">
        <BellRing className="mt-0.5 h-4 w-4 shrink-0 text-amber-700 sm:mt-0" />
        <span>
          <strong className="font-semibold">Maintenance nudge:</strong> You have {parts.join(" and ")}.
        </span>
      </div>
      <div className="flex items-center gap-2 self-end sm:self-auto">
        <Button size="sm" variant="outline" className="border-amber-300 bg-white text-amber-950 hover:bg-amber-100" asChild>
          <Link to="/app/reminders">Review reminders</Link>
        </Button>
        <button
          type="button"
          aria-label="Dismiss nudge"
          onClick={() => setDismissed(true)}
          className="rounded-lg p-1 text-amber-700 hover:bg-amber-100 cursor-pointer"
        >
          <X className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
}
