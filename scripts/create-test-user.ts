#!/usr/bin/env bun
/**
 * Script pour créer un utilisateur de test en production
 * Usage: bun scripts/create-test-user.ts
 */

import { db } from '../server/db';
import { admins } from '../shared/schema';
import * as bcrypt from 'bcrypt';
import { eq } from 'drizzle-orm';

const testPassword = process.env['TEST_USER_PASSWORD'];
if (!testPassword) {
  throw new Error('TEST_USER_PASSWORD requis pour exécuter scripts/create-test-user.ts');
}

const TEST_USER = {
  email: 'admin@test.cjd80.fr',
  password: testPassword,
  role: 'super_admin' as const,
  firstName: 'Admin',
  lastName: 'Test',
};

async function createTestUser() {
  try {
    console.log('🔐 Création utilisateur de test...');
    console.log(`Email: ${TEST_USER.email}`);
    console.log('Password: [défini via TEST_USER_PASSWORD]');
    console.log('');

    // Vérifier si l'utilisateur existe déjà
    const existing = await db
      .select()
      .from(admins)
      .where(eq(admins.email, TEST_USER.email))
      .limit(1);

    if (existing.length > 0) {
      console.log('⚠️  Utilisateur existant trouvé, mise à jour du mot de passe...');

      // Hash du nouveau mot de passe
      const hashedPassword = await bcrypt.hash(TEST_USER.password, 10);

      // Mise à jour
      await db
        .update(admins)
        .set({
          password: hashedPassword,
          status: 'active',
          isActive: true,
          role: TEST_USER.role,
          updatedAt: new Date(),
        })
        .where(eq(admins.email, TEST_USER.email));

      console.log('✅ Mot de passe mis à jour');
    } else {
      console.log('📝 Création du nouvel utilisateur...');

      // Hash du mot de passe
      const hashedPassword = await bcrypt.hash(TEST_USER.password, 10);

      // Insertion
      await db.insert(admins).values({
        email: TEST_USER.email,
        password: hashedPassword,
        role: TEST_USER.role,
        status: 'active',
        isActive: true,
        firstName: TEST_USER.firstName,
        lastName: TEST_USER.lastName,
        createdAt: new Date(),
        updatedAt: new Date(),
      });

      console.log('✅ Utilisateur créé');
    }

    console.log('');
    console.log('🎯 Credentials de test:');
    console.log(`   Email: ${TEST_USER.email}`);
    console.log('   Password: [défini via TEST_USER_PASSWORD]');
    console.log('');
    console.log('⚠️  IMPORTANT: Changez ce mot de passe en production!');

    process.exit(0);
  } catch (error) {
    console.error('❌ Erreur:', error);
    process.exit(1);
  }
}

void createTestUser();
