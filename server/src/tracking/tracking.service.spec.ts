import { describe, it, expect, beforeEach, spyOn } from 'bun:test';
import { BadRequestException, NotFoundException } from '@nestjs/common';
import { createStubbedStorageService, expectAny, expectObjectContaining, expectRejection } from '../../../test/utils/bun-test-compat';
import { TrackingService } from './tracking.service';
import type { StorageService } from '../common/storage/storage.service';
import type { IStorage } from '../../storage/storage.interface';

const createEmptyDashboard = () => ({
  members: { total: 0, proposed: 0, active: 0, highPotential: 0, stale: 0 },
  patrons: { total: 0, proposed: 0, active: 0, highPotential: 0, stale: 0 },
  recentActivity: [] as unknown[],
  conversionRate: { members: 0, patrons: 0 },
  engagementTrends: [] as { date: string; members: number; patrons: number }[],
});

describe('TrackingService', () => {
  let service: TrackingService;
  let storageService: StorageService;
  let getTrackingDashboardSpy: ReturnType<typeof spyOn<IStorage, 'getTrackingDashboard'>>;
  let getTrackingMetricsSpy: ReturnType<typeof spyOn<IStorage, 'getTrackingMetrics'>>;
  let createTrackingMetricSpy: ReturnType<typeof spyOn<IStorage, 'createTrackingMetric'>>;
  let getTrackingAlertsSpy: ReturnType<typeof spyOn<IStorage, 'getTrackingAlerts'>>;
  let createTrackingAlertSpy: ReturnType<typeof spyOn<IStorage, 'createTrackingAlert'>>;
  let updateTrackingAlertSpy: ReturnType<typeof spyOn<IStorage, 'updateTrackingAlert'>>;
  let generateTrackingAlertsSpy: ReturnType<typeof spyOn<IStorage, 'generateTrackingAlerts'>>;

  beforeEach(() => {
    storageService = createStubbedStorageService({});
    getTrackingDashboardSpy = spyOn(storageService.instance, 'getTrackingDashboard');
    getTrackingMetricsSpy = spyOn(storageService.instance, 'getTrackingMetrics');
    createTrackingMetricSpy = spyOn(storageService.instance, 'createTrackingMetric');
    getTrackingAlertsSpy = spyOn(storageService.instance, 'getTrackingAlerts');
    createTrackingAlertSpy = spyOn(storageService.instance, 'createTrackingAlert');
    updateTrackingAlertSpy = spyOn(storageService.instance, 'updateTrackingAlert');
    generateTrackingAlertsSpy = spyOn(storageService.instance, 'generateTrackingAlerts');

    service = new TrackingService(storageService);
  });

  describe('getTrackingDashboard', () => {
    it('should return dashboard data on success', async () => {
      const mockData = {
        ...createEmptyDashboard(),
        members: { total: 100, proposed: 20, active: 70, highPotential: 8, stale: 2 },
        patrons: { total: 50, proposed: 10, active: 35, highPotential: 4, stale: 1 },
      };

      getTrackingDashboardSpy.mockResolvedValueOnce({
        success: true,
        data: mockData,
      });

      const result = await service.getTrackingDashboard();

      expect(result).toEqual({
        success: true,
        data: mockData,
      });
    });

    it('should throw BadRequestException on storage error', async () => {
      const error = new Error('Database connection failed');

      getTrackingDashboardSpy.mockResolvedValueOnce({
        success: false,
        error,
      });

      await expectRejection(service.getTrackingDashboard(), BadRequestException);
    });
  });

  describe('getTrackingMetrics', () => {
    it('should return metrics with filters applied', async () => {
      const mockMetrics = [
        {
          id: 'metric-1',
          entityType: 'member',
          entityId: 'member-123',
          entityEmail: 'john@example.com',
          metricType: 'engagement',
          metricValue: 85,
          recordedAt: new Date(),
        },
      ];

      const options = {
        entityType: 'member' as const,
        entityEmail: 'john@example.com',
        metricType: 'engagement',
      };

      getTrackingMetricsSpy.mockResolvedValueOnce({
        success: true,
        data: mockMetrics,
      });

      const result = await service.getTrackingMetrics(options);

      expect(result).toEqual({
        success: true,
        data: mockMetrics,
      });

      expect(getTrackingMetricsSpy).toHaveBeenCalledWith(
        expect.objectContaining({
          entityType: 'member',
          entityEmail: 'john@example.com',
          metricType: 'engagement',
        })
      );
    });

    it('should parse date strings to Date objects', async () => {
      const options = {
        startDate: '2026-01-01',
        endDate: '2026-03-31',
        limit: 50,
      };

      getTrackingMetricsSpy.mockResolvedValueOnce({
        success: true,
        data: [],
      });

      await service.getTrackingMetrics(options);

      expect(getTrackingMetricsSpy).toHaveBeenCalledWith(
        expectObjectContaining({
          startDate: expectAny(Date),
          endDate: expectAny(Date),
          limit: 50,
        })
      );
    });

    it('should throw BadRequestException on error', async () => {
      const error = new Error('Query failed');

      getTrackingMetricsSpy.mockResolvedValueOnce({
        success: false,
        error,
      });

      await expectRejection(service.getTrackingMetrics({}), BadRequestException);
    });
  });

  describe('createTrackingMetric', () => {
    it('should create a tracking metric with valid data', async () => {
      const inputData = {
        entityType: 'member',
        entityId: 'member-456',
        entityEmail: 'jane@example.com',
        metricType: 'conversion',
        metricValue: 100,
        description: 'Successfully converted to patron',
      };

      const createdMetric = {
        id: 'metric-2',
        ...inputData,
        recordedBy: 'admin@example.com',
        recordedAt: new Date(),
      };

      createTrackingMetricSpy.mockResolvedValueOnce({
        success: true,
        data: createdMetric,
      });

      const result = await service.createTrackingMetric(inputData, 'admin@example.com');

      expect(result).toEqual({
        success: true,
        data: createdMetric,
      });
    });

    it('should include recordedBy email in the validated data', async () => {
      const inputData = {
        entityType: 'patron',
        entityId: 'patron-789',
        entityEmail: 'patron@example.com',
        metricType: 'activity',
      };

      createTrackingMetricSpy.mockResolvedValueOnce({
        success: true,
        data: { id: 'metric-1' },
      });

      await service.createTrackingMetric(inputData, 'admin@example.com');

      expect(createTrackingMetricSpy).toHaveBeenCalledWith(
        expect.objectContaining({
          recordedBy: 'admin@example.com',
        })
      );
    });

    it('should throw BadRequestException for invalid email', async () => {
      const inputData = {
        entityType: 'member',
        entityId: 'member-123',
        entityEmail: 'invalid-email',
        metricType: 'engagement',
      };

      await expectRejection(
        service.createTrackingMetric(inputData, 'admin@example.com'),
        BadRequestException,
      );
    });

    it('should throw BadRequestException for missing required fields', async () => {
      const inputData = {
        entityType: 'member',
        // missing entityId
        entityEmail: 'john@example.com',
        metricType: 'engagement',
      };

      await expectRejection(
        service.createTrackingMetric(inputData, 'admin@example.com'),
        BadRequestException,
      );
    });

    it('should throw BadRequestException on storage error', async () => {
      const inputData = {
        entityType: 'member',
        entityId: 'member-123',
        entityEmail: 'john@example.com',
        metricType: 'engagement',
      };

      createTrackingMetricSpy.mockResolvedValueOnce({
        success: false,
        error: new Error('Save failed'),
      });

      await expectRejection(
        service.createTrackingMetric(inputData, 'admin@example.com'),
        BadRequestException,
      );
    });
  });

  describe('getTrackingAlerts', () => {
    it('should return alerts with filters applied', async () => {
      const mockAlerts = [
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
      ];

      const options = {
        entityType: 'member' as const,
        severity: 'high',
        isResolved: false,
      };

      getTrackingAlertsSpy.mockResolvedValueOnce({
        success: true,
        data: mockAlerts,
      });

      const result = await service.getTrackingAlerts(options);

      expect(result).toEqual({
        success: true,
        data: mockAlerts,
      });

      expect(getTrackingAlertsSpy).toHaveBeenCalledWith(
        expect.objectContaining({
          entityType: 'member',
          severity: 'high',
          isResolved: false,
        })
      );
    });

    it('should parse boolean query strings correctly', async () => {
      const options = {
        isRead: false,
        isResolved: true,
      };

      getTrackingAlertsSpy.mockResolvedValueOnce({
        success: true,
        data: [],
      });

      await service.getTrackingAlerts(options);

      expect(getTrackingAlertsSpy).toHaveBeenCalledWith(
        expect.objectContaining({
          isRead: false,
          isResolved: true,
        })
      );
    });

    it('should throw BadRequestException on error', async () => {
      getTrackingAlertsSpy.mockResolvedValueOnce({
        success: false,
        error: new Error('Query failed'),
      });

      await expectRejection(service.getTrackingAlerts({}), BadRequestException);
    });
  });

  describe('createTrackingAlert', () => {
    it('should create a tracking alert with valid data', async () => {
      const inputData = {
        entityType: 'member',
        entityId: 'member-123',
        entityEmail: 'john@example.com',
        alertType: 'needs_followup',
        severity: 'medium',
        title: 'Needs follow-up',
        message: 'Contact member about participation',
      };

      const createdAlert = {
        id: 'alert-2',
        ...inputData,
        isRead: false,
        isResolved: false,
        createdBy: 'admin@example.com',
        createdAt: new Date(),
      };

      createTrackingAlertSpy.mockResolvedValueOnce({
        success: true,
        data: createdAlert,
      });

      const result = await service.createTrackingAlert(inputData, 'admin@example.com');

      expect(result).toEqual({
        success: true,
        data: createdAlert,
      });
    });

    it('should include createdBy email in the validated data', async () => {
      const inputData = {
        entityType: 'patron',
        entityId: 'patron-789',
        entityEmail: 'patron@example.com',
        alertType: 'conversion_opportunity',
        title: 'High potential',
        message: 'This patron has high engagement',
      };

      createTrackingAlertSpy.mockResolvedValueOnce({
        success: true,
        data: { id: 'alert-1' },
      });

      await service.createTrackingAlert(inputData, 'admin@example.com');

      expect(createTrackingAlertSpy).toHaveBeenCalledWith(
        expect.objectContaining({
          createdBy: 'admin@example.com',
        })
      );
    });

    it('should convert expiresAt string to Date', async () => {
      const inputData = {
        entityType: 'member',
        entityId: 'member-123',
        entityEmail: 'john@example.com',
        alertType: 'stale',
        title: 'Stale member',
        message: 'No engagement',
        expiresAt: '2026-12-31T23:59:59Z',
      };

      createTrackingAlertSpy.mockResolvedValueOnce({
        success: true,
        data: { id: 'alert-1' },
      });

      await service.createTrackingAlert(inputData, 'admin@example.com');

      expect(createTrackingAlertSpy).toHaveBeenCalledWith(
        expectObjectContaining({
          expiresAt: expectAny(Date),
        })
      );
    });

    it('should use default severity if not provided', async () => {
      const inputData = {
        entityType: 'member',
        entityId: 'member-123',
        entityEmail: 'john@example.com',
        alertType: 'needs_followup',
        title: 'Follow up',
        message: 'Contact required',
        // severity not provided, should default to 'medium'
      };

      createTrackingAlertSpy.mockResolvedValueOnce({
        success: true,
        data: { id: 'alert-1' },
      });

      await service.createTrackingAlert(inputData, 'admin@example.com');

      expect(createTrackingAlertSpy).toHaveBeenCalled();
    });

    it('should throw BadRequestException for invalid alert type', async () => {
      const inputData = {
        entityType: 'member',
        entityId: 'member-123',
        entityEmail: 'john@example.com',
        alertType: 'invalid_type',
        title: 'Test',
        message: 'Test message',
      };

      await expectRejection(
        service.createTrackingAlert(inputData, 'admin@example.com'),
        BadRequestException,
      );
    });

    it('should throw BadRequestException for missing required fields', async () => {
      const inputData = {
        entityType: 'member',
        entityId: 'member-123',
        // missing entityEmail
        alertType: 'needs_followup',
        title: 'Test',
        message: 'Test message',
      };

      await expectRejection(
        service.createTrackingAlert(inputData, 'admin@example.com'),
        BadRequestException,
      );
    });

    it('should throw BadRequestException on storage error', async () => {
      const inputData = {
        entityType: 'member',
        entityId: 'member-123',
        entityEmail: 'john@example.com',
        alertType: 'stale',
        title: 'Stale',
        message: 'No activity',
      };

      createTrackingAlertSpy.mockResolvedValueOnce({
        success: false,
        error: new Error('Save failed'),
      });

      await expectRejection(
        service.createTrackingAlert(inputData, 'admin@example.com'),
        BadRequestException,
      );
    });
  });

  describe('updateTrackingAlert', () => {
    it('should update alert to mark as read', async () => {
      const updateData = {
        isRead: true,
      };

      const updatedAlert = {
        id: 'alert-1',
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
      };

      updateTrackingAlertSpy.mockResolvedValueOnce({
        success: true,
        data: updatedAlert,
      });

      const result = await service.updateTrackingAlert('alert-1', updateData, 'admin@example.com');

      expect(result).toEqual({
        success: true,
        data: updatedAlert,
      });
    });

    it('should update alert to mark as resolved and include resolvedBy', async () => {
      const updateData = {
        isResolved: true,
        resolved: true, // The service checks this property
      };

      updateTrackingAlertSpy.mockResolvedValueOnce({
        success: true,
        data: { id: 'alert-1' },
      });

      await service.updateTrackingAlert('alert-1', updateData, 'admin@example.com');

      expect(updateTrackingAlertSpy).toHaveBeenCalledWith(
        'alert-1',
        expect.objectContaining({
          isResolved: true,
          resolvedBy: 'admin@example.com',
        })
      );
    });

    it('should not include resolvedBy when not marking as resolved', async () => {
      const updateData = {
        isRead: true,
      };

      updateTrackingAlertSpy.mockResolvedValueOnce({
        success: true,
        data: { id: 'alert-1' },
      });

      await service.updateTrackingAlert('alert-1', updateData, 'admin@example.com');

      expect(updateTrackingAlertSpy).toHaveBeenCalledWith('alert-1', {
        isRead: true,
      });
    });

    it('should throw NotFoundException when alert not found', async () => {
      const updateData = {
        isRead: true,
      };

      updateTrackingAlertSpy.mockResolvedValueOnce({
        success: false,
        error: new Error('Alert not found'),
      });

      await expectRejection(
        service.updateTrackingAlert('nonexistent-id', updateData, 'admin@example.com'),
        NotFoundException,
      );
    });

    it('should throw BadRequestException for invalid data', async () => {
      const updateData = {
        isRead: 'invalid', // should be boolean
      };

      await expectRejection(
        service.updateTrackingAlert('alert-1', updateData, 'admin@example.com'),
        BadRequestException,
      );
    });
  });

  describe('generateTrackingAlerts', () => {
    it('should generate alerts successfully', async () => {
      const generationResult = {
        created: 12,
        errors: 0,
      };

      generateTrackingAlertsSpy.mockResolvedValueOnce({
        success: true,
        data: generationResult,
      });

      getTrackingAlertsSpy.mockResolvedValueOnce({
        success: true,
        data: [],
      });

      const result = await service.generateTrackingAlerts();

      expect(result).toEqual({
        success: true,
        data: generationResult,
        message: '12 alertes créées, 0 erreurs',
      });
    });

    it('should log critical alerts when alerts are created', async () => {
      const generationResult = {
        created: 5,
        errors: 1,
      };

      const criticalAlerts = [
        {
          id: 'alert-crit-1',
          entityType: 'member',
          entityId: 'member-999',
          entityEmail: 'critical@example.com',
          alertType: 'stale',
          severity: 'critical',
          title: 'Critical: No activity',
          message: 'Member completely inactive',
          isRead: false,
          isResolved: false,
          createdAt: new Date(),
        },
      ];

      generateTrackingAlertsSpy.mockResolvedValueOnce({
        success: true,
        data: generationResult,
      });

      getTrackingAlertsSpy.mockResolvedValueOnce({
        success: true,
        data: criticalAlerts,
      });

      const loggerSpy = spyOn(console, 'log').mockImplementation(() => {});

      const result = await service.generateTrackingAlerts();

      expect(result.data.created).toBe(5);
      expect(getTrackingAlertsSpy).toHaveBeenCalledWith(
        expect.objectContaining({
          severity: 'critical',
          isResolved: false,
          limit: 10,
        })
      );

      loggerSpy.mockRestore();
    });

    it('should not query critical alerts when no alerts created', async () => {
      const generationResult = {
        created: 0,
        errors: 0,
      };

      generateTrackingAlertsSpy.mockResolvedValueOnce({
        success: true,
        data: generationResult,
      });

      const result = await service.generateTrackingAlerts();

      expect(result.data.created).toBe(0);
      expect(getTrackingAlertsSpy).not.toHaveBeenCalled();
    });

    it('should handle errors during critical alerts lookup gracefully', async () => {
      const generationResult = {
        created: 3,
        errors: 0,
      };

      generateTrackingAlertsSpy.mockResolvedValueOnce({
        success: true,
        data: generationResult,
      });

      getTrackingAlertsSpy.mockResolvedValueOnce({
        success: false,
        error: new Error('Query failed'),
      });

      const result = await service.generateTrackingAlerts();

      // Should still return success even if critical alerts lookup fails
      expect(result.success).toBe(true);
      expect(result.data.created).toBe(3);
    });

    it('should throw BadRequestException when generation fails', async () => {
      generateTrackingAlertsSpy.mockResolvedValueOnce({
        success: false,
        error: new Error('Generation failed'),
      });

      await expectRejection(service.generateTrackingAlerts(), BadRequestException);
    });

    it('should return correct message format', async () => {
      const generationResult = {
        created: 8,
        errors: 2,
      };

      generateTrackingAlertsSpy.mockResolvedValueOnce({
        success: true,
        data: generationResult,
      });

      getTrackingAlertsSpy.mockResolvedValueOnce({
        success: true,
        data: [],
      });

      const result = await service.generateTrackingAlerts();

      expect(result.message).toBe('8 alertes créées, 2 erreurs');
    });
  });
});
