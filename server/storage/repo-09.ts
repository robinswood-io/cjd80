// @rbw-module komuno:server/storage/repo-09
// @rbw-role Sous-module repository DatabaseStorage (lot 9/16).
// @rbw-bounds Découpé depuis server/storage.ts ; préserve les signatures IStorage.
// @rbw-memory project:komuno
import {
  type BrandingConfig,
  DatabaseError,
  type FeatureConfig,
  type InsertLoanItem,
  LOAN_STATUS,
  type LoanItem,
  NotFoundError,
  type Result,
  ValidationError,
  brandingConfig,
  featureConfig,
  loanItems,
} from "../../shared/schema";
import { db, runDbQuery } from "../db";
import { eq, desc, and, count, sql, or, ne, type SQL } from "drizzle-orm";
import { logger } from "../lib/logger";
import { asError, errMsg } from "./storage-helpers";
import { type IStorage } from "./storage.interface";

export async function updateBrandingConfig(configStr: string, updatedBy: string) : Promise<Result<BrandingConfig>> {
  try {
    // Validate JSON format
    try {
      JSON.parse(configStr);
    } catch {
      return { success: false, error: new ValidationError("La configuration doit être un JSON valide") };
    }

    const result = await db.transaction(async (tx) => {
      // Check if config exists
      const [existing] = await tx.select().from(brandingConfig).limit(1);
      
      if (existing) {
        // Update existing config
        const [updated] = await tx
          .update(brandingConfig)
          .set({
            config: configStr,
            updatedBy,
            updatedAt: new Date()
          })
          .where(eq(brandingConfig.id, existing.id))
          .returning();
        if (!updated) {
          throw new DatabaseError("Erreur lors de la mise à jour de la configuration");
        }
        return updated;
      } else {
        // Insert new config
        const [inserted] = await tx
          .insert(brandingConfig)
          .values({
            config: configStr,
            updatedBy
          })
          .returning();
        if (!inserted) {
          throw new DatabaseError("Erreur lors de l'insertion de la configuration");
        }
        return inserted;
      }
    });

    return { success: true, data: result };
  } catch (error) {
    return { success: false, error: new DatabaseError(`Erreur lors de la mise à jour de la configuration: ${errMsg(error)}`) };
  }
}

export async function deleteBrandingConfig() : Promise<Result<void>> {
  try {
    await db.delete(brandingConfig);
    logger.info('Branding configuration deleted');
    return { success: true, data: undefined };
  } catch (error) {
    return { success: false, error: new DatabaseError(`Erreur lors de la suppression de la configuration: ${errMsg(error)}`) };
  }
}

export async function getFeatureConfig() : Promise<Result<FeatureConfig[]>> {
  try {
    const configs = await runDbQuery(
      async () => db.select().from(featureConfig).orderBy(featureConfig.featureKey),
      'quick'
    );
    return { success: true, data: configs };
  } catch (error) {
    return { success: false, error: new DatabaseError(`Erreur lors de la récupération de la configuration des fonctionnalités: ${errMsg(error)}`) };
  }
}

export async function getFeatureConfigByKey(featureKey: string) : Promise<Result<FeatureConfig | null>> {
  try {
    const [config] = await runDbQuery(
      async () => db.select().from(featureConfig).where(eq(featureConfig.featureKey, featureKey)).limit(1),
      'quick'
    );
    return { success: true, data: config || null };
  } catch (error) {
    return { success: false, error: new DatabaseError(`Erreur lors de la récupération de la configuration: ${errMsg(error)}`) };
  }
}

export async function isFeatureEnabled(storageCtx: IStorage, featureKey: string) : Promise<Result<boolean>> {
  try {
    const result = await storageCtx.getFeatureConfigByKey(featureKey);
    if (!result.success) {
      return { success: false, error: result.error };
    }
    // Si la config n'existe pas, la fonctionnalité est activée par défaut
    return { success: true, data: result.data?.enabled ?? true };
  } catch (error) {
    return { success: false, error: new DatabaseError(`Erreur lors de la vérification de la fonctionnalité: ${errMsg(error)}`) };
  }
}

export async function updateFeatureConfig(featureKey: string, enabled: boolean, updatedBy: string) : Promise<Result<FeatureConfig>> {
  try {
    const result = await db.transaction(async (tx) => {
      // Check if config exists
      const [existing] = await tx.select().from(featureConfig).where(eq(featureConfig.featureKey, featureKey)).limit(1);
      
      if (existing) {
        // Update existing config
        const [updated] = await tx
          .update(featureConfig)
          .set({
            enabled,
            updatedBy,
            updatedAt: new Date()
          })
          .where(eq(featureConfig.featureKey, featureKey))
          .returning();
        if (!updated) {
          throw new DatabaseError("Erreur lors de la mise à jour de la configuration");
        }
        return updated;
      } else {
        // Insert new config
        const [inserted] = await tx
          .insert(featureConfig)
          .values({
            featureKey,
            enabled,
            updatedBy
          })
          .returning();
        if (!inserted) {
          throw new DatabaseError("Erreur lors de l'insertion de la configuration");
        }
        return inserted;
      }
    });

    return { success: true, data: result };
  } catch (error) {
    return { success: false, error: new DatabaseError(`Erreur lors de la mise à jour de la configuration: ${errMsg(error)}`) };
  }
}

export async function getLoanItems(options?: { page?: number; limit?: number; search?: string; status?: string }) : Promise<Result<{
  data: LoanItem[];
  total: number;
  page: number;
  limit: number;
}>> {
  try {
    const page = options?.page || 1;
    const limit = options?.limit || 20;
    const offset = (page - 1) * limit;
    const search = options?.search?.trim();
    const status = options?.status;

    // Construire les conditions
    const conditions: SQL[] = [];
    
    // Si un statut spécifique est demandé, l'utiliser
    // Sinon, exclure les items en pending (afficher tous les items validés)
    if (status) {
      conditions.push(eq(loanItems.status, status));
    } else {
      conditions.push(ne(loanItems.status, LOAN_STATUS.PENDING));
    }
    
    if (search) {
      // Optimisation: utiliser LOWER pour la recherche insensible à la casse
      // et échapper les caractères spéciaux pour éviter les injections SQL
      const searchTerm = search.replace(/%/g, '\\%').replace(/_/g, '\\_');
      const searchCond = or(
        sql`LOWER(${loanItems.title}) LIKE LOWER(${`%${searchTerm}%`})`,
        sql`LOWER(${loanItems.description}) LIKE LOWER(${`%${searchTerm}%`})`
      );
      if (searchCond) conditions.push(searchCond);
    }

    const whereClause = and(...conditions);

    // Compter le total
    const [totalResult] = await runDbQuery(
      async () => db.select({ count: count() }).from(loanItems).where(whereClause),
      'quick'
    );
    const total = totalResult?.count || 0;

    // Récupérer les items
    const items = await runDbQuery(
      async () => db
        .select()
        .from(loanItems)
        .where(whereClause)
        .orderBy(desc(loanItems.createdAt))
        .limit(limit)
        .offset(offset),
      'normal'
    );

    // S'assurer que items est toujours un tableau
    const itemsArray = Array.isArray(items) ? items : [];

    return {
      success: true,
      data: {
        data: itemsArray,
        total,
        page,
        limit
      }
    };
  } catch (error: unknown) {
    // Si la table n'existe pas, retourner une liste vide plutôt qu'une erreur
    const errorObj = asError(error);
    const errorMessage = errorObj.message;
    if (errorMessage.includes('does not exist') || errorMessage.includes('relation') || errorMessage.includes('loan_items')) {
      logger.warn('Loan items table does not exist yet, returning empty list', { error: errorMessage });
      return {
        success: true,
        data: {
          data: [],
          total: 0,
          page: options?.page || 1,
          limit: options?.limit || 20
        }
      };
    }
    
    logger.error('Error fetching loan items', { error: errorMessage, stack: errorObj.stack, options });
    return { 
      success: false, 
      error: new DatabaseError(`Erreur lors de la récupération des fiches prêt: ${errorMessage}`) 
    };
  }
}

export async function getLoanItem(id: string) : Promise<Result<LoanItem | null>> {
  try {
    const [item] = await runDbQuery(
      async () => db.select().from(loanItems).where(eq(loanItems.id, id)).limit(1),
      'quick'
    );
    return { success: true, data: item || null };
  } catch (error) {
    return { success: false, error: new DatabaseError(`Erreur lors de la récupération de la fiche prêt: ${errMsg(error)}`) };
  }
}

export async function createLoanItem(item: InsertLoanItem) : Promise<Result<LoanItem>> {
  try {
    const [newItem] = await runDbQuery(
      async () => db.insert(loanItems).values({
        ...item,
        status: LOAN_STATUS.PENDING, // Toujours créer en pending
      }).returning(),
      'normal'
    );

    if (!newItem) {
      return { success: false, error: new DatabaseError('Erreur lors de la création de la fiche prêt') };
    }

    return { success: true, data: newItem };
  } catch (error) {
    logger.error('Error creating loan item', { error, item });
    return { success: false, error: new DatabaseError(`Erreur lors de la création de la fiche prêt: ${errMsg(error)}`) };
  }
}

export async function updateLoanItem(storageCtx: IStorage, id: string, itemData: { title?: string; description?: string | null; lenderName?: string; photoUrl?: string | null }) : Promise<Result<LoanItem>> {
  try {
    // Vérifier que l'item existe
    const itemResult = await storageCtx.getLoanItem(id);
    if (!itemResult.success) {
      return { success: false, error: itemResult.error };
    }
    if (!itemResult.data) {
      return { success: false, error: new NotFoundError('Fiche prêt non trouvée') };
    }

    const [updated] = await runDbQuery(
      async () => db
        .update(loanItems)
        .set({
          ...itemData,
          updatedAt: new Date()
        })
        .where(eq(loanItems.id, id))
        .returning(),
      'normal'
    );

    if (!updated) {
      return { success: false, error: new DatabaseError('Erreur lors de la mise à jour de la fiche prêt') };
    }

    return { success: true, data: updated };
  } catch (error) {
    logger.error('Error updating loan item', { error, id, itemData });
    return { success: false, error: new DatabaseError(`Erreur lors de la mise à jour de la fiche prêt: ${errMsg(error)}`) };
  }
}

export async function updateLoanItemStatus(storageCtx: IStorage, id: string, status: string, updatedBy?: string) : Promise<Result<void>> {
  try {
    // Vérifier que l'item existe
    const itemResult = await storageCtx.getLoanItem(id);
    if (!itemResult.success) {
      return { success: false, error: itemResult.error };
    }
    if (!itemResult.data) {
      return { success: false, error: new NotFoundError('Fiche prêt non trouvée') };
    }

    await runDbQuery(
      async () => db
        .update(loanItems)
        .set({
          status,
          updatedBy,
          updatedAt: sql`NOW()`
        })
        .where(eq(loanItems.id, id)),
      'normal'
    );

    return { success: true, data: undefined };
  } catch (error) {
    logger.error('Error updating loan item status', { error, id, status });
    return { success: false, error: new DatabaseError(`Erreur lors de la mise à jour du statut: ${errMsg(error)}`) };
  }
}

export async function deleteLoanItem(storageCtx: IStorage, id: string) : Promise<Result<void>> {
  try {
    // Vérifier que l'item existe
    const itemResult = await storageCtx.getLoanItem(id);
    if (!itemResult.success) {
      return { success: false, error: itemResult.error };
    }
    if (!itemResult.data) {
      return { success: false, error: new NotFoundError('Fiche prêt non trouvée') };
    }

    await runDbQuery(
      async () => db.delete(loanItems).where(eq(loanItems.id, id)),
      'normal'
    );

    return { success: true, data: undefined };
  } catch (error) {
    logger.error('Error deleting loan item', { error, id });
    return { success: false, error: new DatabaseError(`Erreur lors de la suppression de la fiche prêt: ${errMsg(error)}`) };
  }
}
