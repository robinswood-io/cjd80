import { readFileSync } from 'fs';
import { z } from 'zod';
import type { FirebaseData } from './firebase-import';

const firebaseAdminRecordSchema = z.object({
  email: z.string(),
  addedBy: z.string().optional(),
  createdAt: z.string().default(''),
});

const firebaseIdeaRecordSchema = z.object({
  title: z.string(),
  description: z.string().optional(),
  proposedBy: z.string(),
  proposedByEmail: z.string(),
  status: z.string().default('pending'),
  votes: z.number().optional(),
  createdAt: z.string().default(''),
  updatedAt: z.string().optional(),
  updatedBy: z.string().optional(),
  deadline: z.string().optional(),
  helloAssoLink: z.string().optional(),
});

const firebaseVoteRecordSchema = z.object({
  ideaId: z.string(),
  voterName: z.string(),
  voterEmail: z.string(),
  timestamp: z.string().default(''),
});

const firebaseInscriptionRecordSchema = z.object({
  eventId: z.string().optional(),
  ideaId: z.string().optional(),
  name: z.string(),
  email: z.string(),
  timestamp: z.string().optional(),
  createdAt: z.string().optional(),
});

function parseFirebaseDump(filePath: string): FirebaseData {
  console.log(`📄 Lecture du fichier: ${filePath}`);
  const content = readFileSync(filePath, 'utf-8');
  const lines = content.split('\n');

  const result: FirebaseData = {
    admins: [],
    ideas: [],
    votes: [],
    inscriptions: [],
  };

  let processedLines = 0;

  for (const line of lines) {
    const trimmedLine = line.trim();
    if (trimmedLine.includes('CREATE TABLE IF NOT EXISTS `admins`')) {
      console.log('📋 Table détectée: admins');
      continue;
    }
    if (trimmedLine.includes('CREATE TABLE IF NOT EXISTS `ideas`')) {
      console.log('📋 Table détectée: ideas');
      continue;
    }
    if (trimmedLine.includes('CREATE TABLE IF NOT EXISTS `votes`')) {
      console.log('📋 Table détectée: votes');
      continue;
    }
    if (trimmedLine.includes('CREATE TABLE IF NOT EXISTS `inscriptions`')) {
      console.log('📋 Table détectée: inscriptions');
      continue;
    }

    if (!trimmedLine.startsWith('INSERT INTO')) continue;

    try {
      let tableFromInsert = '';
      if (trimmedLine.includes('INSERT INTO `admins`')) tableFromInsert = 'admins';
      else if (trimmedLine.includes('INSERT INTO `ideas`')) tableFromInsert = 'ideas';
      else if (trimmedLine.includes('INSERT INTO `votes`')) tableFromInsert = 'votes';
      else if (trimmedLine.includes('INSERT INTO `inscriptions`')) tableFromInsert = 'inscriptions';

      const parsed = parseInsertStatement(trimmedLine);
      if (!parsed || !tableFromInsert) continue;

      if (tableFromInsert === 'admins') {
        result.admins.push({ id: parsed.id, data: firebaseAdminRecordSchema.parse(parsed.data) });
      } else if (tableFromInsert === 'ideas') {
        result.ideas.push({ id: parsed.id, data: firebaseIdeaRecordSchema.parse(parsed.data) });
      } else if (tableFromInsert === 'votes') {
        result.votes.push({ id: parsed.id, data: firebaseVoteRecordSchema.parse(parsed.data) });
      } else if (tableFromInsert === 'inscriptions') {
        result.inscriptions.push({ id: parsed.id, data: firebaseInscriptionRecordSchema.parse(parsed.data) });
      }
      processedLines++;
    } catch (error) {
      console.warn(`⚠️  Erreur parsing ligne: ${trimmedLine.slice(0, 100)}...`);
      console.warn('   Erreur:', error);
    }
  }

  console.log(`✅ Parsing terminé: ${processedLines} lignes traitées`);
  console.log(`📊 Résultats:`);
  console.log(`   Admins: ${result.admins.length}`);
  console.log(`   Idées: ${result.ideas.length}`);
  console.log(`   Votes: ${result.votes.length}`);
  console.log(`   Inscriptions: ${result.inscriptions.length}`);
  return result;
}

function parseInsertStatement(line: string): { id: string; data: unknown } | null {
  const valuesMatch = line.match(/VALUES\s*\((.*)\);?$/);
  const valuesStr = valuesMatch?.[1];
  if (!valuesStr) return null;

  const values = parseValues(valuesStr);
  const id = values[1];
  const dataStr = values[3];
  if (values.length < 4 || !id || !dataStr) return null;

  try {
    const cleanedDataStr = dataStr
      .replace(/\\n/g, '\\n')
      .replace(/\\"/g, '\\"')
      .replace(/\\\\/g, '\\\\')
      .replace(/''/g, "'");
    const data: unknown = JSON.parse(cleanedDataStr);
    return { id, data };
  } catch (error) {
    try {
      console.warn(`⚠️  Tentative de parsing alternatif pour ${id}`);
      const data: unknown = JSON.parse(dataStr);
      console.log(`✅ Récupération réussie pour ${id}`);
      return { id, data };
    } catch {
      console.warn(`❌ Impossible de parser ${id}:`, error);
      console.warn(`   Données brutes: ${dataStr.slice(0, 200)}...`);
      return null;
    }
  }
}

function parseValues(valuesStr: string): string[] {
  const values: string[] = [];
  let current = '';
  let inQuotes = false;
  let escapeNext = false;
  let i = 0;

  while (i < valuesStr.length) {
    const char = valuesStr[i];
    if (char === undefined) break;

    if (escapeNext) {
      if (char === 'n') current += '\n';
      else if (char === 't') current += '\t';
      else if (char === 'r') current += '\r';
      else current += char;
      escapeNext = false;
    } else if (char === '\\') {
      escapeNext = true;
    } else if (char === "'") {
      if (inQuotes) {
        if (i + 1 < valuesStr.length && valuesStr[i + 1] === "'") {
          current += "'";
          i++;
        } else {
          inQuotes = false;
        }
      } else {
        inQuotes = true;
      }
    } else if (char === ',' && !inQuotes) {
      values.push(current.trim());
      current = '';
    } else {
      current += char;
    }
    i++;
  }

  if (current.trim()) values.push(current.trim());
  return values;
}

export const FirebaseDumpParser = {
  parseFirebaseDump,
};
