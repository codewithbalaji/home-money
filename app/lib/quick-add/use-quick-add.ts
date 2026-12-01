import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { quickAddSource } from "./source";
import type { QuickAddInput, QuickAddSource } from "./types";

export const quickAddKey = ["quick-add", "data"] as const;

/**
 * Quick Add data + mutations. Reference data comes from the persisted cache (instant open);
 * `save` resolves fast so the screen can reset and show the Undo toast. The real source should
 * also patch/invalidate Home + History queries on success.
 */
export function useQuickAdd(source: QuickAddSource = quickAddSource) {
  const queryClient = useQueryClient();
  const query = useQuery({ queryKey: quickAddKey, queryFn: () => source.load() });
  const save = useMutation({
    mutationFn: (input: QuickAddInput) => source.save(input),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["transactions"] }),
  });
  const undo = useMutation({
    mutationFn: (id: string) => source.remove(id),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["transactions"] }),
  });
  return {
    data: query.data,
    isLoading: query.isPending,
    save: save.mutateAsync,
    isSaving: save.isPending,
    saveError: save.error,
    undo: undo.mutateAsync,
  };
}
