import { afterEach, beforeAll, beforeEach, describe, expect, it, spyOn, vi } from 'bun:test';
import express, { type Request as ExpressRequest } from 'express';
import request from 'supertest';
import {
  asArray,
  asRecord,
  createStubbedStorageService,
  expectAnything,
  expectNotObjectContaining,
  patchMethod,
  restorePatchedMethods,
} from '../../../test/utils/bun-test-compat';
import { TrackingController } from './tracking.controller';
import { TrackingService } from './tracking.service';

describe('TrackingController', () => {
  let controller: TrackingController;
  let service: TrackingService;
  let baseReq: ExpressRequest;
  let getTrackingDashboardMock: ReturnType<typeof vi.fn>;
  let getTrackingMetricsSpy: ReturnType<typeof spyOn<TrackingService, 'getTrackingMetrics'>>;
  let createTrackingMetricSpy: ReturnType<typeof spyOn<TrackingService, 'createTrackingMetric'>>;
  let getTrackingAlertsSpy: ReturnType<typeof spyOn<TrackingService, 'getTrackingAlerts'>>;
  let createTrackingAlertSpy: ReturnType<typeof spyOn<TrackingService, 'createTrackingAlert'>>;
  let updateTrackingAlertSpy: ReturnType<typeof spyOn<TrackingService, 'updateTrackingAlert'>>;
  let generateTrackingAlertsSpy: ReturnType<typeof spyOn<TrackingService, 'generateTrackingAlerts'>>;

  beforeAll(async () => {
    const app = express();
    app.post('/probe', (req, res) => {
      baseReq = req;
      res.status(200).end();
    });
    await request(app).post('/probe').send({});
    Reflect.set(baseReq, 'user', { email: 'test@example.com' });
  });

  beforeEach(() => {
    service = new TrackingService(createStubbedStorageService({}));
    getTrackingDashboardMock = vi.fn();
    patchMethod(service, 'getTrackingDashboard', getTrackingDashboardMock);
    getTrackingMetricsSpy = spyOn(service, 'getTrackingMetrics');
    createTrackingMetricSpy = spyOn(service, 'createTrackingMetric');
    getTrackingAlertsSpy = spyOn(service, 'getTrackingAlerts');
    createTrackingAlertSpy = spyOn(service, 'createTrackingAlert');
    updateTrackingAlertSpy = spyOn(service, 'updateTrackingAlert');
    generateTrackingAlertsSpy = spyOn(service, 'generateTrackingAlerts');

    controller = new TrackingController(service);
  });

  afterEach(() => {
    restorePatchedMethods();
  });

  describe('getTrackingDashboard', () => {
    it('should call service and return dashboard data', async () => {
      const mockDashboard = {
        success: true,
        data: {
          totalMetrics: 150,
          totalAlerts: 45,
          criticalAlerts: 5,
        },
      };

      getTrackingDashboardMock.mockResolvedValueOnce(mockDashboard);

      const result: unknown = await controller.getTrackingDashboard();

      expect(result).toEqual(mockDashboard);
      expect(getTrackingDashboardMock).toHaveBeenCalledTimes(1);
    });
  });

  describe('getTrackingMetrics', () => {
    it('should call service with all provided filters', async () => {
      const mockMetrics = {
        success: true,
        data: [
          {
            id: 'metric-1',
            entityType: 'member',
            entityId: 'member-123',
            entityEmail: 'john@example.com',
            metricType: 'engagement',
            metricValue: 85,
            recordedAt: new Date(),
          },
        ],
      };

      getTrackingMetricsSpy.mockResolvedValueOnce(mockMetrics);

      const result = await controller.getTrackingMetrics(
        'member',
        'member-123',
        'john@example.com',
        'engagement',
        '2026-01-01',
        '2026-03-31',
        '100'
      );

      expect(result).toEqual(mockMetrics);

      expect(getTrackingMetricsSpy).toHaveBeenCalledWith(
        expect.objectContaining({
          entityType: 'member',
          entityId: 'member-123',
          entityEmail: 'john@example.com',
          metricType: 'engagement',
          startDate: '2026-01-01',
          endDate: '2026-03-31',
          limit: 100,
        })
      );
    });

    it('should call service with only provided filters', async () => {
      const mockMetrics = {
        success: true,
        data: [],
      };

      getTrackingMetricsSpy.mockResolvedValueOnce(mockMetrics);

      await controller.getTrackingMetrics('member', undefined, undefined, undefined, undefined, undefined, undefined);

      expect(getTrackingMetricsSpy).toHaveBeenCalledWith(
        expect.objectContaining({
          entityType: 'member',
        })
      );

      expect(getTrackingMetricsSpy).toHaveBeenCalledWith(
        expectNotObjectContaining({
          entityId: expectAnything(),
        })
      );
    });

    it('should parse limit string to number', async () => {
      const mockMetrics = {
        success: true,
        data: [],
      };

      getTrackingMetricsSpy.mockResolvedValueOnce(mockMetrics);

      await controller.getTrackingMetrics(undefined, undefined, undefined, undefined, undefined, undefined, '50');

      expect(getTrackingMetricsSpy).toHaveBeenCalledWith(
        expect.objectContaining({
          limit: 50,
        })
      );
    });

    it('should handle undefined query parameters gracefully', async () => {
      const mockMetrics = {
        success: true,
        data: [],
      };

      getTrackingMetricsSpy.mockResolvedValueOnce(mockMetrics);

      await controller.getTrackingMetrics(undefined, undefined, undefined, undefined, undefined, undefined, undefined);

      expect(getTrackingMetricsSpy).toHaveBeenCalledWith({});
    });
  });

  describe('createTrackingMetric', () => {
    it('should create metric with user email from decorator', async () => {
      const requestBody = {
        entityType: 'member',
        entityId: 'member-456',
        entityEmail: 'jane@example.com',
        metricType: 'conversion',
        metricValue: 100,
      };

      const mockCreatedMetric = {
        success: true,
        data: {
          id: 'metric-2',
          ...requestBody,
          recordedBy: 'admin@example.com',
          recordedAt: new Date(),
        },
      };

      const user = { email: 'admin@example.com' };

      createTrackingMetricSpy.mockResolvedValueOnce(mockCreatedMetric);

      const result = await controller.createTrackingMetric(requestBody, baseReq, user);

      expect(result).toEqual(mockCreatedMetric);

      expect(createTrackingMetricSpy).toHaveBeenCalledWith(requestBody, 'admin@example.com');
    });

    it('should pass request body as-is to service', async () => {
      const requestBody = {
        entityType: 'patron',
        entityId: 'patron-789',
        entityEmail: 'patron@example.com',
        alertType: 'conversion_opportunity',
        metricType: 'activity',
        description: 'High activity level',
      };

      const user = { email: 'admin@example.com' };

      createTrackingMetricSpy.mockResolvedValueOnce({
        success: true,
        data: { id: 'metric-3' },
      });

      await controller.createTrackingMetric(requestBody, baseReq, user);

      expect(createTrackingMetricSpy).toHaveBeenCalledWith(requestBody, user.email);
    });
  });

  describe('getTrackingAlerts', () => {
    it('should call service with all provided filters', async () => {
      const mockAlerts = {
        success: true,
        data: [
          {
            id: 'alert-1',
            entityType: 'member',
            entityId: 'member-123',
            entityEmail: 'john@example.com',
            alertType: 'stale',
            severity: 'high',
            title: 'No engagement',
            message: 'Member has not engaged in 90 days',
            isRead: false,
            isResolved: false,
            createdAt: new Date(),
          },
        ],
      };

      getTrackingAlertsSpy.mockResolvedValueOnce(mockAlerts);

      const result = await controller.getTrackingAlerts(
        'member',
        'member-123',
        'false',
        'true',
        'high',
        '25'
      );

      expect(result).toEqual(mockAlerts);

      expect(getTrackingAlertsSpy).toHaveBeenCalledWith(
        expect.objectContaining({
          entityType: 'member',
          entityId: 'member-123',
          isRead: false,
          isResolved: true,
          severity: 'high',
          limit: 25,
        })
      );
    });

    it('should parse boolean query strings correctly', async () => {
      const mockAlerts = {
        success: true,
        data: [],
      };

      getTrackingAlertsSpy.mockResolvedValueOnce(mockAlerts);

      await controller.getTrackingAlerts(undefined, undefined, 'true', 'false', undefined, undefined);

      expect(getTrackingAlertsSpy).toHaveBeenCalledWith(
        expect.objectContaining({
          isRead: true,
          isResolved: false,
        })
      );
    });

    it('should skip isRead/isResolved filters when undefined', async () => {
      const mockAlerts = {
        success: true,
        data: [],
      };

      getTrackingAlertsSpy.mockResolvedValueOnce(mockAlerts);

      await controller.getTrackingAlerts(undefined, undefined, undefined, undefined, undefined, undefined);

      expect(getTrackingAlertsSpy).toHaveBeenCalledWith({});
    });

    it('should parse limit string to number', async () => {
      const mockAlerts = {
        success: true,
        data: [],
      };

      getTrackingAlertsSpy.mockResolvedValueOnce(mockAlerts);

      await controller.getTrackingAlerts(undefined, undefined, undefined, undefined, undefined, '50');

      expect(getTrackingAlertsSpy).toHaveBeenCalledWith(
        expect.objectContaining({
          limit: 50,
        })
      );
    });

    it('should handle partial filters', async () => {
      const mockAlerts = {
        success: true,
        data: [],
      };

      getTrackingAlertsSpy.mockResolvedValueOnce(mockAlerts);

      await controller.getTrackingAlerts('patron', undefined, undefined, undefined, 'critical', undefined);

      expect(getTrackingAlertsSpy).toHaveBeenCalledWith(
        expect.objectContaining({
          entityType: 'patron',
          severity: 'critical',
        })
      );
    });
  });

  describe('createTrackingAlert', () => {
    it('should create alert with user email from decorator', async () => {
      const requestBody = {
        entityType: 'member',
        entityId: 'member-123',
        entityEmail: 'john@example.com',
        alertType: 'needs_followup',
        severity: 'medium',
        title: 'Needs follow-up',
        message: 'Contact member about participation',
      };

      const mockCreatedAlert = {
        success: true,
        data: {
          id: 'alert-2',
          ...requestBody,
          isRead: false,
          isResolved: false,
          createdBy: 'admin@example.com',
          createdAt: new Date(),
        },
      };

      const user = { email: 'admin@example.com' };

      createTrackingAlertSpy.mockResolvedValueOnce(mockCreatedAlert);

      const result = await controller.createTrackingAlert(requestBody, baseReq, user);

      expect(result).toEqual(mockCreatedAlert);

      expect(createTrackingAlertSpy).toHaveBeenCalledWith(requestBody, 'admin@example.com');
    });

    it('should pass request body as-is to service', async () => {
      const requestBody = {
        entityType: 'patron',
        entityId: 'patron-789',
        entityEmail: 'patron@example.com',
        alertType: 'conversion_opportunity',
        title: 'High potential',
        message: 'This patron has high engagement',
      };

      const user = { email: 'manager@example.com' };

      createTrackingAlertSpy.mockResolvedValueOnce({
        success: true,
        data: { id: 'alert-3' },
      });

      await controller.createTrackingAlert(requestBody, baseReq, user);

      expect(createTrackingAlertSpy).toHaveBeenCalledWith(requestBody, 'manager@example.com');
    });
  });

  describe('updateTrackingAlert', () => {
    it('should update alert with correct id and user email', async () => {
      const alertId = 'alert-1';
      const requestBody = {
        isRead: true,
        isResolved: false,
      };

      const mockUpdatedAlert = {
        success: true,
        data: {
          id: alertId,
          entityType: 'member',
          entityId: 'member-123',
          entityEmail: 'john@example.com',
          alertType: 'stale',
          severity: 'high',
          title: 'No engagement',
          message: 'Member has not engaged',
          isRead: true,
          isResolved: false,
          createdAt: new Date(),
        },
      };

      const user = { email: 'admin@example.com' };

      updateTrackingAlertSpy.mockResolvedValueOnce(mockUpdatedAlert);

      const result = await controller.updateTrackingAlert(alertId, requestBody, baseReq, user);

      expect(result).toEqual(mockUpdatedAlert);

      expect(updateTrackingAlertSpy).toHaveBeenCalledWith(alertId, requestBody, 'admin@example.com');
    });

    it('should pass request body as-is to service', async () => {
      const alertId = 'alert-2';
      const requestBody = {
        isResolved: true,
        resolutionNotes: 'Contacted member successfully',
      };

      const user = { email: 'manager@example.com' };

      updateTrackingAlertSpy.mockResolvedValueOnce({
        success: true,
        data: { id: alertId },
      });

      await controller.updateTrackingAlert(alertId, requestBody, baseReq, user);

      expect(updateTrackingAlertSpy).toHaveBeenCalledWith(alertId, requestBody, user.email);
    });

    it('should handle partial updates', async () => {
      const alertId = 'alert-3';
      const requestBody = {
        isRead: true,
      };

      const user = { email: 'admin@example.com' };

      updateTrackingAlertSpy.mockResolvedValueOnce({
        success: true,
        data: { id: alertId },
      });

      await controller.updateTrackingAlert(alertId, requestBody, baseReq, user);

      expect(updateTrackingAlertSpy).toHaveBeenCalledWith(alertId, requestBody, 'admin@example.com');
    });
  });

  describe('generateTrackingAlerts', () => {
    it('should call service to generate alerts', async () => {
      const mockGenerationResult = {
        success: true,
        data: {
          created: 12,
          errors: 0,
        },
        message: '12 alertes créées, 0 erreurs',
      };

      generateTrackingAlertsSpy.mockResolvedValueOnce(mockGenerationResult);

      const result = await controller.generateTrackingAlerts();

      expect(result).toEqual(mockGenerationResult);

      expect(generateTrackingAlertsSpy).toHaveBeenCalledTimes(1);
    });

    it('should handle generation with errors', async () => {
      const mockGenerationResult = {
        success: true,
        data: {
          created: 8,
          errors: 2,
        },
        message: '8 alertes créées, 2 erreurs',
      };

      generateTrackingAlertsSpy.mockResolvedValueOnce(mockGenerationResult);

      const result = await controller.generateTrackingAlerts();

      expect(result.data.created).toBe(8);
      expect(result.data.errors).toBe(2);
      expect(result.message).toContain('2 erreurs');
    });

    it('should handle generation with no alerts', async () => {
      const mockGenerationResult = {
        success: true,
        data: {
          created: 0,
          errors: 0,
        },
        message: '0 alertes créées, 0 erreurs',
      };

      generateTrackingAlertsSpy.mockResolvedValueOnce(mockGenerationResult);

      const result = await controller.generateTrackingAlerts();

      expect(result.data.created).toBe(0);
    });
  });

  describe('CRUD operations integration', () => {
    it('should create, read, and update metrics', async () => {
      // Create
      const createMetricBody = {
        entityType: 'member',
        entityId: 'member-123',
        entityEmail: 'john@example.com',
        metricType: 'engagement',
        metricValue: 75,
      };

      const createdMetric = {
        success: true,
        data: {
          id: 'metric-1',
          ...createMetricBody,
          recordedBy: 'admin@example.com',
          recordedAt: new Date(),
        },
      };

      createTrackingMetricSpy.mockResolvedValueOnce(createdMetric);

      const user = { email: 'admin@example.com' };
      const createResult = await controller.createTrackingMetric(createMetricBody, baseReq, user);

      expect(createResult.success).toBe(true);
      expect(asRecord(createResult.data)['id']).toBe('metric-1');

      // Read
      const mockMetrics = {
        success: true,
        data: [createdMetric.data],
      };

      getTrackingMetricsSpy.mockResolvedValueOnce(mockMetrics);

      const readResult = await controller.getTrackingMetrics(
        'member',
        'member-123',
        undefined,
        undefined,
        undefined,
        undefined,
        undefined
      );

      expect(readResult.data).toHaveLength(1);
      expect(asRecord(asArray(readResult.data)[0])['id']).toBe('metric-1');
    });

    it('should create and update alerts', async () => {
      // Create
      const createAlertBody = {
        entityType: 'member',
        entityId: 'member-123',
        entityEmail: 'john@example.com',
        alertType: 'stale',
        severity: 'high',
        title: 'No engagement',
        message: 'Member inactive',
      };

      const createdAlert = {
        success: true,
        data: {
          id: 'alert-1',
          ...createAlertBody,
          isRead: false,
          isResolved: false,
          createdBy: 'admin@example.com',
          createdAt: new Date(),
        },
      };

      const user = { email: 'admin@example.com' };

      createTrackingAlertSpy.mockResolvedValueOnce(createdAlert);

      const createResult = await controller.createTrackingAlert(createAlertBody, baseReq, user);

      expect(createResult.success).toBe(true);
      expect(asRecord(createResult.data)['id']).toBe('alert-1');
      expect(asRecord(createResult.data)['isRead']).toBe(false);

      // Update
      const updateAlertBody = {
        isRead: true,
      };

      const updatedAlert = {
        success: true,
        data: {
          ...createdAlert.data,
          isRead: true,
        },
      };

      updateTrackingAlertSpy.mockResolvedValueOnce(updatedAlert);

      const updateResult = await controller.updateTrackingAlert('alert-1', updateAlertBody, baseReq, user);

      expect(updateResult.success).toBe(true);
      expect(asRecord(updateResult.data)['isRead']).toBe(true);
    });
  });
});
