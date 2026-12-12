import { useEffect } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { api } from "@/lib/api";
import { RECURRENCE_LABELS } from "@/lib/constants";
import { reminderFormSchema, type Reminder, type ReminderFormValues } from "@/lib/schemas";
import { useMeta } from "@/hooks/useMeta";
import { Button } from "./ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "./ui/dialog";
import { Input, Label, Textarea } from "./ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "./ui/select";

interface Props {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  editing?: Reminder | null;
}

const twoWeeksAhead = () => {
  const d = new Date();
  d.setDate(d.getDate() + 14);
  return d.toISOString().slice(0, 10);
};

export function ReminderDialog({ open, onOpenChange, editing }: Props) {
  const qc = useQueryClient();
  const { data: meta } = useMeta();
  const { data: homes = [] } = useQuery({ queryKey: ["homes"], queryFn: api.listHomes, enabled: open });

  const form = useForm<ReminderFormValues>({
    resolver: zodResolver(reminderFormSchema),
    defaultValues: {
      home_id: null,
      category: "ac_service",
      title: "",
      due_date: twoWeeksAhead(),
      recurrence: "half_yearly",
      notes: "",
    },
  });

  useEffect(() => {
    if (!open) return;
    if (editing) {
      form.reset({
        home_id: editing.home_id,
        category: editing.category,
        title: editing.title,
        due_date: editing.due_date,
        recurrence: editing.recurrence as ReminderFormValues["recurrence"],
        notes: editing.notes ?? "",
      });
    } else {
      form.reset({
        home_id: homes.length === 1 ? homes[0].id : null,
        category: "ac_service",
        title: "",
        due_date: twoWeeksAhead(),
        recurrence: "half_yearly",
        notes: "",
      });
    }
  }, [open, editing, homes.length]);

  const saveMut = useMutation({
    mutationFn: (values: ReminderFormValues) => {
      const payload = { ...values, home_id: values.home_id || null, notes: values.notes || null };
      return editing ? api.updateReminder(editing.id, payload) : api.createReminder(payload);
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["reminders"] });
      qc.invalidateQueries({ queryKey: ["dashboard"] });
      toast.success(editing ? "Reminder updated." : "Reminder created.");
      onOpenChange(false);
    },
    onError: (e: Error) => toast.error(e.message),
  });

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{editing ? "Edit reminder" : "New maintenance reminder"}</DialogTitle>
          <DialogDescription>Set a due date and optional repeat cycle.</DialogDescription>
        </DialogHeader>

        <form onSubmit={form.handleSubmit((v) => saveMut.mutate(v))} className="space-y-4">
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

          <div className="space-y-1.5">
            <Label htmlFor="rem-title">Title</Label>
            <Input id="rem-title" placeholder="e.g. Pre-summer AC service" {...form.register("title")} />
            {form.formState.errors.title && <p className="text-xs text-red-600">{form.formState.errors.title.message}</p>}
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="rem-due">Due date</Label>
              <Input id="rem-due" type="date" {...form.register("due_date")} />
            </div>
            <div className="space-y-1.5">
              <Label>Repeat</Label>
              <Select
                value={form.watch("recurrence")}
                onValueChange={(v) => form.setValue("recurrence", v as ReminderFormValues["recurrence"])}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {Object.entries(RECURRENCE_LABELS).map(([k, label]) => (
                    <SelectItem key={k} value={k}>
                      {label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          {homes.length > 0 && (
            <div className="space-y-1.5">
              <Label>Home (optional)</Label>
              <Select value={form.watch("home_id") ?? "none"} onValueChange={(v) => form.setValue("home_id", v === "none" ? null : v)}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">Unassigned</SelectItem>
                  {homes.map((h) => (
                    <SelectItem key={h.id} value={h.id}>
                      {h.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          )}

          <div className="space-y-1.5">
            <Label htmlFor="rem-notes">Notes (optional)</Label>
            <Textarea id="rem-notes" rows={2} {...form.register("notes")} />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={saveMut.isPending}>
              {saveMut.isPending ? "Saving…" : "Save reminder"}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
