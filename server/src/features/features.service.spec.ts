import { afterEach, beforeEach, describe, expect, it, spyOn, vi } from 'bun:test';
import { Logger } from '@nestjs/common';
import {
  createIsolatedRequire,
  expectRejection,
  loadIsolatedModule,
  stubEnv,
  unstubAllEnvs,
} from '../../../test/utils/bun-test-compat';
import type { FeatureConfigDto, FeaturesService as FeaturesServiceType } from './features.service';

const cjsRequire = createIsolatedRequire(import.meta.url);

const featureConfigSchemaStub = {
  featureKey: 'featureKey',
  enabled: 'enabled',
};

describe('FeaturesService', () => {
  let service: FeaturesServiceType;
  let dbMock: {
    select: ReturnType<typeof vi.fn>;
    insert: ReturnType<typeof vi.fn>;
    update: ReturnType<typeof vi.fn>;
  };

  beforeEach(() => {
    vi.clearAllMocks();
    cjsRequire.resetModules();

    stubEnv('DATABASE_URL', 'postgresql://test:test@localhost:5432/test');

    const defaultBuilder = {
      from: vi.fn().mockReturnThis(),
      where: vi.fn().mockReturnThis(),
      limit: vi.fn().mockResolvedValue([]),
      set: vi.fn().mockReturnThis(),
      values: vi.fn().mockResolvedValue(undefined),
    };

    dbMock = {
      select: vi.fn().mockReturnValue(defaultBuilder),
      insert: vi.fn().mockReturnValue({ values: vi.fn().mockResolvedValue(undefined) }),
      update: vi.fn().mockReturnValue(defaultBuilder),
    };

    cjsRequire.mockModule('../../db', () => ({ db: dbMock }));
    cjsRequire.mockModule('../../../shared/schema', () => ({ featureConfig: featureConfigSchemaStub }));
    cjsRequire.mockModule('drizzle-orm', () => ({ eq: vi.fn((a: unknown, b: unknown) => ({ a, b })) }));

    const { FeaturesService } = loadIsolatedModule<{ FeaturesService: typeof FeaturesServiceType }>(
      cjsRequire,
      './features.service',
      ['FeaturesService'],
    );

    spyOn(Logger.prototype, 'log').mockImplementation(() => undefined);
    spyOn(Logger.prototype, 'error').mockImplementation(() => undefined);
    service = new FeaturesService();
  });

  afterEach(() => {
    unstubAllEnvs();
    vi.restoreAllMocks();
    cjsRequire.resetModules();
  });

  describe('getAllFeatures', () => {
    it('should return features from database', async () => {
      const mockFeatures: FeatureConfigDto[] = [
        { featureKey: 'ideas', enabled: true },
        { featureKey: 'events', enabled: true },
        { featureKey: 'loan', enabled: false },
      ];

      dbMock.select.mockReturnValue({ from: vi.fn().mockResolvedValue(mockFeatures) });

      const result = await service.getAllFeatures();
      const byKey = new Map(result.map((feature) => [feature.featureKey, feature.enabled]));

      expect(result).toHaveLength(9);
      expect(byKey.get('ideas')).toBe(true);
      expect(byKey.get('events')).toBe(true);
      expect(byKey.get('loan')).toBe(false);
      expect(byKey.get('patrons')).toBe(true);
      expect(byKey.get('financial')).toBe(true);
      expect(byKey.get('tracking')).toBe(true);
      expect(byKey.get('members')).toBe(true);
      expect(byKey.get('crm')).toBe(false);
      expect(dbMock.select).toHaveBeenCalled();
    });

    it('should return default features when database is empty', async () => {
      dbMock.select.mockReturnValue({ from: vi.fn().mockResolvedValue([]) });

      const result = await service.getAllFeatures();

      expect(result.length).toBeGreaterThan(0);
      expect(result.some((f) => f.featureKey === 'ideas')).toBe(true);
      expect(result.some((f) => f.featureKey === 'events')).toBe(true);
      expect(result.some((f) => f.featureKey === 'loan')).toBe(true);
      expect(result.some((f) => f.featureKey === 'patrons')).toBe(true);
      expect(result.some((f) => f.featureKey === 'financial')).toBe(true);
      expect(result.some((f) => f.featureKey === 'tracking')).toBe(true);
      expect(result.some((f) => f.featureKey === 'members')).toBe(true);
    });

    it('should return default features on database error', async () => {
      dbMock.select.mockReturnValue({
        from: vi.fn().mockRejectedValue(new Error('Database connection failed')),
      });

      const result = await service.getAllFeatures();

      expect(result.length).toBeGreaterThan(0);
      expect(result[0]?.featureKey).toBe('ideas');
      expect(result[0]?.enabled).toBe(true);
    });

    it('should return all 9 default features when database is empty', async () => {
      dbMock.select.mockReturnValue({ from: vi.fn().mockResolvedValue([]) });

      const result = await service.getAllFeatures();

      expect(result).toHaveLength(9);
      expect(result.map((f) => f.featureKey)).toEqual([
        'ideas',
        'events',
        'loan',
        'patrons',
        'financial',
        'tracking',
        'forms',
        'members',
        'crm',
      ]);
    });
  });

  describe('getFeature', () => {
    it('should return a feature by key', async () => {
      const mockFeature: FeatureConfigDto = { featureKey: 'ideas', enabled: true };

      dbMock.select.mockReturnValue({
        from: vi.fn().mockReturnThis(),
        where: vi.fn().mockReturnThis(),
        limit: vi.fn().mockResolvedValue([mockFeature]),
      });

      const result = await service.getFeature('ideas');

      expect(result).toEqual(mockFeature);
      expect(result?.featureKey).toBe('ideas');
      expect(result?.enabled).toBe(true);
    });

    it('should return default feature when not in database', async () => {
      dbMock.select.mockReturnValue({
        from: vi.fn().mockReturnThis(),
        where: vi.fn().mockReturnThis(),
        limit: vi.fn().mockResolvedValue([]),
      });

      const result = await service.getFeature('ideas');

      expect(result).not.toBeNull();
      expect(result?.featureKey).toBe('ideas');
      expect(result?.enabled).toBe(true);
    });

    it('should return null for unknown feature key', async () => {
      dbMock.select.mockReturnValue({
        from: vi.fn().mockReturnThis(),
        where: vi.fn().mockReturnThis(),
        limit: vi.fn().mockResolvedValue([]),
      });

      const result = await service.getFeature('unknownFeature');

      expect(result).toBeNull();
    });

    it('should return null on database error', async () => {
      dbMock.select.mockReturnValue({
        from: vi.fn().mockReturnThis(),
        where: vi.fn().mockReturnThis(),
        limit: vi.fn().mockRejectedValue(new Error('Database error')),
      });

      const result = await service.getFeature('ideas');

      expect(result).toBeNull();
    });

    it('should query correct feature key', async () => {
      const mockBuilder = {
        from: vi.fn().mockReturnThis(),
        where: vi.fn().mockReturnThis(),
        limit: vi.fn().mockResolvedValue([]),
      };
      dbMock.select.mockReturnValue(mockBuilder);

      await service.getFeature('loan');

      expect(mockBuilder.where).toHaveBeenCalled();
      expect(mockBuilder.limit).toHaveBeenCalledWith(1);
    });
  });

  describe('updateFeature', () => {
    it('should update existing feature', async () => {
      const mockBuilder = {
        from: vi.fn().mockReturnThis(),
        where: vi.fn().mockReturnThis(),
        limit: vi.fn().mockResolvedValue([{ featureKey: 'ideas', enabled: true }]),
        set: vi.fn().mockReturnThis(),
      };

      dbMock.select.mockReturnValue(mockBuilder);
      dbMock.update.mockReturnValue(mockBuilder);

      const result = await service.updateFeature('ideas', false, 'admin@example.com');

      expect(result?.featureKey).toBe('ideas');
      expect(result?.enabled).toBe(false);
      expect(dbMock.update).toHaveBeenCalledWith(featureConfigSchemaStub);
    });

    it('should insert new feature if not exists', async () => {
      const selectBuilder = {
        from: vi.fn().mockReturnThis(),
        where: vi.fn().mockReturnThis(),
        limit: vi.fn().mockResolvedValue([]),
      };

      const insertBuilder = {
        values: vi.fn().mockResolvedValue(undefined),
      };

      dbMock.select.mockReturnValue(selectBuilder);
      dbMock.insert.mockReturnValue(insertBuilder);

      const result = await service.updateFeature('newFeature', true, 'admin@example.com');

      expect(result?.featureKey).toBe('newFeature');
      expect(result?.enabled).toBe(true);
      expect(dbMock.insert).toHaveBeenCalledWith(featureConfigSchemaStub);
    });

    it('should persist feature enabled state to false', async () => {
      const selectBuilder = {
        from: vi.fn().mockReturnThis(),
        where: vi.fn().mockReturnThis(),
        limit: vi.fn().mockResolvedValue([{ featureKey: 'loan', enabled: true }]),
      };

      const updateBuilder = {
        set: vi.fn().mockReturnThis(),
        where: vi.fn().mockResolvedValue(undefined),
      };

      dbMock.select.mockReturnValue(selectBuilder);
      dbMock.update.mockReturnValue(updateBuilder);

      await service.updateFeature('loan', false, 'admin@test.com');

      expect(updateBuilder.set).toHaveBeenCalledWith(
        expect.objectContaining({
          enabled: false,
          updatedBy: 'admin@test.com',
        }),
      );
    });

    it('should record updatedBy metadata', async () => {
      const selectBuilder = {
        from: vi.fn().mockReturnThis(),
        where: vi.fn().mockReturnThis(),
        limit: vi.fn().mockResolvedValue([{ featureKey: 'events', enabled: true }]),
      };

      const whereMock = vi.fn().mockResolvedValue(undefined);
      const setMock = vi.fn<(payload: { updatedBy?: string; updatedAt?: Date }) => { where: typeof whereMock }>(
        () => ({ where: whereMock }),
      );
      const updateBuilder = {
        set: setMock,
        where: whereMock,
      };

      dbMock.select.mockReturnValue(selectBuilder);
      dbMock.update.mockReturnValue(updateBuilder);

      await service.updateFeature('events', true, 'manager@example.com');

      const callArgs = setMock.mock.calls[0]?.[0];
      expect(callArgs?.updatedBy).toBe('manager@example.com');
      expect(callArgs?.updatedAt).toBeInstanceOf(Date);
    });

    it('should throw error on update failure', async () => {
      const selectBuilder = {
        from: vi.fn().mockReturnThis(),
        where: vi.fn().mockReturnThis(),
        limit: vi.fn().mockResolvedValue([{ featureKey: 'ideas', enabled: true }]),
      };

      const updateBuilder = {
        set: vi.fn().mockReturnThis(),
        where: vi.fn().mockRejectedValue(new Error('Update failed')),
      };

      dbMock.select.mockReturnValue(selectBuilder);
      dbMock.update.mockReturnValue(updateBuilder);

      await expectRejection(
        service.updateFeature('ideas', false, 'admin@example.com'),
        'Update failed',
      );
    });

    it('should toggle feature off', async () => {
      const selectBuilder = {
        from: vi.fn().mockReturnThis(),
        where: vi.fn().mockReturnThis(),
        limit: vi.fn().mockResolvedValue([{ featureKey: 'patrons', enabled: true }]),
      };

      const updateBuilder = {
        set: vi.fn().mockReturnThis(),
        where: vi.fn().mockResolvedValue(undefined),
      };

      dbMock.select.mockReturnValue(selectBuilder);
      dbMock.update.mockReturnValue(updateBuilder);

      const result = await service.updateFeature('patrons', false, 'admin@example.com');

      expect(result?.featureKey).toBe('patrons');
      expect(result?.enabled).toBe(false);
    });

    it('should toggle feature on', async () => {
      const selectBuilder = {
        from: vi.fn().mockReturnThis(),
        where: vi.fn().mockReturnThis(),
        limit: vi.fn().mockResolvedValue([{ featureKey: 'financial', enabled: false }]),
      };

      const updateBuilder = {
        set: vi.fn().mockReturnThis(),
        where: vi.fn().mockResolvedValue(undefined),
      };

      dbMock.select.mockReturnValue(selectBuilder);
      dbMock.update.mockReturnValue(updateBuilder);

      const result = await service.updateFeature('financial', true, 'admin@example.com');

      expect(result?.featureKey).toBe('financial');
      expect(result?.enabled).toBe(true);
    });
  });

  describe('initializeDefaultFeatures', () => {
    it('should initialize default features on empty database', async () => {
      const selectBuilder = {
        from: vi.fn().mockResolvedValue([]),
      };

      const insertBuilder = {
        values: vi.fn().mockResolvedValue(undefined),
      };

      dbMock.select.mockReturnValue(selectBuilder);
      dbMock.insert.mockReturnValue(insertBuilder);

      await service.initializeDefaultFeatures();

      expect(dbMock.insert).toHaveBeenCalledWith(featureConfigSchemaStub);
      expect(insertBuilder.values).toHaveBeenCalledTimes(9);
    });

    it('should not initialize when features exist', async () => {
      const selectBuilder = {
        from: vi.fn().mockResolvedValue([{ featureKey: 'ideas', enabled: true }]),
      };

      dbMock.select.mockReturnValue(selectBuilder);

      await service.initializeDefaultFeatures();

      expect(dbMock.insert).not.toHaveBeenCalled();
    });

    it('should insert all 9 default features', async () => {
      const selectBuilder = {
        from: vi.fn().mockResolvedValue([]),
      };

      const valuesMock = vi.fn<(payload: { featureKey: string; enabled: boolean; updatedBy: string; updatedAt: Date }) => Promise<void>>(async () => undefined);
      const insertBuilder = { values: valuesMock };

      dbMock.select.mockReturnValue(selectBuilder);
      dbMock.insert.mockReturnValue(insertBuilder);

      await service.initializeDefaultFeatures();

      expect(valuesMock).toHaveBeenCalledTimes(9);

      const insertedFeatures = valuesMock.mock.calls.map((call) => call[0].featureKey);

      expect(insertedFeatures).toContain('ideas');
      expect(insertedFeatures).toContain('events');
      expect(insertedFeatures).toContain('loan');
      expect(insertedFeatures).toContain('patrons');
      expect(insertedFeatures).toContain('financial');
      expect(insertedFeatures).toContain('tracking');
      expect(insertedFeatures).toContain('members');
      expect(insertedFeatures).toContain('crm');
    });

    it('should set system as updatedBy', async () => {
      const selectBuilder = {
        from: vi.fn().mockResolvedValue([]),
      };

      const valuesMock = vi.fn<(payload: { featureKey: string; enabled: boolean; updatedBy: string; updatedAt: Date }) => Promise<void>>(async () => undefined);
      const insertBuilder = { values: valuesMock };

      dbMock.select.mockReturnValue(selectBuilder);
      dbMock.insert.mockReturnValue(insertBuilder);

      await service.initializeDefaultFeatures();

      valuesMock.mock.calls.forEach((call) => {
        expect(call[0].updatedBy).toBe('system');
      });
    });

    it('should set timestamp on initialization', async () => {
      const selectBuilder = {
        from: vi.fn().mockResolvedValue([]),
      };

      const valuesMock = vi.fn<(payload: { featureKey: string; enabled: boolean; updatedBy: string; updatedAt: Date }) => Promise<void>>(async () => undefined);
      const insertBuilder = { values: valuesMock };

      dbMock.select.mockReturnValue(selectBuilder);
      dbMock.insert.mockReturnValue(insertBuilder);

      await service.initializeDefaultFeatures();

      valuesMock.mock.calls.forEach((call) => {
        expect(call[0].updatedAt).toBeInstanceOf(Date);
      });
    });

    it('should handle initialization error gracefully', async () => {
      dbMock.select.mockReturnValue({
        from: vi.fn().mockRejectedValue(new Error('Database error')),
      });

      expect(await service.initializeDefaultFeatures()).toBeUndefined();
    });

    it('should apply expected enabled state for each default feature', async () => {
      const selectBuilder = {
        from: vi.fn().mockResolvedValue([]),
      };

      const valuesMock = vi.fn<(payload: { featureKey: string; enabled: boolean; updatedBy: string; updatedAt: Date }) => Promise<void>>(async () => undefined);
      const insertBuilder = { values: valuesMock };

      dbMock.select.mockReturnValue(selectBuilder);
      dbMock.insert.mockReturnValue(insertBuilder);

      await service.initializeDefaultFeatures();

      const enabledByFeature = new Map(
        valuesMock.mock.calls.map((call) => [call[0].featureKey, call[0].enabled]),
      );

      expect(enabledByFeature.get('ideas')).toBe(true);
      expect(enabledByFeature.get('events')).toBe(true);
      expect(enabledByFeature.get('loan')).toBe(true);
      expect(enabledByFeature.get('patrons')).toBe(true);
      expect(enabledByFeature.get('financial')).toBe(true);
      expect(enabledByFeature.get('tracking')).toBe(true);
      expect(enabledByFeature.get('members')).toBe(true);
      expect(enabledByFeature.get('crm')).toBe(false);
    });
  });

  describe('Feature Toggle - Integration', () => {
    it('should handle rapid toggle changes', async () => {
      const selectBuilder = {
        from: vi.fn().mockReturnThis(),
        where: vi.fn().mockReturnThis(),
        limit: vi.fn().mockResolvedValue([{ featureKey: 'ideas', enabled: true }]),
      };

      const updateBuilder = {
        set: vi.fn().mockReturnThis(),
        where: vi.fn().mockResolvedValue(undefined),
      };

      dbMock.select.mockReturnValue(selectBuilder);
      dbMock.update.mockReturnValue(updateBuilder);

      await service.updateFeature('ideas', false, 'admin@example.com');
      await service.updateFeature('ideas', true, 'admin@example.com');
      await service.updateFeature('ideas', false, 'admin@example.com');

      expect(updateBuilder.set).toHaveBeenCalledTimes(3);
    });

    it('should track who updated', async () => {
      const selectBuilder = {
        from: vi.fn().mockReturnThis(),
        where: vi.fn().mockReturnThis(),
        limit: vi.fn().mockResolvedValue([{ featureKey: 'events', enabled: true }]),
      };

      const whereMock = vi.fn().mockResolvedValue(undefined);
      const setMock = vi.fn<(payload: { updatedBy?: string }) => { where: typeof whereMock }>(
        () => ({ where: whereMock }),
      );
      const updateBuilder = {
        set: setMock,
        where: whereMock,
      };

      dbMock.select.mockReturnValue(selectBuilder);
      dbMock.update.mockReturnValue(updateBuilder);

      await service.updateFeature('events', false, 'manager@company.com');

      expect(setMock.mock.calls[0]?.[0].updatedBy).toBe('manager@company.com');
    });

    it('should verify consistency after update', async () => {
      const selectBuilder = {
        from: vi.fn().mockReturnThis(),
        where: vi.fn().mockReturnThis(),
        limit: vi.fn().mockResolvedValue([{ featureKey: 'loan', enabled: false }]),
      };

      const updateBuilder = {
        set: vi.fn().mockReturnThis(),
        where: vi.fn().mockResolvedValue(undefined),
      };

      dbMock.select.mockReturnValue(selectBuilder);
      dbMock.update.mockReturnValue(updateBuilder);

      const updatedFeature = await service.updateFeature('loan', true, 'admin@example.com');

      expect(updatedFeature?.featureKey).toBe('loan');
      expect(updatedFeature?.enabled).toBe(true);
    });
  });

  describe('Feature Status', () => {
    it('should return status for all features', async () => {
      const mockFeatures: FeatureConfigDto[] = [
        { featureKey: 'ideas', enabled: true },
        { featureKey: 'events', enabled: false },
        { featureKey: 'loan', enabled: true },
      ];

      dbMock.select.mockReturnValue({ from: vi.fn().mockResolvedValue(mockFeatures) });

      const result = await service.getAllFeatures();

      const byKey = new Map(result.map((feature) => [feature.featureKey, feature.enabled]));

      expect(result).toHaveLength(9);
      expect(byKey.get('ideas')).toBe(true);
      expect(byKey.get('events')).toBe(false);
      expect(byKey.get('loan')).toBe(true);
      expect(byKey.get('crm')).toBe(false);
    });

    it('should return consistent status across calls', async () => {
      const mockFeature: FeatureConfigDto = { featureKey: 'ideas', enabled: true };

      dbMock.select.mockReturnValue({
        from: vi.fn().mockReturnThis(),
        where: vi.fn().mockReturnThis(),
        limit: vi.fn().mockResolvedValue([mockFeature]),
      });

      const result1 = await service.getFeature('ideas');
      const result2 = await service.getFeature('ideas');

      expect(result1?.enabled).toBe(result2?.enabled);
      expect(result1?.featureKey).toBe(result2?.featureKey);
    });
  });

  describe('Persistence', () => {
    it('should persist to database on update', async () => {
      const selectBuilder = {
        from: vi.fn().mockReturnThis(),
        where: vi.fn().mockReturnThis(),
        limit: vi.fn().mockResolvedValue([{ featureKey: 'tracking', enabled: true }]),
      };

      const updateBuilder = {
        set: vi.fn().mockReturnThis(),
        where: vi.fn().mockResolvedValue(undefined),
      };

      dbMock.select.mockReturnValue(selectBuilder);
      dbMock.update.mockReturnValue(updateBuilder);

      await service.updateFeature('tracking', false, 'admin@example.com');

      expect(updateBuilder.where).toHaveBeenCalled();
    });

    it('should use correct table schema', async () => {
      const mockBuilder = {
        from: vi.fn().mockResolvedValue([]),
      };
      dbMock.select.mockReturnValue(mockBuilder);

      await service.getAllFeatures();

      expect(mockBuilder.from).toHaveBeenCalledWith(featureConfigSchemaStub);
    });
  });
});
