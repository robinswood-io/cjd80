import { useQuery, useMutation } from "@tanstack/react-query";
import { useToast } from "@/hooks/use-toast";
import { invalidateAndRefetch } from "@/lib/queryClient";
import type { LoanItem } from "@shared/schema";

interface PaginatedLoanItemsResponse {
  data: LoanItem[];
  total: number;
  page: number;
  limit: number;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isUnknownArray(value: unknown): value is unknown[] {
  return Array.isArray(value);
}

function isLoanItem(value: unknown): value is LoanItem {
  return isRecord(value) && typeof value["id"] === "string" && typeof value["title"] === "string";
}

function parsePaginatedLoanItems(raw: unknown): PaginatedLoanItemsResponse {
  if (!isRecord(raw)) {
    return { data: [], total: 0, page: 1, limit: 1000 };
  }
  const data = isUnknownArray(raw["data"]) ? raw["data"].filter(isLoanItem) : [];
  return {
    data,
    total: typeof raw["total"] === "number" ? raw["total"] : data.length,
    page: typeof raw["page"] === "number" ? raw["page"] : 1,
    limit: typeof raw["limit"] === "number" ? raw["limit"] : 1000,
  };
}

async function readApiErrorMessage(res: Response, fallback: string): Promise<string> {
  const error: unknown = await res.json().catch(() => null);
  if (
    typeof error === "object" &&
    error !== null &&
    !Array.isArray(error) &&
    "message" in error &&
    typeof error.message === "string" &&
    error.message.length > 0
  ) {
    return error.message;
  }
  return fallback;
}

export function useAdminLoanItems(enabled: boolean = true) {
  const { toast } = useToast();

  const { data, isLoading } = useQuery<PaginatedLoanItemsResponse>({
    queryKey: ["/api/admin/loan-items"],
    queryFn: async () => {
      const res = await fetch("/api/admin/loan-items?page=1&limit=1000");
      if (!res.ok) throw new Error("Failed to fetch loan items");
      const raw: unknown = await res.json();
      return parsePaginatedLoanItems(raw);
    },
    enabled,
    staleTime: 30000, // Cache les résultats pendant 30 secondes
    gcTime: 5 * 60 * 1000, // Garde en cache pendant 5 minutes
  });

  const updateStatus = useMutation({
    mutationFn: async ({ id, status }: { id: string; status: string }) => {
      const res = await fetch(`/api/admin/loan-items/${id}/status`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status }),
      });
      if (!res.ok) {
        throw new Error(await readApiErrorMessage(res, "Erreur lors de la mise à jour"));
      }
    },
    onSuccess: () => {
      invalidateAndRefetch(["/api/admin/loan-items"]);
      invalidateAndRefetch(["/api/loan-items"]);
      toast({
        title: "Statut mis à jour",
        description: "Le statut du matériel a été modifié avec succès.",
      });
    },
    onError: (error: Error) => {
      toast({
        title: "Erreur",
        description: error.message,
        variant: "destructive",
      });
    },
  });

  const updateItem = useMutation({
    mutationFn: async ({ id, data: itemData }: { id: string; data: Partial<LoanItem> }) => {
      const res = await fetch(`/api/admin/loan-items/${id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(itemData),
      });
      if (!res.ok) {
        throw new Error(await readApiErrorMessage(res, "Erreur lors de la mise à jour"));
      }
      const result: unknown = await res.json();
      return result;
    },
    onSuccess: () => {
      invalidateAndRefetch(["/api/admin/loan-items"]);
      invalidateAndRefetch(["/api/loan-items"]);
      toast({
        title: "Matériel mis à jour",
        description: "Les informations ont été modifiées avec succès.",
      });
    },
    onError: (error: Error) => {
      toast({
        title: "Erreur",
        description: error.message,
        variant: "destructive",
      });
    },
  });

  const deleteItem = useMutation({
    mutationFn: async (id: string) => {
      const res = await fetch(`/api/admin/loan-items/${id}`, {
        method: "DELETE",
      });
      if (!res.ok) {
        throw new Error(await readApiErrorMessage(res, "Erreur lors de la suppression"));
      }
    },
    onSuccess: () => {
      invalidateAndRefetch(["/api/admin/loan-items"]);
      invalidateAndRefetch(["/api/loan-items"]);
      toast({
        title: "Matériel supprimé",
        description: "Le matériel a été supprimé avec succès.",
      });
    },
    onError: (error: Error) => {
      toast({
        title: "Erreur",
        description: error.message,
        variant: "destructive",
      });
    },
  });

  const uploadPhoto = useMutation({
    mutationFn: async ({ id, file }: { id: string; file: File }) => {
      const formData = new FormData();
      formData.append("photo", file);
      
      const res = await fetch(`/api/admin/loan-items/${id}/photo`, {
        method: "POST",
        body: formData,
      });
      
      if (!res.ok) {
        throw new Error(await readApiErrorMessage(res, "Erreur lors de l'upload"));
      }
      const result: unknown = await res.json();
      return result;
    },
    onSuccess: () => {
      invalidateAndRefetch(["/api/admin/loan-items"]);
      invalidateAndRefetch(["/api/loan-items"]);
      toast({
        title: "Photo uploadée",
        description: "La photo a été uploadée avec succès.",
      });
    },
    onError: (error: Error) => {
      toast({
        title: "Erreur",
        description: error.message,
        variant: "destructive",
      });
    },
  });

  return {
    loanItems: data?.data || [],
    isLoading,
    updateStatus,
    updateItem,
    deleteItem,
    uploadPhoto,
    isUpdatingStatus: updateStatus.isPending,
    isDeleting: deleteItem.isPending,
    isUploadingPhoto: uploadPhoto.isPending,
  };
}

