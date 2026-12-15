import { afterEach, beforeEach, describe, expect, it, vi } from 'bun:test';
import { BadRequestException } from '@nestjs/common';
import { asRecord, expectRejection, restorePatchedMethods } from '../../../../test/utils/bun-test-compat';
import type { AdminService } from '../admin.service';
import {
  createAdminServiceHarness,
  type AdminStorageMocks,
} from './admin-service-test-helpers';

describe('AdminService (Part 3 - Administrator CRUD & RBAC)', () => {
  let adminService: AdminService;
  let storageMocks: AdminStorageMocks;

  beforeEach(() => {
    const harness = createAdminServiceHarness();
    adminService = harness.adminService;
    storageMocks = harness.storageMocks;
  });

  afterEach(() => {
    restorePatchedMethods();
    vi.clearAllMocks();
  });

  describe('Administrator Management - CRUD', () => {
    describe('getAllAdministrators', () => {
      it('should return all administrators with passwords sanitized', async () => {
        const mockAdmins = [
          {
            email: 'admin1@example.com',
            firstName: 'Admin',
            lastName: 'One',
            role: 'super_admin',
            isActive: true,
            password: 'hashed_password_1',
          },
          {
            email: 'admin2@example.com',
            firstName: 'Admin',
            lastName: 'Two',
            role: 'ideas_manager',
            isActive: true,
            password: 'hashed_password_2',
          },
        ];

        storageMocks.getAllAdmins.mockResolvedValue({
          success: true,
          data: mockAdmins,
        });

        const result = await adminService.getAllAdministrators();

        expect(result.success).toBe(true);
        expect(result.data).toHaveLength(2);
        expect(asRecord(result.data[0])['password']).toBeUndefined();
        expect(result.data[0]?.email).toBe('admin1@example.com');
        expect(result.data[1]?.role).toBe('ideas_manager');
      });

      it('should throw BadRequestException on storage error', async () => {
        const error = new Error('Database error');
        storageMocks.getAllAdmins.mockResolvedValue({
          success: false,
          error,
        });

        await expectRejection(adminService.getAllAdministrators(), BadRequestException,);
      });
    });

    describe('getPendingAdministrators', () => {
      it('should return pending administrators for approval', async () => {
        const mockPendingAdmins = [
          {
            email: 'pending@example.com',
            firstName: 'Pending',
            lastName: 'Admin',
            role: 'ideas_reader',
            isActive: false,
            password: 'hashed_password_3',
          },
        ];

        storageMocks.getPendingAdmins.mockResolvedValue({
          success: true,
          data: mockPendingAdmins,
        });

        const result = await adminService.getPendingAdministrators();

        expect(result.success).toBe(true);
        expect(result.data).toHaveLength(1);
        expect(result.data[0]?.email).toBe('pending@example.com');
        expect(asRecord(result.data[0])['password']).toBeUndefined();
      });

      it('should throw BadRequestException when storage fails', async () => {
        const error = new Error('Database error');
        storageMocks.getPendingAdmins.mockResolvedValue({
          success: false,
          error,
        });

        await expectRejection(adminService.getPendingAdministrators(), BadRequestException,);
      });
    });

    describe('createAdministrator', () => {
      it('should create a new administrator with valid data', async () => {
        const createData = {
          email: 'newadmin@example.com',
          firstName: 'New',
          lastName: 'Admin',
          role: 'super_admin',
        };

        const mockCreatedAdmin = {
          ...createData,
          isActive: true,
          password: undefined,
        };

        storageMocks.createUser.mockResolvedValue({
          success: true,
          data: mockCreatedAdmin,
        });

        const result = await adminService.createAdministrator(
          createData,
          'creator@example.com',
        );

        expect(result.success).toBe(true);
        expect(result.data.email).toBe('newadmin@example.com');
        expect(result.data.role).toBe('super_admin');
        expect(result.message).toContain('succès');
      });

      it('should throw BadRequestException with invalid data', async () => {
        const invalidData = {
          email: 'newadmin@example.com',
          // Missing firstName, lastName, role
        };

        await expectRejection(
          adminService.createAdministrator(invalidData, 'creator@example.com'), BadRequestException);
      });

      it('should throw BadRequestException when storage fails', async () => {
        const createData = {
          email: 'newadmin@example.com',
          firstName: 'New',
          lastName: 'Admin',
          role: 'admin',
        };

        const error = new Error('Email already exists');
        storageMocks.createUser.mockResolvedValue({
          success: false,
          error,
        });

        await expectRejection(
          adminService.createAdministrator(createData, 'creator@example.com'), BadRequestException);
      });

      it('should fallback to Unknown error when createUser fails without error payload', async () => {
        const createData = {
          email: 'newadmin@example.com',
          firstName: 'New',
          lastName: 'Admin',
          role: 'super_admin',
        };

        storageMocks.createUser.mockResolvedValue({
          success: false,
        });

        await expectRejection(
          adminService.createAdministrator(createData, 'creator@example.com'), 'Unknown error');
      });

      it('should throw explicit required-fields message when parsed admin data is incomplete', async () => {
        await expectRejection(
          adminService.createAdministrator(
            {
              email: 'newadmin@example.com',
              firstName: '',
              lastName: 'Admin',
              role: 'super_admin',
            },
            'creator@example.com',
          ), BadRequestException);
      });

      it('iteration43: should throw required-fields message when schema transform empties firstName', async () => {
        await expectRejection(
          adminService.createAdministrator(
            {
              email: 'newadmin@example.com',
              firstName: '<>',
              lastName: 'Admin',
              role: 'super_admin',
            },
            'creator@example.com',
          ), 'Tous les champs sont requis');
      });

      it('should rethrow non-zod errors from createAdministrator catch branch', async () => {
        const createData = {
          email: 'newadmin@example.com',
          firstName: 'New',
          lastName: 'Admin',
          role: 'super_admin',
        };

        storageMocks.createUser.mockRejectedValue(new Error('create user crashed'));

        await expectRejection(
          adminService.createAdministrator(createData, 'creator@example.com'), 'create user crashed');
      });
    });

    describe('deleteAdministrator', () => {
      it('should delete an administrator', async () => {
        storageMocks.deleteAdmin.mockResolvedValue({
          success: true,
        });

        const result = await adminService.deleteAdministrator(
          'admin@example.com',
          'currentuser@example.com',
        );

        expect(result.success).toBe(true);
        expect(result.message).toContain('succès');
        expect(storageMocks.deleteAdmin).toHaveBeenCalledWith(
          'admin@example.com',
        );
      });

      it('should throw error when trying to delete self', async () => {
        const email = 'currentuser@example.com';

        await expectRejection(
          adminService.deleteAdministrator(email, email), BadRequestException);

        expect(storageMocks.deleteAdmin).not.toHaveBeenCalled();
      });

      it('should throw BadRequestException on storage error', async () => {
        const error = new Error('Database error');
        storageMocks.deleteAdmin.mockResolvedValue({
          success: false,
          error,
        });

        await expectRejection(
          adminService.deleteAdministrator(
            'admin@example.com',
            'currentuser@example.com',
          ), BadRequestException);
      });
    });
  });

  // ===== Tests des Permissions RBAC =====

  describe('Administrator Permissions - RBAC', () => {
    describe('updateAdministratorRole', () => {
      it('should update an administrator role', async () => {
        const mockUpdatedAdmin = {
          email: 'admin@example.com',
          firstName: 'Admin',
          lastName: 'User',
          role: 'ideas_manager',
          isActive: true,
        };

        storageMocks.updateAdminRole.mockResolvedValue({
          success: true,
          data: mockUpdatedAdmin,
        });

        const result = await adminService.updateAdministratorRole(
          'admin@example.com',
          'ideas_manager',
          'currentuser@example.com',
        );

        expect(result.success).toBe(true);
        expect(result.data.role).toBe('ideas_manager');
        expect(storageMocks.updateAdminRole).toHaveBeenCalledWith(
          'admin@example.com',
          'ideas_manager',
        );
      });

      it('should prevent self-role modification', async () => {
        const email = 'admin@example.com';

        await expectRejection(
          adminService.updateAdministratorRole(email, 'moderator', email), BadRequestException);

        expect(storageMocks.updateAdminRole).not.toHaveBeenCalled();
      });

      it('should throw error for invalid role', async () => {
        const invalidRole = 'invalid_role'; // Invalid role

        await expectRejection(
          adminService.updateAdministratorRole(
            'admin@example.com',
            invalidRole,
            'currentuser@example.com',
          ), BadRequestException);
      });

      it('should throw explicit message when role is missing after parsing', async () => {
        await expectRejection(
          adminService.updateAdministratorRole(
            'admin@example.com',
            undefined,
            'currentuser@example.com',
          ), 'Le rôle est requis');
      });

      it('should throw BadRequestException on storage error', async () => {
        const error = new Error('Update failed');
        storageMocks.updateAdminRole.mockResolvedValue({
          success: false,
          error,
        });

        await expectRejection(
          adminService.updateAdministratorRole(
            'admin@example.com',
            'admin',
            'currentuser@example.com',
          ), BadRequestException);
      });

      it('should fallback to Unknown error when role update fails without error payload', async () => {
        storageMocks.updateAdminRole.mockResolvedValue({
          success: false,
        });

        await expectRejection(
          adminService.updateAdministratorRole(
            'admin@example.com',
            'super_admin',
            'currentuser@example.com',
          ), 'Unknown error');
      });
    });

    describe('updateAdministratorStatus', () => {
      it('should activate an administrator', async () => {
        const mockUpdatedAdmin = {
          id: '1',
          email: 'admin@example.com',
          firstName: 'Admin',
          lastName: 'User',
          role: 'admin',
          isActive: true,
        };

        storageMocks.updateAdminStatus.mockResolvedValue({
          success: true,
          data: mockUpdatedAdmin,
        });

        const result = await adminService.updateAdministratorStatus(
          'admin@example.com',
          true,
          'currentuser@example.com',
        );

        expect(result.success).toBe(true);
        expect(result.data.isActive).toBe(true);
      });

      it('should deactivate an administrator', async () => {
        const mockUpdatedAdmin = {
          id: '1',
          email: 'admin@example.com',
          firstName: 'Admin',
          lastName: 'User',
          role: 'admin',
          isActive: false,
        };

        storageMocks.updateAdminStatus.mockResolvedValue({
          success: true,
          data: mockUpdatedAdmin,
        });

        const result = await adminService.updateAdministratorStatus(
          'admin@example.com',
          false,
          'currentuser@example.com',
        );

        expect(result.success).toBe(true);
        expect(result.data.isActive).toBe(false);
      });

      it('should prevent self-deactivation', async () => {
        const email = 'admin@example.com';

        await expectRejection(
          adminService.updateAdministratorStatus(email, false, email), BadRequestException);

        expect(storageMocks.updateAdminStatus).not.toHaveBeenCalled();
      });

      it('should throw error when invalid status type provided', async () => {
        await expectRejection(
          adminService.updateAdministratorStatus(
            'admin@example.com',
            'invalid',
            'currentuser@example.com',
          ), BadRequestException);
      });

      it('should throw explicit message when isActive is missing after parsing', async () => {
        await expectRejection(
          adminService.updateAdministratorStatus(
            'admin@example.com',
            undefined,
            'currentuser@example.com',
          ), 'Le statut actif est requis');
      });

      it('should fallback to Unknown error when status update fails without error payload', async () => {
        storageMocks.updateAdminStatus.mockResolvedValue({
          success: false,
        });

        await expectRejection(
          adminService.updateAdministratorStatus(
            'admin@example.com',
            true,
            'currentuser@example.com',
          ), 'Unknown error');
      });
    });

    describe('approveAdministrator', () => {
      it('should approve a pending administrator with role assignment', async () => {
        const mockApprovedAdmin = {
          email: 'pending@example.com',
          firstName: 'Pending',
          lastName: 'Admin',
          role: 'ideas_manager',
          isActive: true,
        };

        storageMocks.approveAdmin.mockResolvedValue({
          success: true,
          data: mockApprovedAdmin,
        });

        const result = await adminService.approveAdministrator(
          'pending@example.com',
          'ideas_manager',
        );

        expect(result.success).toBe(true);
        expect(result.data.role).toBe('ideas_manager');
        expect(result.data.isActive).toBe(true);
        expect(result.message).toContain('succès');
      });

      it('should throw error for missing role', async () => {
        await expectRejection(
          adminService.approveAdministrator('pending@example.com', null), BadRequestException);

        expect(storageMocks.approveAdmin).not.toHaveBeenCalled();
      });

      it('should throw error for invalid role', async () => {
        await expectRejection(
          adminService.approveAdministrator(
            'pending@example.com',
            'invalid_role',
          ), BadRequestException);
      });

      it('should throw BadRequestException on storage error', async () => {
        const error = new Error('Approval failed');
        storageMocks.approveAdmin.mockResolvedValue({
          success: false,
          error,
        });

        await expectRejection(
          adminService.approveAdministrator('pending@example.com', 'super_admin'), BadRequestException);
      });
    });

    describe('rejectAdministrator', () => {
      it('should reject a pending administrator (delete)', async () => {
        storageMocks.deleteAdmin.mockResolvedValue({
          success: true,
        });

        const result = await adminService.rejectAdministrator(
          'pending@example.com',
        );

        expect(result.success).toBe(true);
        expect(result.message).toContain('supprimé');
        expect(storageMocks.deleteAdmin).toHaveBeenCalledWith(
          'pending@example.com',
        );
      });

      it('should throw BadRequestException on storage error', async () => {
        const error = new Error('Rejection failed');
        storageMocks.deleteAdmin.mockResolvedValue({
          success: false,
          error,
        });

        await expectRejection(
          adminService.rejectAdministrator('pending@example.com'), BadRequestException);
      });
    });

    describe('updateAdministratorInfo', () => {
      it('should update administrator information', async () => {
        const updateData = {
          firstName: 'Updated',
          lastName: 'Name',
        };

        const mockUpdatedAdmin = {
          id: '1',
          email: 'admin@example.com',
          firstName: 'Updated',
          lastName: 'Name',
          role: 'admin',
          isActive: true,
        };

        storageMocks.updateAdminInfo.mockResolvedValue({
          success: true,
          data: mockUpdatedAdmin,
        });

        const result = await adminService.updateAdministratorInfo(
          'admin@example.com',
          updateData,
          'currentuser@example.com',
        );

        expect(result.success).toBe(true);
        expect(result.data.firstName).toBe('Updated');
        expect(result.message).toContain('succès');
      });

      it('should prevent self-info modification', async () => {
        const email = 'admin@example.com';
        const updateData = { firstName: 'Updated' };

        await expectRejection(
          adminService.updateAdministratorInfo(email, updateData, email), BadRequestException);

        expect(storageMocks.updateAdminInfo).not.toHaveBeenCalled();
      });

      it('should throw BadRequestException with invalid data', async () => {
        const invalidData = {
          firstName: '', // Empty name
        };

        await expectRejection(
          adminService.updateAdministratorInfo(
            'admin@example.com',
            invalidData,
            'currentuser@example.com',
          ), BadRequestException);
      });

      it('should throw BadRequestException on storage error', async () => {
        const updateData = { firstName: 'Updated' };
        const error = new Error('Update failed');
        storageMocks.updateAdminInfo.mockResolvedValue({
          success: false,
          error,
        });

        await expectRejection(
          adminService.updateAdministratorInfo(
            'admin@example.com',
            updateData,
            'currentuser@example.com',
          ), BadRequestException);
      });

      it('should fallback to Unknown error when info update fails without error payload', async () => {
        storageMocks.updateAdminInfo.mockResolvedValue({
          success: false,
        });

        await expectRejection(
          adminService.updateAdministratorInfo(
            'admin@example.com',
            { firstName: 'Updated', lastName: 'Name' },
            'currentuser@example.com',
          ), 'Unknown error');
      });

      it('should rethrow non-zod errors thrown by storage in updateAdministratorInfo', async () => {
        storageMocks.updateAdminInfo.mockRejectedValue(new Error('storage crashed'));

        await expectRejection(
          adminService.updateAdministratorInfo(
            'admin@example.com',
            { firstName: 'Updated', lastName: 'Name' },
            'currentuser@example.com',
          ), 'storage crashed');
      });
    });
  });

  // ===== Tests de la Création d'Administrateur =====

});
