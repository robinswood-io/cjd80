import { beforeEach, describe, expect, it } from 'bun:test';
import { createIsolatedRequire, hasObjectKeys } from '../../utils/bun-test-compat';

type SchemaModule = typeof import('../../../shared/schema');

const cjsRequire = createIsolatedRequire(import.meta.url);
const schemaModulePath = cjsRequire.resolve('../../../shared/schema.ts');

function loadSchemaModule(): SchemaModule {
  delete cjsRequire.cache[schemaModulePath];
  const loaded = cjsRequire(schemaModulePath);
  if (!hasObjectKeys<SchemaModule>(loaded, ['users', 'ideas'])) {
    throw new Error('Failed to load shared/schema module');
  }
  return loaded;
}

describe('shared/schema.js iteration 119', () => {
  let schema: SchemaModule;

  beforeEach(() => {
    schema = loadSchemaModule();
  });

  it('covers updateIdeaPatronProposalSchema comments transform and default status parsing', () => {
    const proposalUpdate = schema.updateIdeaPatronProposalSchema.safeParse({
      status: 'contacted',
      comments: 'Suivi <effectué>',
    });

    expect(proposalUpdate.success).toBe(true);
    if (proposalUpdate.success) {
      expect(proposalUpdate.data.comments).toBe('Suivi effectué');
    }

    const sponsorshipDefault = schema.insertEventSponsorshipSchema.safeParse({
      eventId: '55555555-5555-4555-8555-555555555555',
      patronId: '66666666-6666-4666-8666-666666666666',
      level: 'gold',
      amount: 10000,
      proposedByAdminEmail: 'events-admin@example.com',
    });

    expect(sponsorshipDefault.success).toBe(true);
    if (sponsorshipDefault.success) {
      expect(sponsorshipDefault.data.status).toBe('proposed');
      expect(sponsorshipDefault.data.isPubliclyVisible).toBe(true);
      expect(sponsorshipDefault.data.confirmedAt).toBeUndefined();
    }
  });
});
