import { Info, Trash2 } from "lucide-react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { api } from "@/lib/api";
import { Button } from "./ui/button";

export function DemoBanner() {
  const qc = useQueryClient();
  const clearMut = useMutation({
    mutationFn: api.clearDemo,
    onSuccess: () => {
      qc.invalidateQueries();
      toast.success("Sample demo data removed.");
    },
    onError: (e: Error) => toast.error(e.message),
  });

  return (
    <div className="mb-6 flex flex-col gap-3 rounded-2xl border border-sky-200 bg-[#e7f0fb]/80 px-4 py-3 text-sm text-[#0b1f3a] sm:flex-row sm:items-center sm:justify-between">
      <div className="flex items-start gap-2.5 sm:items-center">
        <Info className="mt-0.5 h-4 w-4 shrink-0 text-[#1d4478] sm:mt-0" />
        <span>
          <strong className="font-semibold">Demo data is loaded.</strong> Items marked{" "}
          <span className="rounded-full bg-sky-100 px-2 py-0.5 text-xs font-medium text-sky-900">Demo</span> are
          illustrative examples, not your real service history.
        </span>
      </div>
      <Button
        size="sm"
        variant="outline"
        className="shrink-0 border-sky-300 bg-white text-[#0b1f3a] hover:bg-sky-50"
        onClick={() => clearMut.mutate()}
        disabled={clearMut.isPending}
      >
        <Trash2 className="h-3.5 w-3.5" />
        {clearMut.isPending ? "Removing…" : "Remove demo data"}
      </Button>
    </div>
  );
}
