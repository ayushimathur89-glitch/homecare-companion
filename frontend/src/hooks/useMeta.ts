import { useQuery } from "@tanstack/react-query";
import { api } from "@/lib/api";

export function useMeta() {
  return useQuery({
    queryKey: ["meta"],
    queryFn: api.meta,
    staleTime: 1000 * 60 * 30,
  });
}

export function useCategoryLabel() {
  const { data } = useMeta();
  const map = new Map((data?.categories ?? []).map((c) => [c.key, c.label]));
  return (key: string) => map.get(key) ?? key.replace(/_/g, " ");
}
