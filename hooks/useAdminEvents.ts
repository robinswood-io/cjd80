import { useQuery, useMutation } from "@tanstack/react-query";
import { useToast } from "@/hooks/use-toast";
import { apiRequest, invalidateAndRefetch } from "@/lib/queryClient";
import type { EventWithInscriptions } from "@/types/admin";

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isUnknownArray(value: unknown): value is unknown[] {
  return Array.isArray(value);
}

function isEventWithInscriptions(value: unknown): value is EventWithInscriptions {
  return (
    isRecord(value) &&
    typeof value["id"] === "string" &&
    typeof value["title"] === "string" &&
    typeof value["status"] === "string"
  );
}

function parseAdminEventsPayload(raw: unknown): EventWithInscriptions[] {
  const list = isUnknownArray(raw)
    ? raw
    : isRecord(raw) && isUnknownArray(raw["data"])
      ? raw["data"]
      : [];
  return list.filter(isEventWithInscriptions);
}

export function useAdminEvents(enabled: boolean = true) {
  const { toast } = useToast();

  const eventsQuery = useQuery<EventWithInscriptions[]>({
    queryKey: ["/api/admin/events"],
    queryFn: async () => {
      const res = await fetch('/api/admin/events?limit=1000');
      if (!res.ok) throw new Error('Failed to fetch events');
      const raw: unknown = await res.json();
      return parseAdminEventsPayload(raw);
    },
    enabled,
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      await apiRequest("DELETE", `/api/events/${id}`);
    },
    onSuccess: () => {
      invalidateAndRefetch(["/api/admin/events"]);
      invalidateAndRefetch(["/api/events"]);
      toast({
        title: "Événement supprimé",
        description: "L'événement a été supprimé avec succès",
      });
    },
    onError: () => {
      toast({
        title: "Erreur",
        description: "Impossible de supprimer l'événement",
        variant: "destructive",
      });
    },
  });

  const updateStatusMutation = useMutation({
    mutationFn: async ({ id, status }: { id: string; status: string }) => {
      await apiRequest("PATCH", `/api/admin/events/${id}/status`, { status });
    },
    onSuccess: () => {
      invalidateAndRefetch(["/api/admin/events"]);
      invalidateAndRefetch(["/api/events"]);
      toast({
        title: "Statut mis à jour",
        description: "Le statut de l'événement a été mis à jour",
      });
    },
    onError: () => {
      toast({
        title: "Erreur",
        description: "Impossible de mettre à jour le statut de l'événement",
        variant: "destructive",
      });
    },
  });

  return {
    events: eventsQuery.data || [],
    isLoading: eventsQuery.isLoading,
    deleteEvent: deleteMutation.mutate,
    updateStatus: updateStatusMutation.mutate,
    isDeleting: deleteMutation.isPending,
    isUpdatingStatus: updateStatusMutation.isPending,
  };
}
