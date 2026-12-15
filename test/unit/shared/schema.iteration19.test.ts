import { beforeEach, describe, expect, it } from 'bun:test';
import { createIsolatedRequire, expectArrayContaining, expectEqualUnknown, hasObjectKeys } from '../../utils/bun-test-compat';
import { getTableConfig } from 'drizzle-orm/pg-core';
import { createTableRelationsHelpers } from 'drizzle-orm/relations';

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

function executeRelationConfig(relation: object): Record<string, unknown> {
  const table: unknown = Reflect.get(relation, 'table');
  const configFn: unknown = Reflect.get(relation, 'config');
  if (typeof configFn !== 'function' || typeof table !== 'object' || table === null) {
    throw new Error('Expected relation with table and config');
  }
  const helpers: unknown = Reflect.apply(createTableRelationsHelpers, undefined, [table]);
  const raw: unknown = Reflect.apply(configFn, relation, [helpers]);
  if (typeof raw !== 'object' || raw === null) {
    return {};
  }
  const result: Record<string, unknown> = {};
  for (const key of Object.keys(raw)) {
    result[key] = Reflect.get(raw, key);
  }
  return result;
}

describe('shared/schema.js iteration 19 - remaining callback/function coverage', () => {
  let schema: SchemaModule;

  beforeEach(() => {
    schema = loadSchemaModule();
  });

  it('covers remaining pgTable callback functions for idea/event/push/dev/patron tables', () => {
    const ideasConfig = getTableConfig(schema.ideas);
    const eventsConfig = getTableConfig(schema.events);
    const loanItemsConfig = getTableConfig(schema.loanItems);
    const pushSubscriptionsConfig = getTableConfig(schema.pushSubscriptions);
    const developmentRequestsConfig = getTableConfig(schema.developmentRequests);
    const patronsConfig = getTableConfig(schema.patrons);
    const donationsConfig = getTableConfig(schema.patronDonations);
    const updatesConfig = getTableConfig(schema.patronUpdates);
    const proposalsConfig = getTableConfig(schema.ideaPatronProposals);

    expectEqualUnknown(
      ideasConfig.indexes.map((indexDef) => indexDef.config.name),
      expectArrayContaining([
        'ideas_status_idx',
        'ideas_email_idx',
        'ideas_featured_idx',
        'ideas_created_at_idx',
      ]),
    );

    expectEqualUnknown(
      eventsConfig.indexes.map((indexDef) => indexDef.config.name),
      expectArrayContaining(['events_status_idx', 'events_date_idx', 'events_status_date_idx']),
    );

    expectEqualUnknown(
      loanItemsConfig.indexes.map((indexDef) => indexDef.config.name),
      expectArrayContaining([
        'loan_items_status_idx',
        'loan_items_created_at_idx',
        'loan_items_title_search_idx',
        'loan_items_status_created_idx',
      ]),
    );

    expectEqualUnknown(
      pushSubscriptionsConfig.indexes.map((indexDef) => indexDef.config.name),
      expectArrayContaining(['push_subscriptions_endpoint_idx', 'push_subscriptions_email_idx']),
    );

    expectEqualUnknown(
      developmentRequestsConfig.indexes.map((indexDef) => indexDef.config.name),
      expectArrayContaining([
        'dev_requests_type_idx',
        'dev_requests_status_idx',
        'dev_requests_requested_by_idx',
        'dev_requests_github_issue_idx',
      ]),
    );

    expectEqualUnknown(
      patronsConfig.indexes.map((indexDef) => indexDef.config.name),
      expectArrayContaining([
        'patrons_email_idx',
        'patrons_created_by_idx',
        'patrons_created_at_idx',
        'patrons_referrer_id_idx',
      ]),
    );

    const patronReferrerFk = patronsConfig.foreignKeys[0]?.reference();
    expect(patronReferrerFk?.foreignTable).toBe(schema.members);
    expect(patronReferrerFk?.columns.map((column) => column.name)).toEqual(['referrer_id']);
    expect(patronReferrerFk?.foreignColumns.map((column) => column.name)).toEqual(['id']);

    expectEqualUnknown(
      donationsConfig.indexes.map((indexDef) => indexDef.config.name),
      expectArrayContaining(['patron_donations_patron_id_idx', 'patron_donations_donated_at_idx']),
    );
    const donationFk = donationsConfig.foreignKeys[0]?.reference();
    expect(donationFk?.foreignTable).toBe(schema.patrons);

    expectEqualUnknown(
      updatesConfig.indexes.map((indexDef) => indexDef.config.name),
      expectArrayContaining([
        'patron_updates_patron_id_idx',
        'patron_updates_type_idx',
        'patron_updates_date_idx',
        'patron_updates_created_at_idx',
      ]),
    );
    const updateFk = updatesConfig.foreignKeys[0]?.reference();
    expect(updateFk?.foreignTable).toBe(schema.patrons);

    expectEqualUnknown(
      proposalsConfig.uniqueConstraints.map((constraint) => constraint.getName()),
      expectArrayContaining(['idea_patron_proposals_idea_id_patron_id_unique']),
    );
    expectEqualUnknown(
      proposalsConfig.indexes.map((indexDef) => indexDef.config.name),
      expectArrayContaining([
        'idea_patron_proposals_idea_id_idx',
        'idea_patron_proposals_patron_id_idx',
        'idea_patron_proposals_status_idx',
      ]),
    );

    const proposalRefs = proposalsConfig.foreignKeys.map((foreignKey) => foreignKey.reference());
    expectEqualUnknown(
      proposalRefs.map((ref) => ref.foreignTable),
      expectArrayContaining([schema.ideas, schema.patrons]),
    );
  });

  it('executes relation config callbacks for idea/event/member/patron relation exports', () => {
    const coreRelations = [
      schema.ideasRelations,
      schema.votesRelations,
      schema.eventsRelations,
      schema.inscriptionsRelations,
      schema.unsubscriptionsRelations,
      schema.patronsRelations,
      schema.patronDonationsRelations,
      schema.patronUpdatesRelations,
      schema.ideaPatronProposalsRelations,
      schema.eventSponsorshipsRelations,
      schema.membersRelations,
      schema.memberActivitiesRelations,
      schema.memberSubscriptionsRelations,
    ];

    for (const relation of coreRelations) {
      const relationMap = executeRelationConfig(relation);
      expect(Object.keys(relationMap).length).toBeGreaterThan(0);
    }

    const eventRelationsMap = executeRelationConfig(schema.eventsRelations);
    expectEqualUnknown(
      Object.keys(eventRelationsMap),
      expectArrayContaining(['inscriptions', 'unsubscriptions', 'sponsorships']),
    );

    const ideaRelationsMap = executeRelationConfig(schema.ideasRelations);
    expectEqualUnknown(
      Object.keys(ideaRelationsMap),
      expectArrayContaining(['votes', 'patronProposals']),
    );

    const membersRelationsMap = executeRelationConfig(schema.membersRelations);
    expectEqualUnknown(
      Object.keys(membersRelationsMap),
      expectArrayContaining(['activities', 'subscriptions']),
    );
  });

  it('executes relation config callbacks for financial relation exports', () => {
    const financialRelations = [
      schema.financialCategoriesRelations,
      schema.financialBudgetsRelations,
      schema.financialExpensesRelations,
      schema.financialForecastsRelations,
    ];

    for (const relation of financialRelations) {
      const relationMap = executeRelationConfig(relation);
      expect(Object.keys(relationMap).length).toBeGreaterThan(0);
    }

    const categoryRelationMap = executeRelationConfig(schema.financialCategoriesRelations);
    expectEqualUnknown(
      Object.keys(categoryRelationMap),
      expectArrayContaining(['parent', 'children', 'budgets', 'expenses', 'forecasts']),
    );

    const expensesRelationMap = executeRelationConfig(schema.financialExpensesRelations);
    expectEqualUnknown(
      Object.keys(expensesRelationMap),
      expectArrayContaining(['category', 'budget']),
    );
  });

  it('covers remaining optional transform fallback branches on sponsorship and member tag schemas', () => {
    const sponsorshipWithUndefinedFields = schema.insertEventSponsorshipSchema.parse({
      eventId: '550e8400-e29b-41d4-a716-446655440000',
      patronId: '550e8400-e29b-41d4-a716-446655440001',
      level: 'gold',
      amount: 1200,
      benefits: '',
      logoUrl: undefined,
      websiteUrl: undefined,
      proposedByAdminEmail: 'admin@example.org',
    });

    expect(sponsorshipWithUndefinedFields.benefits).toBeUndefined();
    expect(sponsorshipWithUndefinedFields.logoUrl).toBeUndefined();
    expect(sponsorshipWithUndefinedFields.websiteUrl).toBeUndefined();

    const memberTagWithEmptyDescription = schema.insertMemberTagSchema.parse({
      name: 'Sponsor premium',
      color: '#3b82f6',
      description: '',
    });

    expect(memberTagWithEmptyDescription.description).toBeUndefined();

    const memberTagWithDescriptionText = schema.insertMemberTagSchema.parse({
      name: 'Sponsor actif',
      color: '#10b981',
      description: '  <Description tag>  ',
    });

    expect(memberTagWithDescriptionText.description).toBe('Description tag');
  });
});
