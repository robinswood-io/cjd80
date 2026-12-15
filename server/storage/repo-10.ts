// @rbw-module komuno:server/storage/repo-10
// @rbw-role Sous-module repository DatabaseStorage (lot 10/16).
// @rbw-bounds Découpé depuis server/storage.ts ; préserve les signatures IStorage.
// @rbw-memory project:komuno
import {
  DatabaseError,
  type EmailConfig,
  type InsertEmailConfig,
  type LoanItem,
  NotFoundError,
  type Result,
  type TrackingAlert,
  type TrackingMetric,
  emailConfig,
  loanItems,
  members,
  patrons,
  trackingAlerts,
  trackingMetrics,
} from "../../shared/schema";
import { db, runDbQuery } from "../db";
import { eq, desc, and, count, sql, or, type SQL } from "drizzle-orm";
import { logger } from "../lib/logger";
import { asError, errMsg } from "./storage-helpers";

export async function getAllLoanItems(options?: { page?: number; limit?: number; search?: string }) : Promise<Result<{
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

    // Construire les conditions
    const conditions: SQL[] = [];
    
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

    const whereClause = conditions.length > 0 ? and(...conditions) : undefined;

    // Compter le total
    const totalQuery = whereClause 
      ? db.select({ count: count() }).from(loanItems).where(whereClause)
      : db.select({ count: count() }).from(loanItems);
    
    const [totalResult] = await runDbQuery(
      async () => totalQuery,
      'quick'
    );
    const total = totalResult?.count || 0;

    // Récupérer les items
    const itemsQuery = whereClause
      ? db.select().from(loanItems).where(whereClause).orderBy(desc(loanItems.createdAt)).limit(limit).offset(offset)
      : db.select().from(loanItems).orderBy(desc(loanItems.createdAt)).limit(limit).offset(offset);
    
    const items = await runDbQuery(
      async () => itemsQuery,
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
    
    logger.error('Error fetching all loan items', { error: errorMessage, stack: errorObj.stack, options });
    return { 
      success: false, 
      error: new DatabaseError(`Erreur lors de la récupération des fiches prêt: ${errorMessage}`) 
    };
  }
}

export async function getEmailConfig() : Promise<Result<EmailConfig | null>> {
  try {
    // Utiliser runDbQuery avec profil 'quick' - timeout 2s, pas de retry (requête simple)
    const [config] = await runDbQuery(
      async () => db.select().from(emailConfig).limit(1),
      'quick'
    );
    return { success: true, data: config || null };
  } catch (error) {
    return { success: false, error: new DatabaseError(`Erreur lors de la récupération de la configuration email: ${errMsg(error)}`) };
  }
}

export async function updateEmailConfig(config: InsertEmailConfig, updatedBy: string) : Promise<Result<EmailConfig>> {
  try {
    const result = await db.transaction(async (tx) => {
      // Check if config exists
      const [existing] = await tx.select().from(emailConfig).limit(1);
      
      if (existing) {
        // Update existing config
        const [updated] = await tx
          .update(emailConfig)
          .set({
            ...config,
            updatedBy,
            updatedAt: new Date()
          })
          .where(eq(emailConfig.id, existing.id))
          .returning();
        if (!updated) {
          throw new DatabaseError("Erreur lors de la mise à jour de la configuration email");
        }
        return updated;
      } else {
        // Insert new config
        const [inserted] = await tx
          .insert(emailConfig)
          .values({
            ...config,
            updatedBy
          })
          .returning();
        if (!inserted) {
          throw new DatabaseError("Erreur lors de l'insertion de la configuration email");
        }
        return inserted;
      }
    });

    return { success: true, data: result };
  } catch (error) {
    return { success: false, error: new DatabaseError(`Erreur lors de la mise à jour de la configuration email: ${errMsg(error)}`) };
  }
}

export async function createTrackingMetric(metric: { entityType: 'member' | 'patron'; entityId: string; entityEmail: string; metricType: 'status_change' | 'engagement' | 'contact' | 'conversion' | 'activity'; metricValue?: number; metricData?: string; description?: string; recordedBy?: string }) : Promise<Result<TrackingMetric>> {
  try {
    const [newMetric] = await db.insert(trackingMetrics).values({
      entityType: metric.entityType,
      entityId: metric.entityId,
      entityEmail: metric.entityEmail,
      metricType: metric.metricType,
      metricValue: metric.metricValue ?? null,
      metricData: metric.metricData ?? null,
      description: metric.description ?? null,
      recordedBy: metric.recordedBy ?? null,
      recordedAt: new Date(),
    }).returning();
    if (!newMetric) {
      return { success: false, error: new DatabaseError("Erreur lors de la création de la métrique: ligne non retournée") };
    }
    return { success: true, data: newMetric };
  } catch (error) {
    return { success: false, error: new DatabaseError(`Erreur lors de la création de la métrique: ${errMsg(error)}`) };
  }
}

export async function getTrackingMetrics(options?: { entityType?: 'member' | 'patron'; entityId?: string; entityEmail?: string; metricType?: string; startDate?: Date; endDate?: Date; limit?: number }) : Promise<Result<TrackingMetric[]>> {
  try {
    const conditions: SQL[] = [];
    
    if (options?.entityType) {
      conditions.push(eq(trackingMetrics.entityType, options.entityType));
    }
    if (options?.entityId) {
      conditions.push(eq(trackingMetrics.entityId, options.entityId));
    }
    if (options?.entityEmail) {
      conditions.push(eq(trackingMetrics.entityEmail, options.entityEmail));
    }
    if (options?.metricType) {
      conditions.push(eq(trackingMetrics.metricType, options.metricType));
    }
    if (options?.startDate) {
      conditions.push(sql`${trackingMetrics.recordedAt} >= ${options.startDate}`);
    }
    if (options?.endDate) {
      conditions.push(sql`${trackingMetrics.recordedAt} <= ${options.endDate}`);
    }
    
    let query = db.select().from(trackingMetrics).$dynamic();
    
    if (conditions.length > 0) {
      query = query.where(and(...conditions));
    }
    
    query = query.orderBy(desc(trackingMetrics.recordedAt));
    
    if (options?.limit) {
      query = query.limit(options.limit);
    }
    
    const results = await query;
    return { success: true, data: results };
  } catch (error) {
    return { success: false, error: new DatabaseError(`Erreur lors de la récupération des métriques: ${errMsg(error)}`) };
  }
}

export async function getTrackingDashboard() : Promise<Result<{
  members: { total: number; proposed: number; active: number; highPotential: number; stale: number };
  patrons: { total: number; proposed: number; active: number; highPotential: number; stale: number };
  recentActivity: unknown[];
  conversionRate: { members: number; patrons: number };
  engagementTrends: { date: string; members: number; patrons: number }[];
}>> {
  try {
    // Statistiques membres
    const allMembers = await db.select().from(members);
    const membersProposed = allMembers.filter(m => m.status === 'proposed');
    const membersActive = allMembers.filter(m => m.status === 'active');
    const membersHighPotential = allMembers.filter(m => m.engagementScore >= 20);
    const staleDate = new Date();
    staleDate.setDate(staleDate.getDate() - 90); // 90 jours sans activité
    const membersStale = allMembers.filter(m => 
      m.lastActivityAt && new Date(m.lastActivityAt) < staleDate
    );

    // Statistiques mécènes
    const allPatrons = await db.select().from(patrons);
    const patronsProposed = allPatrons.filter(p => p.status === 'proposed');
    const patronsActive = allPatrons.filter(p => p.status === 'active');
    
    // Mécènes à haut potentiel : proposés récemment (moins de 30 jours)
    const thirtyDaysAgo = new Date();
    thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);
    const patronsHighPotential = allPatrons.filter(p => {
      if (p.status !== 'proposed') return false;
      const createdAt = p.createdAt ? new Date(p.createdAt) : null;
      return createdAt && createdAt >= thirtyDaysAgo;
    });
    
    const patronsStale = allPatrons.filter(p => {
      const lastUpdate = p.updatedAt;
      return lastUpdate && new Date(lastUpdate) < staleDate;
    });

    // Activité récente (30 derniers jours) - réutiliser thirtyDaysAgo déjà défini
    const recentMetrics = await db.select()
      .from(trackingMetrics)
      .where(sql`${trackingMetrics.recordedAt} >= ${thirtyDaysAgo}`)
      .orderBy(desc(trackingMetrics.recordedAt))
      .limit(20);

    // Taux de conversion (proposed -> active)
    // Calcul basé sur les membres/mécènes qui étaient "proposed" et sont maintenant "active"
    // On considère qu'un membre/mécène a été converti s'il est actif et avait été proposé initialement
    // Pour simplifier, on calcule : (actifs qui étaient proposés) / (total proposés + actifs qui étaient proposés)
    const membersConverted = allMembers.filter(m => {
      // Un membre converti est un membre actif qui a été proposé initialement
      // On peut le détecter par la présence de métriques de conversion ou par firstSeenAt
      return m.status === 'active' && m.firstSeenAt;
    }).length;
    
    const membersConversionRate = (membersProposed.length + membersConverted) > 0 
      ? (membersConverted / (membersProposed.length + membersConverted)) * 100 
      : 0;

    const patronsConverted = allPatrons.filter(p => {
      // Un mécène converti est un mécène actif qui a été créé (initialement proposé)
      return p.status === 'active' && p.createdAt;
    }).length;
    
    const patronsConversionRate = (patronsProposed.length + patronsConverted) > 0 
      ? (patronsConverted / (patronsProposed.length + patronsConverted)) * 100 
      : 0;

    // Tendances d'engagement (7 derniers jours)
    const sevenDaysAgo = new Date();
    sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);
    const engagementTrends: { date: string; members: number; patrons: number }[] = [];
    for (let i = 6; i >= 0; i--) {
      const date = new Date();
      date.setDate(date.getDate() - i);
      const dateStr = date.toISOString().split('T')[0] ?? '';
      const dayStart = new Date(dateStr);
      const dayEnd = new Date(dateStr);
      dayEnd.setHours(23, 59, 59, 999);
      
      const dayMetrics = await db.select()
        .from(trackingMetrics)
        .where(and(
          sql`${trackingMetrics.recordedAt} >= ${dayStart}`,
          sql`${trackingMetrics.recordedAt} <= ${dayEnd}`
        ));
      
      const membersCount = dayMetrics.filter(m => m.entityType === 'member').length;
      const patronsCount = dayMetrics.filter(m => m.entityType === 'patron').length;
      
      engagementTrends.push({
        date: dateStr,
        members: membersCount,
        patrons: patronsCount,
      });
    }

    return {
      success: true,
      data: {
        members: {
          total: allMembers.length,
          proposed: membersProposed.length,
          active: membersActive.length,
          highPotential: membersHighPotential.length,
          stale: membersStale.length,
        },
        patrons: {
          total: allPatrons.length,
          proposed: patronsProposed.length,
          active: patronsActive.length,
          highPotential: patronsHighPotential.length,
          stale: patronsStale.length,
        },
        recentActivity: recentMetrics,
        conversionRate: {
          members: Math.round(membersConversionRate * 100) / 100,
          patrons: Math.round(patronsConversionRate * 100) / 100,
        },
        engagementTrends,
      },
    };
  } catch (error) {
    return { success: false, error: new DatabaseError(`Erreur lors de la récupération du dashboard: ${errMsg(error)}`) };
  }
}

export async function createTrackingAlert(alert: { entityType: 'member' | 'patron'; entityId: string; entityEmail: string; alertType: 'stale' | 'high_potential' | 'needs_followup' | 'conversion_opportunity'; severity?: 'low' | 'medium' | 'high' | 'critical'; title: string; message: string; createdBy?: string; expiresAt?: Date }) : Promise<Result<TrackingAlert>> {
  try {
    const [newAlert] = await db.insert(trackingAlerts).values({
      entityType: alert.entityType,
      entityId: alert.entityId,
      entityEmail: alert.entityEmail,
      alertType: alert.alertType,
      severity: alert.severity || 'medium',
      title: alert.title,
      message: alert.message,
      createdBy: alert.createdBy ?? null,
      expiresAt: alert.expiresAt ?? null,
      isRead: false,
      isResolved: false,
      createdAt: new Date(),
    }).returning();
    if (!newAlert) {
      return { success: false, error: new DatabaseError("Erreur lors de la création de l'alerte: ligne non retournée") };
    }
    return { success: true, data: newAlert };
  } catch (error) {
    return { success: false, error: new DatabaseError(`Erreur lors de la création de l'alerte: ${errMsg(error)}`) };
  }
}

export async function getTrackingAlerts(options?: { entityType?: 'member' | 'patron'; entityId?: string; isRead?: boolean; isResolved?: boolean; severity?: string; limit?: number }) : Promise<Result<TrackingAlert[]>> {
  try {
    const conditions: SQL[] = [];
    
    if (options?.entityType) {
      conditions.push(eq(trackingAlerts.entityType, options.entityType));
    }
    if (options?.entityId) {
      conditions.push(eq(trackingAlerts.entityId, options.entityId));
    }
    if (options?.isRead !== undefined) {
      conditions.push(eq(trackingAlerts.isRead, options.isRead));
    }
    if (options?.isResolved !== undefined) {
      conditions.push(eq(trackingAlerts.isResolved, options.isResolved));
    }
    if (options?.severity) {
      conditions.push(eq(trackingAlerts.severity, options.severity));
    }
    
    let query = db.select().from(trackingAlerts).$dynamic();
    
    if (conditions.length > 0) {
      query = query.where(and(...conditions));
    }
    
    query = query.orderBy(desc(trackingAlerts.createdAt));
    
    if (options?.limit) {
      query = query.limit(options.limit);
    }
    
    const results = await query;
    return { success: true, data: results };
  } catch (error) {
    return { success: false, error: new DatabaseError(`Erreur lors de la récupération des alertes: ${errMsg(error)}`) };
  }
}

export async function updateTrackingAlert(alertId: string, data: { isRead?: boolean; isResolved?: boolean; resolvedBy?: string }) : Promise<Result<TrackingAlert>> {
  try {
    const updateData: Partial<typeof trackingAlerts.$inferInsert> = {};
    if (data.isRead !== undefined) updateData.isRead = data.isRead;
    if (data.isResolved !== undefined) {
      updateData.isResolved = data.isResolved;
      if (data.isResolved && data.resolvedBy) {
        updateData.resolvedBy = data.resolvedBy;
        updateData.resolvedAt = new Date();
      }
    }
    
    const [updated] = await db.update(trackingAlerts)
      .set(updateData)
      .where(eq(trackingAlerts.id, alertId))
      .returning();
    
    if (!updated) {
      return { success: false, error: new NotFoundError('Alerte non trouvée') };
    }
    
    return { success: true, data: updated };
  } catch (error) {
    return { success: false, error: new DatabaseError(`Erreur lors de la mise à jour de l'alerte: ${errMsg(error)}`) };
  }
}
