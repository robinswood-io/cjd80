// @rbw-module komuno:server/storage/repo-13
// @rbw-role Sous-module repository DatabaseStorage (lot 13/16).
// @rbw-bounds Découpé depuis server/storage.ts ; préserve les signatures IStorage.
// @rbw-memory project:komuno
import {
  DatabaseError,
  DuplicateError,
  type FinancialCategory,
  type FinancialForecast,
  type MemberSubscription,
  NotFoundError,
  type Result,
  type SubscriptionType,
  ValidationError,
  eventSponsorships,
  financialCategories,
  financialForecasts,
  insertFinancialCategorySchema,
  insertFinancialForecastSchema,
  insertMemberSubscriptionSchema,
  insertSubscriptionTypeSchema,
  memberSubscriptions,
  subscriptionTypes,
  updateFinancialCategorySchema,
  updateFinancialForecastSchema,
  updateMemberSubscriptionSchema,
} from "../../shared/schema";
import { errMsg, toDurationType } from "./storage-helpers";
import { z } from "zod";
import { db } from "../db";
import { eq, sql, or, asc } from "drizzle-orm";

export async function createCategory(category: z.infer<typeof insertFinancialCategorySchema>) : Promise<Result<FinancialCategory>> {
  try {
    const [newCategory] = await db.insert(financialCategories).values({
      ...category,
      updatedAt: new Date(),
    }).returning();
    if (!newCategory) {
      return { success: false, error: new DatabaseError("Erreur lors de la création de la catégorie: ligne non retournée") };
    }
    return { success: true, data: newCategory };
  } catch (error) {
    return { success: false, error: new DatabaseError(`Erreur lors de la création de la catégorie: ${errMsg(error)}`) };
  }
}

export async function updateCategory(id: string, data: z.infer<typeof updateFinancialCategorySchema>) : Promise<Result<FinancialCategory>> {
  try {
    const categories = await db.select().from(financialCategories);
    const category = categories.find(c => c.id === id);
    
    if (!category) {
      return { success: false, error: new NotFoundError("Catégorie non trouvée") };
    }
    
    const [updated] = await db.update(financialCategories)
      .set({ ...data, updatedAt: new Date() })
      .where(sql`${financialCategories.id} = ${id}`)
      .returning();
    
    if (!updated) {
      return { success: false, error: new NotFoundError("Catégorie non trouvée") };
    }
    
    return { success: true, data: updated };
  } catch (error) {
    return { success: false, error: new DatabaseError(`Erreur lors de la mise à jour de la catégorie: ${errMsg(error)}`) };
  }
}

export async function createForecast(forecast: z.infer<typeof insertFinancialForecastSchema>) : Promise<Result<FinancialForecast>> {
  try {
    const [newForecast] = await db.insert(financialForecasts).values({
      ...forecast,
      updatedAt: new Date(),
    }).returning();
    if (!newForecast) {
      return { success: false, error: new DatabaseError("Erreur lors de la création de la prévision: ligne non retournée") };
    }
    return { success: true, data: newForecast };
  } catch (error) {
    return { success: false, error: new DatabaseError(`Erreur lors de la création de la prévision: ${errMsg(error)}`) };
  }
}

export async function getForecasts(options?: { period?: string; year?: number; category?: string }) : Promise<Result<FinancialForecast[]>> {
  try {
    const allForecasts = await db.select().from(financialForecasts);
    
    let filtered = allForecasts;
    if (options?.period) {
      filtered = filtered.filter(f => f.period === options.period);
    }
    if (options?.year) {
      filtered = filtered.filter(f => f.year === options.year);
    }
    if (options?.category) {
      filtered = filtered.filter(f => f.category === options.category);
    }
    
    filtered.sort((a, b) => {
      if (b.year !== a.year) return b.year - a.year;
      return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
    });
    
    return { success: true, data: filtered };
  } catch (error) {
    return { success: false, error: new DatabaseError(`Erreur lors de la récupération des prévisions: ${errMsg(error)}`) };
  }
}

export async function updateForecast(id: string, data: z.infer<typeof updateFinancialForecastSchema>) : Promise<Result<FinancialForecast>> {
  try {
    const forecasts = await db.select().from(financialForecasts);
    const forecast = forecasts.find(f => f.id === id);
    
    if (!forecast) {
      return { success: false, error: new NotFoundError("Prévision non trouvée") };
    }
    
    const [updated] = await db.update(financialForecasts)
      .set({ ...data, updatedAt: new Date() })
      .where(sql`${financialForecasts.id} = ${id}`)
      .returning();
    
    if (!updated) {
      return { success: false, error: new NotFoundError("Prévision non trouvée") };
    }
    
    return { success: true, data: updated };
  } catch (error) {
    return { success: false, error: new DatabaseError(`Erreur lors de la mise à jour de la prévision: ${errMsg(error)}`) };
  }
}

export async function generateForecasts(period: string, year: number) : Promise<Result<FinancialForecast[]>> {
  try {
    // Récupérer les revenus historiques (souscriptions et sponsorings)
    const subscriptions = await db.select({
      amountInCents: memberSubscriptions.amountInCents,
      startDate: memberSubscriptions.startDate,
      endDate: memberSubscriptions.endDate,
      createdAt: memberSubscriptions.createdAt,
    }).from(memberSubscriptions);
    const sponsorships = await db.select().from(eventSponsorships)
      .where(or(
        eq(eventSponsorships.status, 'confirmed'),
        eq(eventSponsorships.status, 'completed')
      ));

    // Calculer les moyennes historiques par catégorie
    const incomeCategories = await db.select().from(financialCategories)
      .where(sql`${financialCategories.type} = 'income'`);

    const generatedForecasts: FinancialForecast[] = [];

    for (const category of incomeCategories) {
      let historicalAmount = 0;
      let historicalCount = 0;

      // Calculer moyenne historique pour cette catégorie
      if (category.name.includes('Souscriptions') || category.name.includes('souscriptions')) {
        // Moyenne des souscriptions
        const relevantSubs = subscriptions.filter(s => {
          const subDate = new Date(s.createdAt);
          return subDate.getFullYear() < year; // Données historiques
        });

        if (relevantSubs.length > 0) {
          historicalAmount = relevantSubs.reduce((sum, s) => sum + s.amountInCents, 0);
          historicalCount = relevantSubs.length;
        }
      } else if (category.name.includes('Sponsoring') || category.name.includes('sponsoring')) {
        // Moyenne des sponsorings
        const relevantSponsorships = sponsorships.filter(s => {
          const spDate = new Date(s.createdAt);
          return spDate.getFullYear() < year; // Données historiques
        });

        if (relevantSponsorships.length > 0) {
          historicalAmount = relevantSponsorships.reduce((sum, s) => sum + s.amount, 0);
          historicalCount = relevantSponsorships.length;
        }
      }

      // Calculer la prévision (moyenne historique ajustée)
      const averageAmount = historicalCount > 0 ? Math.round(historicalAmount / historicalCount) : 0;
      const forecastedAmount = averageAmount; // Peut être ajusté avec facteur de croissance

      // Déterminer le niveau de confiance
      let confidence: 'high' | 'medium' | 'low' = 'medium';
      if (historicalCount >= 12) {
        confidence = 'high';
      } else if (historicalCount < 3) {
        confidence = 'low';
      }

      const normalizedPeriod = period === 'month' || period === 'quarter' || period === 'year' ? period : 'year';
      // Créer la prévision
      const forecast: z.infer<typeof insertFinancialForecastSchema> = {
        category: category.id,
        period: normalizedPeriod,
        year,
        month: normalizedPeriod === 'month' ? 1 : undefined,
        quarter: normalizedPeriod === 'quarter' ? 1 : undefined,
        forecastedAmountInCents: forecastedAmount,
        confidence,
        basedOn: 'historical',
        notes: `Généré automatiquement basé sur ${historicalCount} données historiques`,
        createdBy: 'system',
      };

      const [newForecast] = await db.insert(financialForecasts).values({
        ...forecast,
        updatedAt: new Date(),
      }).returning();
      if (newForecast) {
        generatedForecasts.push(newForecast);
      }
    }

    return { success: true, data: generatedForecasts };
  } catch (error) {
    return { success: false, error: new DatabaseError(`Erreur lors de la génération des prévisions: ${errMsg(error)}`) };
  }
}

export async function getSubscriptions(options?: { year?: number; status?: string; memberEmail?: string }) : Promise<Result<MemberSubscription[]>> {
  try {
    const allSubscriptions = await db.select().from(memberSubscriptions);

    let filtered = allSubscriptions;

    if (options?.year) {
      filtered = filtered.filter(s => {
        const startYear = new Date(s.startDate).getFullYear();
        const endYear = new Date(s.endDate).getFullYear();
        return startYear === options.year || endYear === options.year;
      });
    }

    if (options?.status) {
      filtered = filtered.filter(s => s.status === options.status);
    }

    if (options?.memberEmail) {
      filtered = filtered.filter(s => s.memberEmail === options.memberEmail);
    }

    return { success: true, data: filtered };
  } catch (error) {
    return { success: false, error: new DatabaseError(`Erreur lors de la récupération des cotisations: ${errMsg(error)}`) };
  }
}

export async function getSubscriptionById(id: string) : Promise<Result<MemberSubscription | null>> {
  try {
    const subscriptions = await db.select().from(memberSubscriptions);
    const subscription = subscriptions.find(s => s.id === parseInt(id, 10));
    return { success: true, data: subscription || null };
  } catch (error) {
    return { success: false, error: new DatabaseError(`Erreur lors de la récupération de la cotisation: ${errMsg(error)}`) };
  }
}

export async function createSubscriptionRecord(subscription: z.infer<typeof insertMemberSubscriptionSchema>) : Promise<Result<MemberSubscription>> {
  try {
    const [newSubscription] = await db.insert(memberSubscriptions).values(subscription).returning();
    if (!newSubscription) {
      return { success: false, error: new DatabaseError("Erreur lors de la création de la cotisation: ligne non retournée") };
    }
    return { success: true, data: newSubscription };
  } catch (error) {
    return { success: false, error: new DatabaseError(`Erreur lors de la création de la cotisation: ${errMsg(error)}`) };
  }
}

export async function updateSubscription(id: string, data: z.infer<typeof updateMemberSubscriptionSchema>) : Promise<Result<MemberSubscription>> {
  try {
    const [updated] = await db.update(memberSubscriptions)
      .set(data)
      .where(eq(memberSubscriptions.id, parseInt(id, 10)))
      .returning();

    if (!updated) {
      return { success: false, error: new NotFoundError('Cotisation non trouvée') };
    }

    return { success: true, data: updated };
  } catch (error) {
    return { success: false, error: new DatabaseError(`Erreur lors de la mise à jour de la cotisation: ${errMsg(error)}`) };
  }
}

export async function deleteSubscription(id: string) : Promise<Result<void>> {
  try {
    await db.delete(memberSubscriptions).where(eq(memberSubscriptions.id, parseInt(id, 10)));
    return { success: true, data: undefined };
  } catch (error) {
    return { success: false, error: new DatabaseError(`Erreur lors de la suppression de la cotisation: ${errMsg(error)}`) };
  }
}

export async function getSubscriptionStats(year?: number) : Promise<Result<{
  totalAmount: number;
  activeMembers: number;
  expiringMembersCount: number;
  renewalRate: number;
  byType: Array<{ type: string; count: number; total: number }>;
}>> {
  try {
    const currentYear = year || new Date().getFullYear();
    const allSubscriptions = await db.select().from(memberSubscriptions);

    const yearSubscriptions = allSubscriptions.filter(s => {
      const startYear = new Date(s.startDate).getFullYear();
      const endYear = new Date(s.endDate).getFullYear();
      return startYear === currentYear || endYear === currentYear;
    });

    const now = new Date();
    const activeSubscriptions = yearSubscriptions.filter(s => {
      const start = new Date(s.startDate);
      const end = new Date(s.endDate);
      return start <= now && end >= now && s.status === 'active';
    });

    const threeMonthsFromNow = new Date(now);
    threeMonthsFromNow.setMonth(threeMonthsFromNow.getMonth() + 3);
    const expiringSubscriptions = activeSubscriptions.filter(s => {
      const end = new Date(s.endDate);
      return end <= threeMonthsFromNow && end > now;
    });

    const totalAmount = yearSubscriptions.reduce((sum, s) => sum + s.amountInCents, 0);
    const uniqueMembers = new Set(activeSubscriptions.map(s => s.memberEmail));

    const byType = Object.entries(
      yearSubscriptions.reduce((acc, s) => {
        const current = acc[s.subscriptionType] ?? { count: 0, total: 0 };
        current.count++;
        current.total += s.amountInCents;
        acc[s.subscriptionType] = current;
        return acc;
      }, {} as Record<string, { count: number; total: number }>)
    ).map(([type, data]) => ({ type, count: data.count, total: data.total }));

    const previousYearSubs = allSubscriptions.filter(s => {
      const endYear = new Date(s.endDate).getFullYear();
      return endYear === currentYear - 1;
    });
    const renewedMembers = yearSubscriptions.filter(s => {
      return previousYearSubs.some(prev => prev.memberEmail === s.memberEmail);
    });
    const renewalRate = previousYearSubs.length > 0
      ? (renewedMembers.length / previousYearSubs.length) * 100
      : 0;

    return {
      success: true,
      data: {
        totalAmount,
        activeMembers: uniqueMembers.size,
        expiringMembersCount: expiringSubscriptions.length,
        renewalRate: Math.round(renewalRate * 100) / 100,
        byType,
      },
    };
  } catch (error) {
    return { success: false, error: new DatabaseError(`Erreur lors du calcul des statistiques des cotisations: ${errMsg(error)}`) };
  }
}

export async function getSubscriptionTypes(includeInactive: boolean) : Promise<Result<SubscriptionType[]>> {
  try {
    let query = db.select().from(subscriptionTypes).$dynamic();

    if (!includeInactive) {
      query = query.where(eq(subscriptionTypes.isActive, true));
    }

    const types = await query.orderBy(asc(subscriptionTypes.name));

    // Transform dates to ISO strings
    const formattedTypes = types.map(type => ({
      ...type,
      durationType: toDurationType(type.durationType),
      createdAt: type.createdAt.toISOString(),
      updatedAt: type.updatedAt.toISOString(),
    }));

    return { success: true, data: formattedTypes };
  } catch (error) {
    return { success: false, error: new DatabaseError(`Erreur lors de la récupération des types de cotisations: ${errMsg(error)}`) };
  }
}

export async function getSubscriptionTypeById(id: string) : Promise<Result<SubscriptionType | null>> {
  try {
    const [type] = await db
      .select()
      .from(subscriptionTypes)
      .where(eq(subscriptionTypes.id, id));

    if (!type) {
      return { success: false, error: new NotFoundError('Type de cotisation non trouvé') };
    }

    // Transform dates to ISO strings
    const formattedType = {
      ...type,
      durationType: toDurationType(type.durationType),
      createdAt: type.createdAt.toISOString(),
      updatedAt: type.updatedAt.toISOString(),
    };

    return { success: true, data: formattedType };
  } catch (error) {
    return { success: false, error: new DatabaseError(`Erreur lors de la récupération du type de cotisation: ${errMsg(error)}`) };
  }
}

export async function createSubscriptionType(data: unknown) : Promise<Result<SubscriptionType>> {
  try {
    // Validate with Zod
    const validation = insertSubscriptionTypeSchema.safeParse(data);
    if (!validation.success) {
      return { success: false, error: new ValidationError(`Validation échouée: ${validation.error.message}`) };
    }

    const [type] = await db
      .insert(subscriptionTypes)
      .values(validation.data)
      .returning();
    if (!type) {
      return { success: false, error: new DatabaseError('Erreur lors de la création du type de cotisation: ligne non retournée') };
    }

    // Transform dates to ISO strings
    const formattedType = {
      ...type,
      durationType: toDurationType(type.durationType),
      createdAt: type.createdAt.toISOString(),
      updatedAt: type.updatedAt.toISOString(),
    };

    return { success: true, data: formattedType };
  } catch (error: unknown) {
    const pgErr = typeof error === 'object' && error !== null ? (error as { message?: unknown; code?: unknown }) : {};
    if ((typeof pgErr.message === 'string' && pgErr.message.includes('unique')) || pgErr.code === '23505') {
      return { success: false, error: new DuplicateError('Un type de cotisation avec ce nom existe déjà') };
    }
    return { success: false, error: new DatabaseError(`Erreur lors de la création du type de cotisation: ${errMsg(error)}`) };
  }
}
