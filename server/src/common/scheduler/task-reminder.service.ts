import { Injectable, Logger, Inject } from '@nestjs/common';
import { Cron } from '@nestjs/schedule';
import { ConfigService } from '@nestjs/config';
import { and, eq, inArray, lte, gte, isNotNull } from 'drizzle-orm';
import { DATABASE } from '../database/database.providers';
import type { DrizzleDb } from '../database/types';
import { memberTasks, members, admins } from '../../../../shared/schema';
import { EmailService } from '../email/email.service';

const HTML_ESCAPE_MAP: Record<string, string> = {
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#39;',
};

const escapeHtml = (value: string | number | null | undefined): string =>
  String(value ?? '').replace(/[&<>"']/g, (char) => HTML_ESCAPE_MAP[char] ?? char);

const safeAppBaseUrl = (rawUrl: string | undefined): string => {
  try {
    const parsed = new URL(rawUrl ?? 'https://repicardie.fr');
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
      return 'https://repicardie.fr';
    }
    return parsed.origin + parsed.pathname.replace(/\/+$/, '');
  } catch {
    return 'https://repicardie.fr';
  }
};

interface TaskRow {
  id: string;
  memberEmail: string;
  memberFirstName: string | null;
  memberLastName: string | null;
  title: string;
  taskType: string;
  dueDate: Date | null;
  assignedTo: string | null;
}

interface GroupedTask {
  email: string;
  tasks: TaskRow[];
}

@Injectable()
export class TaskReminderService {
  private readonly logger = new Logger(TaskReminderService.name);

  constructor(
    @Inject(DATABASE) private readonly db: DrizzleDb,
    private readonly emailService: EmailService,
    private readonly config: ConfigService,
  ) {}

  /**
   * Cron quotidien à 9h00 (Europe/Paris) — envoie les rappels des tâches dues ce jour
   */
  @Cron('0 9 * * *', { timeZone: 'Europe/Paris' })
  async sendDailyReminders(): Promise<void> {
    this.logger.log('Démarrage du rappel quotidien des tâches dues');
    await this.triggerManually();
  }

  /**
   * Point d'entrée commun pour le cron et le déclenchement manuel
   */
  async triggerManually(): Promise<{ tasksFound: number }> {
    // Rappels uniquement pour les tâches dues AUJOURD'HUI (pas les retards antérieurs)
    const startOfToday = new Date();
    startOfToday.setHours(0, 0, 0, 0);
    const endOfToday = new Date();
    endOfToday.setHours(23, 59, 59, 999);

    let dueTasks: TaskRow[];

    try {
      const rows = await this.db
        .select({
          id: memberTasks.id,
          memberEmail: memberTasks.memberEmail,
          memberFirstName: members.firstName,
          memberLastName: members.lastName,
          title: memberTasks.title,
          taskType: memberTasks.taskType,
          dueDate: memberTasks.dueDate,
          assignedTo: memberTasks.assignedTo,
        })
        .from(memberTasks)
        .leftJoin(members, eq(memberTasks.memberEmail, members.email))
        .where(
          and(
            inArray(memberTasks.status, ['todo', 'in_progress']),
            isNotNull(memberTasks.dueDate),
            gte(memberTasks.dueDate, startOfToday),
            lte(memberTasks.dueDate, endOfToday),
          ),
        );

      dueTasks = rows;
    } catch (err) {
      this.logger.error('Erreur lors de la récupération des tâches dues', err);
      return { tasksFound: 0 };
    }

    if (dueTasks.length === 0) {
      this.logger.log('Aucune tâche due trouvée — aucun email envoyé');
      return { tasksFound: 0 };
    }

    this.logger.log(`${dueTasks.length} tâche(s) due(s) trouvée(s)`);

    // Résoudre les notification emails des admins assignés
    const assignedEmails = [...new Set(dueTasks.map(t => t.assignedTo).filter((email): email is string => Boolean(email)))];
    const adminRows = assignedEmails.length > 0
      ? await this.db.select({ email: admins.email, notificationEmail: admins.notificationEmail })
          .from(admins)
          .where(inArray(admins.email, assignedEmails))
      : [];
    const notificationEmailMap = new Map<string, string>(
      adminRows.map(a => [a.email, a.notificationEmail ?? a.email])
    );

    // Grouper les tâches par email de notification (fallback sur assignedTo)
    const grouped = new Map<string, TaskRow[]>();

    for (const task of dueTasks) {
      const assignee = task.assignedTo;
      if (!assignee) {
        // Tâche sans responsable assigné — ignorée pour l'envoi email
        continue;
      }
      const recipient = notificationEmailMap.get(assignee) ?? assignee;
      const existing = grouped.get(recipient) ?? [];
      existing.push(task);
      grouped.set(recipient, existing);
    }

    const groups: GroupedTask[] = Array.from(grouped.entries()).map(([email, tasks]) => ({
      email,
      tasks,
    }));

    let emailsSent = 0;

    for (const group of groups) {
      try {
        await this.sendReminderEmail(group);
        emailsSent++;
      } catch (err) {
        this.logger.error(`Erreur envoi email à ${group.email}`, err);
      }
    }

    this.logger.log(`Rappels envoyés: ${emailsSent} email(s) pour ${dueTasks.length} tâche(s)`);
    return { tasksFound: dueTasks.length };
  }

  private async sendReminderEmail(group: GroupedTask): Promise<void> {
    const { email, tasks } = group;
    const count = tasks.length;
    const appUrl = safeAppBaseUrl(this.config.get<string>('APP_URL'));
    const tasksUrl = escapeHtml(`${appUrl}/admin/members/tasks`);

    const typeLabels: Record<string, string> = {
      call: 'Appel',
      email: 'Email',
      meeting: 'Réunion',
      custom: 'Personnalisé',
    };

    const rows = tasks
      .map((task) => {
        const memberName =
          task.memberFirstName && task.memberLastName
            ? `${task.memberFirstName} ${task.memberLastName}`
            : task.memberEmail;

        const dueLabel = task.dueDate
          ? new Date(task.dueDate).toLocaleDateString('fr-FR', {
              day: '2-digit',
              month: '2-digit',
              year: 'numeric',
            })
          : '—';

        const typeLabel = typeLabels[task.taskType] ?? task.taskType;

        return `<tr>
          <td style="padding: 8px; border: 1px solid #e2e8f0;">${escapeHtml(memberName)}</td>
          <td style="padding: 8px; border: 1px solid #e2e8f0;">${escapeHtml(task.title)}</td>
          <td style="padding: 8px; border: 1px solid #e2e8f0;">${escapeHtml(typeLabel)}</td>
          <td style="padding: 8px; border: 1px solid #e2e8f0;">${escapeHtml(dueLabel)}</td>
        </tr>`;
      })
      .join('\n');

    const html = `<div style="font-family: sans-serif; max-width: 600px; margin: 0 auto;">
  <h2 style="color: #1e40af;">Rappel de tâches du jour</h2>
  <p>Bonjour,</p>
  <p>Vous avez <strong>${count} tâche(s)</strong> à traiter aujourd'hui :</p>
  <table style="width:100%; border-collapse: collapse;">
    <thead>
      <tr style="background: #f1f5f9;">
        <th style="padding: 8px; text-align: left; border: 1px solid #e2e8f0;">Prospect / Membre</th>
        <th style="padding: 8px; text-align: left; border: 1px solid #e2e8f0;">Tâche</th>
        <th style="padding: 8px; text-align: left; border: 1px solid #e2e8f0;">Type</th>
        <th style="padding: 8px; text-align: left; border: 1px solid #e2e8f0;">Échéance</th>
      </tr>
    </thead>
    <tbody>
      ${rows}
    </tbody>
  </table>
  <p style="margin-top: 20px;">
    <a href="${tasksUrl}" style="background: #1e40af; color: white; padding: 10px 20px; text-decoration: none; border-radius: 6px;">
      Voir mes tâches →
    </a>
  </p>
</div>`;

    await this.emailService.sendMail({
      to: email,
      subject: `[Komuno CJD80] ${count} tâche(s) en attente`,
      html,
    });
  }
}
