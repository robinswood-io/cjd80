import { vi } from 'bun:test';
import * as schema from '../../../../shared/schema';
import {
  createIsolatedRequire,
  createStubbedStorageService,
  loadIsolatedModule,
  patchMethod,
} from '../../../../test/utils/bun-test-compat';
import type { MembersService as MembersServiceType } from '../members.service';

export type MembersMockFn = ReturnType<typeof vi.fn>;

export type MembersStorageMocks = {
  proposeMember: MembersMockFn;
  createOrUpdateMember: MembersMockFn;
  createOwnershipHistoryEntry: MembersMockFn;
  assignMember: MembersMockFn;
  getMemberOwnershipHistory: MembersMockFn;
  getMembers: MembersMockFn;
  getMemberByEmail: MembersMockFn;
  getMemberActivities: MembersMockFn;
  getMemberDetails: MembersMockFn;
  updateMember: MembersMockFn;
  deleteMember: MembersMockFn;
  getSubscriptionsByMember: MembersMockFn;
  createSubscription: MembersMockFn;
  getAllTags: MembersMockFn;
  createTag: MembersMockFn;
  updateTag: MembersMockFn;
  deleteTag: MembersMockFn;
  getTagsByMember: MembersMockFn;
  assignTagToMember: MembersMockFn;
  removeTagFromMember: MembersMockFn;
  getTasksByMember: MembersMockFn;
  createTask: MembersMockFn;
  updateTask: MembersMockFn;
  deleteTask: MembersMockFn;
  getRelationsByMember: MembersMockFn;
  createRelation: MembersMockFn;
  deleteRelation: MembersMockFn;
  getAllRelations: MembersMockFn;
  getAllTasks: MembersMockFn;
  createTrackingMetric: MembersMockFn;
  getMemberContacts: MembersMockFn;
  createMemberContact: MembersMockFn;
  updateMemberContact: MembersMockFn;
  deleteMemberContact: MembersMockFn;
};

export interface MembersDbMock {
  select: MembersMockFn;
  insert: MembersMockFn;
  update: MembersMockFn;
  delete: MembersMockFn;
}

export interface MembersLoggerMock {
  info: MembersMockFn;
  warn: MembersMockFn;
  error: MembersMockFn;
  debug: MembersMockFn;
}

const cjsRequire = createIsolatedRequire(import.meta.url);

export function createMembersServiceHarness(): {
  service: MembersServiceType;
  storageMocks: MembersStorageMocks;
  dbMock: MembersDbMock;
  loggerMock: MembersLoggerMock;
  notifyNewMemberProposalMock: MembersMockFn;
} {
  cjsRequire.resetModules();

  const notifyNewMemberProposalMock = vi.fn().mockResolvedValue(undefined);
  const dbMock: MembersDbMock = {
    select: vi.fn(),
    insert: vi.fn(),
    update: vi.fn(),
    delete: vi.fn(),
  };
  const loggerMock: MembersLoggerMock = {
    info: vi.fn(),
    warn: vi.fn(),
    error: vi.fn(),
    debug: vi.fn(),
  };

  cjsRequire.mockModule('../../../../shared/schema', () => schema);
  cjsRequire.mockModule('../../../email-notification-service', () => ({
    emailNotificationService: {
      notifyNewMemberProposal: notifyNewMemberProposalMock,
    },
  }));
  cjsRequire.mockModule('../../../db', () => ({ db: dbMock }));
  cjsRequire.mockModule('../../../lib/logger', () => ({ logger: loggerMock }));

  const { MembersService } = loadIsolatedModule<{
    MembersService: typeof MembersServiceType;
  }>(cjsRequire, '../members.service', ['MembersService']);

  const storageService = createStubbedStorageService({});
  const storageMocks: MembersStorageMocks = {
    proposeMember: vi.fn(),
    createOrUpdateMember: vi.fn(),
    createOwnershipHistoryEntry: vi.fn(),
    assignMember: vi.fn(),
    getMemberOwnershipHistory: vi.fn(),
    getMembers: vi.fn(),
    getMemberByEmail: vi.fn(),
    getMemberActivities: vi.fn(),
    getMemberDetails: vi.fn(),
    updateMember: vi.fn(),
    deleteMember: vi.fn(),
    getSubscriptionsByMember: vi.fn(),
    createSubscription: vi.fn(),
    getAllTags: vi.fn(),
    createTag: vi.fn(),
    updateTag: vi.fn(),
    deleteTag: vi.fn(),
    getTagsByMember: vi.fn(),
    assignTagToMember: vi.fn(),
    removeTagFromMember: vi.fn(),
    getTasksByMember: vi.fn(),
    createTask: vi.fn(),
    updateTask: vi.fn(),
    deleteTask: vi.fn(),
    getRelationsByMember: vi.fn(),
    createRelation: vi.fn(),
    deleteRelation: vi.fn(),
    getAllRelations: vi.fn(),
    getAllTasks: vi.fn(),
    createTrackingMetric: vi.fn(),
    getMemberContacts: vi.fn(),
    createMemberContact: vi.fn(),
    updateMemberContact: vi.fn(),
    deleteMemberContact: vi.fn(),
  };

  for (const [key, fn] of Object.entries(storageMocks)) {
    patchMethod(storageService.instance, key, fn);
  }

  return {
    service: new MembersService(storageService),
    storageMocks,
    dbMock,
    loggerMock,
    notifyNewMemberProposalMock,
  };
}
