import { format } from 'date-fns';
import { getUnifiedStatus, type Member } from './members-types';

/**
 * Fonction helper pour exporter les membres en CSV
 * Génère un fichier CSV avec BOM UTF-8 et séparateur point-virgule
 */
export function exportToCSV(members: Member[]): void {
  if (!members || members.length === 0) {
    return;
  }

  const headers = [
    'Prénom',
    'Nom',
    'Email',
    'Entreprise',
    'Téléphone',
    'Fonction',
    'Rôle CJD',
    'Ville',
    'Date 1er contact',
    'Date RDV',
    'Statut',
    "Score d'engagement",
  ];

  const escapeCSV = (value: string | number | undefined | null): string => {
    if (value === null || value === undefined) {
      return '';
    }
    const stringValue = String(value);
    if (stringValue.includes('"') || stringValue.includes(';') || stringValue.includes('\n')) {
      return `"${stringValue.replace(/"/g, '""')}"`;
    }
    return stringValue;
  };

  const formatDateForCSV = (dateString: string | null | undefined): string => {
    if (!dateString) return '';
    try {
      return format(new Date(dateString), 'dd/MM/yyyy');
    } catch {
      return '';
    }
  };

  const rows = members.map((member) => [
    escapeCSV(member.firstName),
    escapeCSV(member.lastName),
    escapeCSV(member.email),
    escapeCSV(member.company),
    escapeCSV(member.phone),
    escapeCSV(member.role),
    escapeCSV(member.cjdRole),
    escapeCSV(member.city),
    formatDateForCSV(member.firstContactDate),
    formatDateForCSV(member.appointmentDate),
    escapeCSV(getUnifiedStatus(member)),
    escapeCSV(member.status === 'active' ? member.engagementScore : ''),
  ]);

  const csvContent = ['\uFEFF' + headers.join(';'), ...rows.map((row) => row.join(';'))].join(
    '\n',
  );

  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const link = document.createElement('a');
  const url = URL.createObjectURL(blob);

  const now = new Date();
  const dateStr = now.toISOString().split('T')[0];
  link.setAttribute('href', url);
  link.setAttribute('download', `membres-cjd-${dateStr}.csv`);
  link.style.visibility = 'hidden';

  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}
