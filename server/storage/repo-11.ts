// @rbw-module komuno:server/storage/repo-11
// @rbw-role Sous-module repository DatabaseStorage (lot 11/16).
// @rbw-bounds Découpé depuis server/storage.ts ; préserve les signatures IStorage.
// @rbw-memory project:komuno
import {
  DatabaseError,
  type Result,
  eventSponsorships,
  events,
  ideas,
  inscriptions,
  memberActivities,
  memberSubscriptions,
  members,
  patrons,
  trackingAlerts,
  trackingMetrics,
  votes,
} from "../../shared/schema";
import { db } from "../db";
import { eq, and, count, sql } from "drizzle-orm";
import { logger } from "../lib/logger";
import { errMsg } from "./storage-helpers";

export async function generateTrackingAlerts() : Promise<Result<{ created: number; errors: number }>> {
  try {
    let created = 0;
    let errors = 0;
    
    // Détecter les membres/mécènes "stale" (inactifs depuis 90 jours)
    const staleDate = new Date();
    staleDate.setDate(staleDate.getDate() - 90);
    
    const staleMembers = await db.select()
      .from(members)
      .where(and(
        eq(members.status, 'active'),
        sql`${members.lastActivityAt} < ${staleDate}`
      ));
    
    for (const member of staleMembers) {
      try {
        // Vérifier si une alerte existe déjà
        const existingAlerts = await db.select()
          .from(trackingAlerts)
          .where(and(
            eq(trackingAlerts.entityType, 'member'),
            eq(trackingAlerts.entityId, member.id),
            eq(trackingAlerts.alertType, 'stale'),
            eq(trackingAlerts.isResolved, false)
          ));
        
        if (existingAlerts.length === 0) {
          await db.insert(trackingAlerts).values({
            entityType: 'member',
            entityId: member.id,
            entityEmail: member.email,
            alertType: 'stale',
            severity: 'medium',
            title: `Membre inactif depuis 90 jours`,
            message: `${member.firstName} ${member.lastName} n'a pas eu d'activité depuis 90 jours.`,
            isRead: false,
            isResolved: false,
            createdAt: new Date(),
          });
          created++;
        }
      } catch (error) {
        errors++;
        logger.error('Error creating stale alert for member', { memberId: member.id, error });
      }
    }
    
    // Détecter les mécènes "stale"
    const stalePatrons = await db.select()
      .from(patrons)
      .where(and(
        eq(patrons.status, 'active'),
        sql`${patrons.updatedAt} < ${staleDate}`
      ));
    
    for (const patron of stalePatrons) {
      try {
        const existingAlerts = await db.select()
          .from(trackingAlerts)
          .where(and(
            eq(trackingAlerts.entityType, 'patron'),
            eq(trackingAlerts.entityId, patron.id),
            eq(trackingAlerts.alertType, 'stale'),
            eq(trackingAlerts.isResolved, false)
          ));
        
        if (existingAlerts.length === 0) {
          await db.insert(trackingAlerts).values({
            entityType: 'patron',
            entityId: patron.id,
            entityEmail: patron.email,
            alertType: 'stale',
            severity: 'medium',
            title: `Mécène inactif depuis 90 jours`,
            message: `${patron.firstName} ${patron.lastName} n'a pas été contacté depuis 90 jours.`,
            isRead: false,
            isResolved: false,
            createdAt: new Date(),
          });
          created++;
        }
      } catch (error) {
        errors++;
        logger.error('Error creating stale alert for patron', { patronId: patron.id, error });
      }
    }
    
    // Détecter les membres "high potential"
    const highPotentialMembers = await db.select()
      .from(members)
      .where(and(
        eq(members.status, 'proposed'),
        sql`${members.engagementScore} >= 15`
      ));
    
    for (const member of highPotentialMembers) {
      try {
        const existingAlerts = await db.select()
          .from(trackingAlerts)
          .where(and(
            eq(trackingAlerts.entityType, 'member'),
            eq(trackingAlerts.entityId, member.id),
            eq(trackingAlerts.alertType, 'high_potential'),
            eq(trackingAlerts.isResolved, false)
          ));
        
        if (existingAlerts.length === 0) {
          await db.insert(trackingAlerts).values({
            entityType: 'member',
            entityId: member.id,
            entityEmail: member.email,
            alertType: 'high_potential',
            severity: 'high',
            title: `Membre potentiel à fort engagement`,
            message: `${member.firstName} ${member.lastName} a un score d'engagement élevé (${member.engagementScore}).`,
            isRead: false,
            isResolved: false,
            createdAt: new Date(),
          });
          created++;
        }
      } catch (error) {
        errors++;
        logger.error('Error creating high potential alert for member', { memberId: member.id, error });
      }
    }
    
    // Détecter les mécènes "high potential" (proposés avec activité récente)
    // Un mécène est considéré à haut potentiel s'il a été proposé récemment (moins de 30 jours)
    // et n'a pas encore été converti
    const thirtyDaysAgo = new Date();
    thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);
    
    const highPotentialPatrons = await db.select()
      .from(patrons)
      .where(and(
        eq(patrons.status, 'proposed'),
        sql`${patrons.createdAt} >= ${thirtyDaysAgo}`
      ));
    
    for (const patron of highPotentialPatrons) {
      try {
        // Vérifier s'il y a des métriques récentes pour ce mécène
        const recentMetrics = await db.select()
          .from(trackingMetrics)
          .where(and(
            eq(trackingMetrics.entityType, 'patron'),
            eq(trackingMetrics.entityId, patron.id),
            sql`${trackingMetrics.recordedAt} >= ${thirtyDaysAgo}`
          ))
          .limit(1);
        
        // Si le mécène a des métriques récentes ou a été créé récemment, c'est un haut potentiel
        if (recentMetrics.length > 0 || patron.createdAt >= thirtyDaysAgo) {
          const existingAlerts = await db.select()
            .from(trackingAlerts)
            .where(and(
              eq(trackingAlerts.entityType, 'patron'),
              eq(trackingAlerts.entityId, patron.id),
              eq(trackingAlerts.alertType, 'high_potential'),
              eq(trackingAlerts.isResolved, false)
            ));
          
          if (existingAlerts.length === 0) {
            await db.insert(trackingAlerts).values({
              entityType: 'patron',
              entityId: patron.id,
              entityEmail: patron.email,
              alertType: 'high_potential',
              severity: 'high',
              title: `Mécène potentiel récent`,
              message: `${patron.firstName} ${patron.lastName} a été proposé récemment et pourrait être un bon candidat pour conversion.`,
              isRead: false,
              isResolved: false,
              createdAt: new Date(),
            });
            created++;
          }
        }
      } catch (error) {
        errors++;
        logger.error('Error creating high potential alert for patron', { patronId: patron.id, error });
      }
    }
    
    return { success: true, data: { created, errors } };
  } catch (error) {
    return { success: false, error: new DatabaseError(`Erreur lors de la génération des alertes: ${errMsg(error)}`) };
  }
}

export async function getStats() : Promise<Result<{
  totalIdeas: number;
  totalVotes: number;
  upcomingEvents: number;
  totalInscriptions: number;
}>> {
  try {
    const [ideaCount] = await db.select({ count: count() }).from(ideas);
    const [voteCount] = await db.select({ count: count() }).from(votes);
    const [eventCount] = await db.select({ count: count() }).from(events);
    const [inscriptionCount] = await db.select({ count: count() }).from(inscriptions);

    const stats = {
      totalIdeas: ideaCount?.count ?? 0,
      totalVotes: voteCount?.count ?? 0,
      upcomingEvents: eventCount?.count ?? 0,
      totalInscriptions: inscriptionCount?.count ?? 0,
    };

    return { success: true, data: stats };
  } catch (error) {
    return { success: false, error: new DatabaseError(`Erreur lors de la récupération des statistiques: ${errMsg(error)}`) };
  }
}

export async function getFinancialKPIs() : Promise<Result<{
  subscriptions: {
    totalRevenue: number; // en centimes
    activeSubscriptions: number;
    totalSubscriptions: number;
    averageAmount: number; // en centimes
    monthlyRevenue: number; // en centimes (30 derniers jours)
  };
  sponsorships: {
    totalRevenue: number; // en centimes
    activeSponsorships: number;
    totalSponsorships: number;
    averageAmount: number; // en centimes
    byLevel: { level: string; count: number; totalAmount: number }[];
  };
  totalRevenue: number; // en centimes (souscriptions + sponsorings)
}>> {
  try {
    const now = new Date();
    const thirtyDaysAgo = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);

    // Souscriptions
    const allSubscriptions = await db.select({
      amountInCents: memberSubscriptions.amountInCents,
      startDate: memberSubscriptions.startDate,
      endDate: memberSubscriptions.endDate,
      createdAt: memberSubscriptions.createdAt,
    }).from(memberSubscriptions);
    const activeSubscriptions = allSubscriptions.filter(sub => {
      const start = new Date(sub.startDate);
      const end = new Date(sub.endDate);
      return start <= now && end >= now;
    });
    const monthlySubscriptions = allSubscriptions.filter(sub => {
      const created = new Date(sub.createdAt);
      return created >= thirtyDaysAgo;
    });

    const subscriptionsTotal = allSubscriptions.reduce((sum, sub) => sum + sub.amountInCents, 0);
    const monthlyRevenue = monthlySubscriptions.reduce((sum, sub) => sum + sub.amountInCents, 0);
    const averageSubscription = allSubscriptions.length > 0 
      ? Math.round(subscriptionsTotal / allSubscriptions.length) 
      : 0;

    // Sponsorings
    const allSponsorships = await db.select().from(eventSponsorships);
    const activeSponsorships = allSponsorships.filter(s => 
      s.status === 'confirmed' || s.status === 'completed'
    );
    const sponsorshipsTotal = allSponsorships.reduce((sum, s) => sum + s.amount, 0);
    const averageSponsorship = allSponsorships.length > 0 
      ? Math.round(sponsorshipsTotal / allSponsorships.length) 
      : 0;

    // Sponsorings par niveau
    const sponsorshipsByLevel = allSponsorships.reduce((acc, s) => {
      const level = s.level;
      const existing = acc.find(item => item.level === level);
      if (existing) {
        existing.count++;
        existing.totalAmount += s.amount;
      } else {
        acc.push({ level, count: 1, totalAmount: s.amount });
      }
      return acc;
    }, [] as { level: string; count: number; totalAmount: number }[]);

    return {
      success: true,
      data: {
        subscriptions: {
          totalRevenue: subscriptionsTotal,
          activeSubscriptions: activeSubscriptions.length,
          totalSubscriptions: allSubscriptions.length,
          averageAmount: averageSubscription,
          monthlyRevenue,
        },
        sponsorships: {
          totalRevenue: sponsorshipsTotal,
          activeSponsorships: activeSponsorships.length,
          totalSponsorships: allSponsorships.length,
          averageAmount: averageSponsorship,
          byLevel: sponsorshipsByLevel,
        },
        totalRevenue: subscriptionsTotal + sponsorshipsTotal,
      },
    };
  } catch (error) {
    return { success: false, error: new DatabaseError(`Erreur lors du calcul des KPIs financiers: ${errMsg(error)}`) };
  }
}

export async function getEngagementKPIs() : Promise<Result<{
  members: {
    total: number;
    active: number;
    averageScore: number;
    conversionRate: number; // proposed -> active
    retentionRate: number; // actifs sur 30j / total actifs
    churnRate: number; // inactifs > 90j / total actifs
  };
  patrons: {
    total: number;
    active: number;
    conversionRate: number;
  };
  activities: {
    total: number;
    averagePerMember: number;
    byType: { type: string; count: number }[];
  };
}>> {
  try {
    const now = new Date();
    const thirtyDaysAgo = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
    const ninetyDaysAgo = new Date(now.getTime() - 90 * 24 * 60 * 60 * 1000);

    // Membres
    const allMembers = await db.select().from(members);
    const activeMembers = allMembers.filter(m => m.status === 'active');
    const proposedMembers = allMembers.filter(m => m.status === 'proposed');
    const recentActiveMembers = activeMembers.filter(m => {
      const lastActivity = new Date(m.lastActivityAt);
      return lastActivity >= thirtyDaysAgo;
    });
    const staleMembers = activeMembers.filter(m => {
      const lastActivity = new Date(m.lastActivityAt);
      return lastActivity < ninetyDaysAgo;
    });

    const totalScore = allMembers.reduce((sum, m) => sum + m.engagementScore, 0);
    const averageScore = allMembers.length > 0 ? Math.round(totalScore / allMembers.length) : 0;
    const conversionRate = (proposedMembers.length + activeMembers.length) > 0
      ? Math.round((activeMembers.length / (proposedMembers.length + activeMembers.length)) * 100)
      : 0;
    const retentionRate = activeMembers.length > 0
      ? Math.round((recentActiveMembers.length / activeMembers.length) * 100)
      : 0;
    const churnRate = activeMembers.length > 0
      ? Math.round((staleMembers.length / activeMembers.length) * 100)
      : 0;

    // Mécènes
    const allPatrons = await db.select().from(patrons);
    const activePatrons = allPatrons.filter(p => p.status === 'active');
    const proposedPatrons = allPatrons.filter(p => p.status === 'proposed');
    const patronConversionRate = (proposedPatrons.length + activePatrons.length) > 0
      ? Math.round((activePatrons.length / (proposedPatrons.length + activePatrons.length)) * 100)
      : 0;

    // Activités
    const allActivities = await db.select().from(memberActivities);
    const activitiesByType = allActivities.reduce((acc, a) => {
      const type = a.activityType;
      const existing = acc.find(item => item.type === type);
      if (existing) {
        existing.count++;
      } else {
        acc.push({ type, count: 1 });
      }
      return acc;
    }, [] as { type: string; count: number }[]);

    const averageActivitiesPerMember = activeMembers.length > 0
      ? Math.round((allActivities.length / activeMembers.length) * 10) / 10
      : 0;

    return {
      success: true,
      data: {
        members: {
          total: allMembers.length,
          active: activeMembers.length,
          averageScore,
          conversionRate,
          retentionRate,
          churnRate,
        },
        patrons: {
          total: allPatrons.length,
          active: activePatrons.length,
          conversionRate: patronConversionRate,
        },
        activities: {
          total: allActivities.length,
          averagePerMember: averageActivitiesPerMember,
          byType: activitiesByType,
        },
      },
    };
  } catch (error) {
    return { success: false, error: new DatabaseError(`Erreur lors du calcul des KPIs d'engagement: ${errMsg(error)}`) };
  }
}
