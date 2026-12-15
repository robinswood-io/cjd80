// @rbw-module komuno:server/storage/repo-14
// @rbw-role Sous-module repository DatabaseStorage (lot 14/16).
// @rbw-bounds Découpé depuis server/storage.ts ; préserve les signatures IStorage.
// @rbw-memory project:komuno
import {
  DatabaseError,
  DuplicateError,
  type FinancialRevenue,
  type MemberSubscription,
  NotFoundError,
  type Result,
  type SubscriptionType,
  ValidationError,
  assignSubscriptionSchema,
  financialRevenues,
  insertFinancialRevenueSchema,
  memberSubscriptions,
  renewSubscriptionSchema,
  subscriptionTypes,
  updateFinancialRevenueSchema,
  updateSubscriptionTypeSchema,
} from "../../shared/schema";
import { errMsg, toDurationType } from "./storage-helpers";
import { z } from "zod";
import { db } from "../db";
import { eq, desc, and, count } from "drizzle-orm";
import { type IStorage } from "./storage.interface";

export async function updateSubscriptionType(id: string, data: unknown) : Promise<Result<SubscriptionType>> {
  try {
    // Validate with Zod
    const validation = updateSubscriptionTypeSchema.safeParse(data);
    if (!validation.success) {
      return { success: false, error: new ValidationError(`Validation échouée: ${validation.error.message}`) };
    }

    const [updated] = await db
      .update(subscriptionTypes)
      .set({ ...validation.data, updatedAt: new Date() })
      .where(eq(subscriptionTypes.id, id))
      .returning();

    if (!updated) {
      return { success: false, error: new NotFoundError('Type de cotisation non trouvé') };
    }

    // Transform dates to ISO strings
    const formattedType = {
      ...updated,
      durationType: toDurationType(updated.durationType),
      createdAt: updated.createdAt.toISOString(),
      updatedAt: updated.updatedAt.toISOString(),
    };

    return { success: true, data: formattedType };
  } catch (error: unknown) {
    const pgErr = typeof error === 'object' && error !== null ? (error as { message?: unknown; code?: unknown }) : {};
    if ((typeof pgErr.message === 'string' && pgErr.message.includes('unique')) || pgErr.code === '23505') {
      return { success: false, error: new DuplicateError('Un type de cotisation avec ce nom existe déjà') };
    }
    return { success: false, error: new DatabaseError(`Erreur lors de la mise à jour du type de cotisation: ${errMsg(error)}`) };
  }
}

export async function deleteSubscriptionType(id: string) : Promise<Result<void>> {
  try {
    // Check if type is used by active subscriptions
    const activeCount = await db
      .select({ count: count() })
      .from(memberSubscriptions)
      .where(
        and(
          eq(memberSubscriptions.subscriptionTypeId, id),
          eq(memberSubscriptions.status, 'active')
        )
      );

    const activeSubsCount = activeCount[0]?.count || 0;
    if (activeSubsCount > 0) {
      return {
        success: false,
        error: new ValidationError(
          `Impossible de supprimer: ${activeSubsCount} cotisation(s) active(s) utilisent ce type. Désactivez-le plutôt.`
        )
      };
    }

    const result = await db
      .delete(subscriptionTypes)
      .where(eq(subscriptionTypes.id, id));

    if (result.rowCount === 0) {
      return { success: false, error: new NotFoundError('Type de cotisation non trouvé') };
    }

    return { success: true, data: undefined };
  } catch (error) {
    return { success: false, error: new DatabaseError(`Erreur lors de la suppression du type de cotisation: ${errMsg(error)}`) };
  }
}

export async function getMembersBySubscriptionType(typeId: string) : Promise<Result<MemberSubscription[]>> {
  try {
    const subscriptions = await db
      .select()
      .from(memberSubscriptions)
      .where(eq(memberSubscriptions.subscriptionTypeId, typeId))
      .orderBy(desc(memberSubscriptions.createdAt));

    return { success: true, data: subscriptions };
  } catch (error) {
    return { success: false, error: new DatabaseError(`Erreur lors de la récupération des cotisations: ${errMsg(error)}`) };
  }
}

export async function assignSubscriptionToMember(storageCtx: IStorage, data: unknown) : Promise<Result<MemberSubscription>> {
  try {
    // Validate with Zod
    const validation = assignSubscriptionSchema.safeParse(data);
    if (!validation.success) {
      return { success: false, error: new ValidationError(`Validation échouée: ${validation.error.message}`) };
    }

    // Get subscription type details
    const typeResult = await storageCtx.getSubscriptionTypeById(validation.data.subscriptionTypeId);
    if (!typeResult.success) {
      return { success: false, error: new ValidationError('Type de cotisation invalide') };
    }
    const type = typeResult.data;
    if (!type) {
      return { success: false, error: new ValidationError('Type de cotisation introuvable') };
    }

    // Calculate end date based on duration
    const startDate = new Date(validation.data.startDate);
    const endDate = new Date(startDate);
    switch (type.durationType) {
      case 'monthly':
        endDate.setMonth(endDate.getMonth() + 1);
        break;
      case 'quarterly':
        endDate.setMonth(endDate.getMonth() + 3);
        break;
      case 'yearly':
        endDate.setFullYear(endDate.getFullYear() + 1);
        break;
    }

    // Create subscription
    const subscriptionData = {
      memberEmail: validation.data.memberEmail,
      subscriptionType: type.durationType,
      subscriptionTypeId: type.id,
      amountInCents: type.amountInCents,
      startDate: validation.data.startDate,
      endDate: endDate.toISOString().slice(0, 10),
      status: 'active',
      paymentMethod: validation.data.paymentMethod || 'bank_transfer',
      assignedBy: validation.data.assignedBy ?? null,
    };

    const [subscription] = await db
      .insert(memberSubscriptions)
      .values(subscriptionData)
      .returning();
    if (!subscription) {
      return { success: false, error: new DatabaseError("Erreur lors de l'attribution de la cotisation: ligne non retournée") };
    }

    return { success: true, data: subscription };
  } catch (error) {
    return { success: false, error: new DatabaseError(`Erreur lors de l'attribution de la cotisation: ${errMsg(error)}`) };
  }
}

export async function revokeSubscription(id: string) : Promise<Result<void>> {
  try {
    const [updated] = await db
      .update(memberSubscriptions)
      .set({
        status: 'revoked',
      })
      .where(eq(memberSubscriptions.id, parseInt(id, 10)))
      .returning();

    if (!updated) {
      return { success: false, error: new NotFoundError('Cotisation non trouvée') };
    }

    return { success: true, data: undefined };
  } catch (error) {
    return { success: false, error: new DatabaseError(`Erreur lors de la révocation de la cotisation: ${errMsg(error)}`) };
  }
}

export async function renewSubscription(data: unknown) : Promise<Result<MemberSubscription>> {
  try {
    // Validate with Zod
    const validation = renewSubscriptionSchema.safeParse(data);
    if (!validation.success) {
      return { success: false, error: new ValidationError(`Validation échouée: ${validation.error.message}`) };
    }

    // Get existing subscription
    const [subscription] = await db
      .select()
      .from(memberSubscriptions)
      .where(eq(memberSubscriptions.id, validation.data.subscriptionId));

    if (!subscription) {
      return { success: false, error: new NotFoundError('Cotisation non trouvée') };
    }

    // Calculate new end date
    const currentEnd = new Date(subscription.endDate);
    const newEnd = new Date(currentEnd);
    switch (subscription.subscriptionType) {
      case 'monthly':
        newEnd.setMonth(newEnd.getMonth() + 1);
        break;
      case 'quarterly':
        newEnd.setMonth(newEnd.getMonth() + 3);
        break;
      case 'yearly':
        newEnd.setFullYear(newEnd.getFullYear() + 1);
        break;
    }

    // Update subscription
    const [updated] = await db
      .update(memberSubscriptions)
      .set({
        endDate: newEnd.toISOString().slice(0, 10),
        status: 'active',
        paymentMethod: validation.data.paymentMethod || subscription.paymentMethod,
      })
      .where(eq(memberSubscriptions.id, validation.data.subscriptionId))
      .returning();
    if (!updated) {
      return { success: false, error: new NotFoundError('Cotisation non trouvée') };
    }

    return { success: true, data: updated };
  } catch (error) {
    return { success: false, error: new DatabaseError(`Erreur lors du renouvellement de la cotisation: ${errMsg(error)}`) };
  }
}

export async function getRevenues(options?: { year?: number; type?: string; categoryId?: string }) : Promise<Result<FinancialRevenue[]>> {
  try {
    const allRevenues = await db.select().from(financialRevenues);

    let filtered = allRevenues;

    if (options?.year) {
      filtered = filtered.filter(r => {
        const revenueYear = new Date(r.revenueDate).getFullYear();
        return revenueYear === options.year;
      });
    }

    if (options?.type) {
      filtered = filtered.filter(r => r.type === options.type);
    }

    return { success: true, data: filtered };
  } catch (error) {
    return { success: false, error: new DatabaseError(`Erreur lors de la récupération des revenus: ${errMsg(error)}`) };
  }
}

export async function getRevenueById(id: string) : Promise<Result<FinancialRevenue | null>> {
  try {
    const revenues = await db.select().from(financialRevenues);
    const revenue = revenues.find(r => r.id === id);
    return { success: true, data: revenue || null };
  } catch (error) {
    return { success: false, error: new DatabaseError(`Erreur lors de la récupération du revenu: ${errMsg(error)}`) };
  }
}

export async function createRevenue(revenue: z.infer<typeof insertFinancialRevenueSchema>) : Promise<Result<FinancialRevenue>> {
  try {
    const [newRevenue] = await db.insert(financialRevenues).values({
      ...revenue,
      updatedAt: new Date(),
    }).returning();
    if (!newRevenue) {
      return { success: false, error: new DatabaseError("Erreur lors de la création du revenu: ligne non retournée") };
    }
    return { success: true, data: newRevenue };
  } catch (error) {
    return { success: false, error: new DatabaseError(`Erreur lors de la création du revenu: ${errMsg(error)}`) };
  }
}

export async function updateRevenue(id: string, data: z.infer<typeof updateFinancialRevenueSchema>) : Promise<Result<FinancialRevenue>> {
  try {
    const [updated] = await db.update(financialRevenues)
      .set({ ...data, updatedAt: new Date() })
      .where(eq(financialRevenues.id, id))
      .returning();

    if (!updated) {
      return { success: false, error: new NotFoundError('Revenu non trouvé') };
    }

    return { success: true, data: updated };
  } catch (error) {
    return { success: false, error: new DatabaseError(`Erreur lors de la mise à jour du revenu: ${errMsg(error)}`) };
  }
}

export async function deleteRevenue(id: string) : Promise<Result<void>> {
  try {
    await db.delete(financialRevenues).where(eq(financialRevenues.id, id));
    return { success: true, data: undefined };
  } catch (error) {
    return { success: false, error: new DatabaseError(`Erreur lors de la suppression du revenu: ${errMsg(error)}`) };
  }
}

export async function getRevenueStats(year?: number) : Promise<Result<{
  totalAmount: number;
  countByType: Array<{ type: string; count: number; total: number }>;
  topDonors: Array<{ name: string; total: number }>;
}>> {
  try {
    const currentYear = year || new Date().getFullYear();
    const allRevenues = await db.select().from(financialRevenues);

    const yearRevenues = allRevenues.filter(r => {
      const revenueYear = new Date(r.revenueDate).getFullYear();
      return revenueYear === currentYear && r.status === 'confirmed';
    });

    const totalAmount = yearRevenues.reduce((sum, r) => sum + r.amountInCents, 0);

    const countByType = Object.entries(
      yearRevenues.reduce((acc, r) => {
        const current = acc[r.type] ?? { count: 0, total: 0 };
        current.count++;
        current.total += r.amountInCents;
        acc[r.type] = current;
        return acc;
      }, {} as Record<string, { count: number; total: number }>)
    ).map(([type, data]) => ({ type, count: data.count, total: data.total }));

    const donorTotals = yearRevenues
      .filter(r => r.memberEmail)
      .reduce((acc, r) => {
        if (r.memberEmail) {
          acc[r.memberEmail] = (acc[r.memberEmail] || 0) + r.amountInCents;
        }
        return acc;
      }, {} as Record<string, number>);

    const topDonors = Object.entries(donorTotals)
      .map(([name, total]) => ({ name, total }))
      .sort((a, b) => b.total - a.total)
      .slice(0, 10);

    return {
      success: true,
      data: {
        totalAmount,
        countByType,
        topDonors,
      },
    };
  } catch (error) {
    return { success: false, error: new DatabaseError(`Erreur lors du calcul des statistiques des revenus: ${errMsg(error)}`) };
  }
}

export async function getDashboardOverview(storageCtx: IStorage, year?: number) : Promise<Result<{
  subscriptions: { total: number; activeMembers: number };
  revenues: { total: number; byType: { donations: number; grants: number; sponsorships: number } };
  expenses: { total: number; count: number };
  treasury: { balance: number; trend: 'up' | 'down' | 'stable' };
}>> {
  try {
    const currentYear = year || new Date().getFullYear();

    const subscriptionStats = await storageCtx.getSubscriptionStats(currentYear);
    const revenueStats = await storageCtx.getRevenueStats(currentYear);
    const expenseStats = await storageCtx.getExpenseStats(undefined, currentYear);

    if (!subscriptionStats.success || !revenueStats.success || !expenseStats.success) {
      return { success: false, error: new DatabaseError('Erreur lors de la récupération des statistiques') };
    }

    const revenuesByType = revenueStats.data.countByType.reduce((acc, item) => {
      if (item.type === 'donation') acc.donations = item.total;
      if (item.type === 'grant') acc.grants = item.total;
      if (item.type === 'sponsorship') acc.sponsorships = item.total;
      return acc;
    }, { donations: 0, grants: 0, sponsorships: 0 });

    const totalRevenues = subscriptionStats.data.totalAmount + revenueStats.data.totalAmount;
    const totalExpenses = expenseStats.data.totalAmount;
    const balance = totalRevenues - totalExpenses;

    const previousYearStats = await storageCtx.getExpenseStats(undefined, currentYear - 1);
    const previousYearRevenueStats = await storageCtx.getRevenueStats(currentYear - 1);
    const previousYearSubStats = await storageCtx.getSubscriptionStats(currentYear - 1);

    let trend: 'up' | 'down' | 'stable' = 'stable';
    if (previousYearStats.success && previousYearRevenueStats.success && previousYearSubStats.success) {
      const previousBalance =
        (previousYearSubStats.data.totalAmount + previousYearRevenueStats.data.totalAmount) -
        previousYearStats.data.totalAmount;
      if (balance > previousBalance * 1.05) trend = 'up';
      else if (balance < previousBalance * 0.95) trend = 'down';
    }

    return {
      success: true,
      data: {
        subscriptions: {
          total: subscriptionStats.data.totalAmount,
          activeMembers: subscriptionStats.data.activeMembers,
        },
        revenues: {
          total: revenueStats.data.totalAmount,
          byType: revenuesByType,
        },
        expenses: {
          total: expenseStats.data.totalAmount,
          count: expenseStats.data.totalExpenses,
        },
        treasury: {
          balance,
          trend,
        },
      },
    };
  } catch (error) {
    return { success: false, error: new DatabaseError(`Erreur lors de la génération du tableau de bord: ${errMsg(error)}`) };
  }
}
