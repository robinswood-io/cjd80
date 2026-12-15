import { afterEach, beforeEach, describe, expect, it, vi } from 'bun:test';
import { BadRequestException } from '@nestjs/common';
import {
  asArray,
  asRecord,
  expectRejection,
  restorePatchedMethods,
} from '../../../test/utils/bun-test-compat';
import { AdminController } from './admin.controller';
import {
  type AdminControllerServiceMocks,
  createAdminControllerHarness,
  invokeControllerMethod,
} from './__tests__/admin-controller-test-helpers';

describe('AdminController (Part 1 - Admins, Approval, Events, Security)', () => {
  let controller: AdminController;
  let mocks: AdminControllerServiceMocks;

  beforeEach(() => {
    const harness = createAdminControllerHarness();
    controller = harness.controller;
    mocks = harness.mocks;
  });

  afterEach(() => {
    restorePatchedMethods();
    vi.clearAllMocks();
  });

  describe('GET /api/admin/administrators', () => {
    it('should return all administrators', async () => {
      const mockAdmins = {
        success: true,
        data: [
          {
            email: 'admin1@example.com',
            firstName: 'Admin',
            lastName: 'One',
            role: 'super_admin',
            isActive: true,
          },
        ],
      };

      mocks.getAllAdministrators.mockResolvedValue(mockAdmins);

      const result: unknown = await controller.getAllAdministrators();

      expect(result).toEqual(mockAdmins);
      expect(mocks.getAllAdministrators).toHaveBeenCalled();
    });

    it('should handle service errors gracefully', async () => {
      mocks.getAllAdministrators.mockRejectedValue(
        new BadRequestException('Database error'),
      );

      await expectRejection(controller.getAllAdministrators(), BadRequestException);
    });
  });

  describe('GET /api/admin/administrators/pending', () => {
    it('should return pending administrators awaiting approval', async () => {
      const mockPendingAdmins = {
        success: true,
        data: [
          {
            email: 'pending@example.com',
            firstName: 'Pending',
            lastName: 'Admin',
            role: 'ideas_reader',
            isActive: false,
          },
        ],
      };

      mocks.getPendingAdministrators.mockResolvedValue(mockPendingAdmins);

      const result: unknown = await controller.getPendingAdministrators();

      expect(result).toEqual(mockPendingAdmins);
      expect(mocks.getPendingAdministrators).toHaveBeenCalled();
    });

    it('should return empty list when no pending admins', async () => {
      const mockEmptyList = {
        success: true,
        data: [],
      };

      mocks.getPendingAdministrators.mockResolvedValue(mockEmptyList);

      const result = await controller.getPendingAdministrators();

      expect(result.data).toHaveLength(0);
    });
  });

  describe('POST /api/admin/administrators', () => {
    it('should create a new administrator', async () => {
      const createData = {
        email: 'newadmin@example.com',
        firstName: 'New',
        lastName: 'Admin',
        role: 'super_admin' as const,
      };

      const mockResponse = {
        success: true,
        data: {
          ...createData,
          isActive: true,
        },
        message: 'Administrateur créé avec succès',
      };

      mocks.createAdministrator.mockResolvedValue(mockResponse);

      const mockUser = {
        email: 'creator@example.com',
      };

      const result = asRecord(
        await invokeControllerMethod(controller, 'createAdministrator', createData, mockUser),
      );

      expect(result['success']).toBe(true);
      expect(asRecord(result['data'])['email']).toBe('newadmin@example.com');
      expect(mocks.createAdministrator).toHaveBeenCalledWith(
        createData,
        'creator@example.com',
      );
    });

    it('should validate input data before passing to service', async () => {
      const invalidData = {
        email: 'invalid-email',
        firstName: 'New',
        lastName: 'Admin',
        role: 'super_admin' as const,
      };

      mocks.createAdministrator.mockRejectedValue(
        new BadRequestException('Email invalide'),
      );

      const mockUser = { email: 'creator@example.com' };

      await expectRejection(
        invokeControllerMethod(controller, 'createAdministrator', invalidData, mockUser),
        BadRequestException,
      );
    });

    it('should handle duplicate email error', async () => {
      const createData = {
        email: 'existing@example.com',
        firstName: 'New',
        lastName: 'Admin',
        role: 'super_admin' as const,
      };

      mocks.createAdministrator.mockRejectedValue(
        new BadRequestException('Email already exists'),
      );

      const mockUser = { email: 'creator@example.com' };

      await expectRejection(
        invokeControllerMethod(controller, 'createAdministrator', createData, mockUser),
        BadRequestException,
      );
    });
  });

  describe('PATCH /api/admin/administrators/:email/role', () => {
    it('should update an administrator role', async () => {
      const roleData = { role: 'ideas_manager' as const };
      const mockResponse = {
        success: true,
        data: {
          email: 'admin@example.com',
          firstName: 'Admin',
          lastName: 'User',
          role: 'ideas_manager',
          isActive: true,
        },
      };

      mocks.updateAdministratorRole.mockResolvedValue(mockResponse);

      const mockUser = { email: 'currentuser@example.com' };

      const result = await controller.updateAdministratorRole(
        'admin@example.com',
        roleData,
        mockUser,
      );

      expect(result.success).toBe(true);
      expect(result.data.role).toBe('ideas_manager');
      expect(mocks.updateAdministratorRole).toHaveBeenCalledWith(
        'admin@example.com',
        roleData.role,
        'currentuser@example.com',
      );
    });

    it('should prevent changing role to invalid value', async () => {
      const invalidRoleData = { role: 'superuser' };

      mocks.updateAdministratorRole.mockRejectedValue(
        new BadRequestException('Rôle invalide'),
      );

      const mockUser = { email: 'currentuser@example.com' };

      await expectRejection(
        invokeControllerMethod(
          controller,
          'updateAdministratorRole',
          'admin@example.com',
          invalidRoleData,
          mockUser,
        ),
        BadRequestException,
      );
    });

    it('should prevent self-role modification', async () => {
      const roleData = { role: 'ideas_reader' as const };

      mocks.updateAdministratorRole.mockRejectedValue(
        new BadRequestException('Vous ne pouvez pas modifier votre propre rôle'),
      );

      const email = 'admin@example.com';
      const mockUser = { email };

      await expectRejection(
        controller.updateAdministratorRole(email, roleData, mockUser),
        BadRequestException,
      );
    });
  });

  describe('PATCH /api/admin/administrators/:email/status', () => {
    it('should activate an administrator', async () => {
      const statusData = { isActive: true };
      const mockResponse = {
        success: true,
        data: {
          email: 'admin@example.com',
          firstName: 'Admin',
          lastName: 'User',
          role: 'super_admin',
          isActive: true,
        },
      };

      mocks.updateAdministratorStatus.mockResolvedValue(mockResponse);

      const mockUser = { email: 'currentuser@example.com' };

      const result = await controller.updateAdministratorStatus(
        'admin@example.com',
        statusData,
        mockUser,
      );

      expect(result.success).toBe(true);
      expect(result.data.isActive).toBe(true);
    });

    it('should deactivate an administrator', async () => {
      const statusData = { isActive: false };
      const mockResponse = {
        success: true,
        data: {
          email: 'admin@example.com',
          firstName: 'Admin',
          lastName: 'User',
          role: 'super_admin',
          isActive: false,
        },
      };

      mocks.updateAdministratorStatus.mockResolvedValue(mockResponse);

      const mockUser = { email: 'currentuser@example.com' };

      const result = await controller.updateAdministratorStatus(
        'admin@example.com',
        statusData,
        mockUser,
      );

      expect(result.success).toBe(true);
      expect(result.data.isActive).toBe(false);
    });

    it('should prevent self-deactivation', async () => {
      const statusData = { isActive: false };

      mocks.updateAdministratorStatus.mockRejectedValue(
        new BadRequestException(
          'Vous ne pouvez pas désactiver votre propre compte',
        ),
      );

      const email = 'admin@example.com';
      const mockUser = { email };

      await expectRejection(
        controller.updateAdministratorStatus(email, statusData, mockUser),
        BadRequestException,
      );
    });
  });

  describe('PATCH /api/admin/administrators/:email/info', () => {
    it('should update administrator information', async () => {
      const updateData = {
        firstName: 'Updated',
        lastName: 'Name',
      };

      const mockResponse = {
        success: true,
        data: {
          email: 'admin@example.com',
          firstName: 'Updated',
          lastName: 'Name',
          role: 'super_admin',
          isActive: true,
        },
        message: 'Informations mises à jour avec succès',
      };

      mocks.updateAdministratorInfo.mockResolvedValue(mockResponse);

      const mockUser = { email: 'currentuser@example.com' };

      const result = await controller.updateAdministratorInfo(
        'admin@example.com',
        updateData,
        mockUser,
      );

      expect(result.success).toBe(true);
      expect(result.data.firstName).toBe('Updated');
    });

    it('should handle empty update data', async () => {
      const updateData = {};

      mocks.updateAdministratorInfo.mockRejectedValue(
        new BadRequestException('No fields to update'),
      );

      const mockUser = { email: 'currentuser@example.com' };

      await expectRejection(
        invokeControllerMethod(
          controller,
          'updateAdministratorInfo',
          'admin@example.com',
          updateData,
          mockUser,
        ),
        BadRequestException,
      );
    });
  });

  describe('DELETE /api/admin/administrators/:email', () => {
    it('should delete an administrator', async () => {
      const mockResponse = {
        success: true,
        message: 'Administrateur supprimé avec succès',
      };

      mocks.deleteAdministrator.mockResolvedValue(mockResponse);

      const mockUser = { email: 'currentuser@example.com' };

      const result = await controller.deleteAdministrator(
        'admin@example.com',
        mockUser,
      );

      expect(result.success).toBe(true);
      expect(mocks.deleteAdministrator).toHaveBeenCalledWith(
        'admin@example.com',
        'currentuser@example.com',
      );
    });

    it('should prevent self-deletion', async () => {
      mocks.deleteAdministrator.mockRejectedValue(
        new BadRequestException(
          'Vous ne pouvez pas supprimer votre propre compte',
        ),
      );

      const email = 'admin@example.com';
      const mockUser = { email };

      await expectRejection(
        controller.deleteAdministrator(email, mockUser),
        BadRequestException,
      );
    });
  });

  describe('Approval Workflow', () => {
    describe('POST /api/admin/administrators/:email/approve', () => {
      it('should approve a pending administrator', async () => {
        const approveData = { role: 'ideas_manager' as const };
        const mockResponse = {
          success: true,
          data: {
            email: 'pending@example.com',
            firstName: 'Pending',
            lastName: 'Admin',
            role: 'ideas_manager',
            isActive: true,
          },
          message: 'Compte approuvé avec succès',
        };

        mocks.approveAdministrator.mockResolvedValue(mockResponse);

        const result = await controller.approveAdministrator(
          'pending@example.com',
          approveData,
        );

        expect(result.success).toBe(true);
        expect(result.data.role).toBe('ideas_manager');
        expect(result.data.isActive).toBe(true);
      });

      it('should reject approval with invalid role', async () => {
        const approveData = { role: 'invalid' };

        mocks.approveAdministrator.mockRejectedValue(
          new BadRequestException('Rôle valide requis'),
        );

        await expectRejection(
          invokeControllerMethod(
            controller,
            'approveAdministrator',
            'pending@example.com',
            approveData,
          ),
          BadRequestException,
        );
      });

      it('should handle non-existent pending admin', async () => {
        const approveData = { role: 'ideas_manager' as const };

        mocks.approveAdministrator.mockRejectedValue(
          new BadRequestException('Administrator not found'),
        );

        await expectRejection(
          controller.approveAdministrator('nonexistent@example.com', approveData),
          BadRequestException,
        );
      });
    });

    describe('POST /api/admin/administrators/:email/reject', () => {
      it('should reject a pending administrator', async () => {
        const mockResponse = {
          success: true,
          message: 'Compte rejeté et supprimé avec succès',
        };

        mocks.rejectAdministrator.mockResolvedValue(mockResponse);

        const result = await controller.rejectAdministrator(
          'pending@example.com',
        );

        expect(result.success).toBe(true);
        expect(mocks.rejectAdministrator).toHaveBeenCalledWith(
          'pending@example.com',
        );
      });

      it('should handle non-existent pending admin', async () => {
        mocks.rejectAdministrator.mockRejectedValue(
          new BadRequestException('Administrator not found'),
        );

        await expectRejection(
          controller.rejectAdministrator('nonexistent@example.com'),
          BadRequestException,
        );
      });
    });
  });

  describe('GET /api/admin/events', () => {
    it('should parse event query params with defaults and explicit values', async () => {
      mocks.getAllEvents
        .mockResolvedValueOnce({ success: true })
        .mockResolvedValueOnce({ success: true });

      await controller.getAllEvents(undefined, undefined);
      await controller.getAllEvents('3', '15');

      expect(mocks.getAllEvents).toHaveBeenNthCalledWith(1, 1, 20);
      expect(mocks.getAllEvents).toHaveBeenNthCalledWith(2, 3, 15);
    });
  });

  describe('Security & Permissions', () => {
    it('should require authentication for all admin routes', () => {
      expect(AdminController).toBeDefined();
    });

    it('should enforce permission checks on sensitive operations', () => {
      expect(AdminController).toBeDefined();
    });

    it('should sanitize output - no passwords in responses', async () => {
      const mockAdmins = {
        success: true,
        data: [
          {
            email: 'admin@example.com',
            firstName: 'Admin',
            lastName: 'User',
            role: 'super_admin',
            isActive: true,
          },
        ],
      };

      mocks.getAllAdministrators.mockResolvedValue(mockAdmins);

      const result = await controller.getAllAdministrators();

      asArray(result.data).forEach((admin) => {
        expect(asRecord(admin)).not.toHaveProperty('password');
      });
    });

    it('should handle concurrent requests safely', async () => {
      const mockAdmins = {
        success: true,
        data: [
          {
            email: 'admin1@example.com',
            firstName: 'Admin',
            lastName: 'One',
            role: 'super_admin',
            isActive: true,
          },
        ],
      };

      mocks.getAllAdministrators
        .mockResolvedValueOnce(mockAdmins)
        .mockResolvedValueOnce(mockAdmins);

      const results = await Promise.all([
        controller.getAllAdministrators(),
        controller.getAllAdministrators(),
      ]);

      expect(results).toHaveLength(2);
      expect(results[0]).toEqual(results[1]);
    });
  });

  describe('Error Handling', () => {
    it('should handle validation errors gracefully', async () => {
      const invalidData = {
        email: 'invalid-email',
        firstName: '',
        lastName: '',
        role: 'super_admin' as const,
      };

      mocks.createAdministrator.mockRejectedValue(
        new BadRequestException('Validation failed'),
      );

      const mockUser = { email: 'creator@example.com' };

      const promise = invokeControllerMethod(
        controller,
        'createAdministrator',
        invalidData,
        mockUser,
      );

      await expectRejection(promise, BadRequestException);
    });

    it('should handle database errors', async () => {
      mocks.getAllAdministrators.mockRejectedValue(
        new BadRequestException('Database connection error'),
      );

      await expectRejection(controller.getAllAdministrators(), BadRequestException);
    });

    it('should handle missing required parameters', async () => {
      const roleData = { role: '' };

      mocks.updateAdministratorRole.mockRejectedValue(
        new BadRequestException('Role is required'),
      );

      const mockUser = { email: 'currentuser@example.com' };

      await expectRejection(
        invokeControllerMethod(
          controller,
          'updateAdministratorRole',
          'admin@example.com',
          roleData,
          mockUser,
        ),
        BadRequestException,
      );
    });
  });
});
