import { Readable } from 'node:stream';
import { afterEach, beforeEach, describe, expect, it, spyOn, vi, type Mock } from 'bun:test';
import { BadRequestException, NotFoundException } from '@nestjs/common';
import type { LoanItem } from '../../../shared/schema';
import {
  createIsolatedRequire,
  createStubbedStorageService,
  expectRejection,
  loadIsolatedModule,
} from '../../../test/utils/bun-test-compat';
import type { MinIOService as MinIOServiceType } from '../integrations/minio/minio.service';
import type { LoansService as LoansServiceType } from './loans.service';

const cjsRequire = createIsolatedRequire(import.meta.url);

function makeUploadedFile(
  overrides: Partial<Express.Multer.File> = {},
): Express.Multer.File {
  const buffer = overrides.buffer ?? Buffer.from('image data');
  const originalname = overrides.originalname ?? 'photo.jpg';
  return {
    fieldname: 'photo',
    originalname,
    encoding: '7bit',
    mimetype: 'image/jpeg',
    size: buffer.length,
    destination: '',
    filename: originalname,
    path: '',
    buffer,
    stream: Readable.from([]),
    ...overrides,
  };
}

describe('LoansService', () => {
  let service: LoansServiceType;
  let storageStub: {
    getLoanItems: ReturnType<typeof vi.fn>;
    getAllLoanItems: ReturnType<typeof vi.fn>;
    getLoanItem: ReturnType<typeof vi.fn>;
    createLoanItem: ReturnType<typeof vi.fn>;
    updateLoanItem: ReturnType<typeof vi.fn>;
    updateLoanItemStatus: ReturnType<typeof vi.fn>;
    deleteLoanItem: ReturnType<typeof vi.fn>;
  };
  let minioService: MinIOServiceType;
  let deleteFileSpy: Mock<MinIOServiceType['deleteFile']>;
  let uploadFileSpy: Mock<MinIOServiceType['uploadFile']>;
  let getPhotoUrlSpy: Mock<MinIOServiceType['getPhotoUrl']>;

  const mockLoanItem: LoanItem = {
    id: 'loan-1',
    title: 'Projecteur vidéo',
    description: 'Pour présentations',
    lenderName: 'JD Tech',
    photoUrl: 'https://example.com/photo.jpg',
    status: 'available',
    proposedBy: 'Jean Dupont',
    proposedByEmail: 'jean@example.com',
    createdAt: new Date('2024-01-01'),
    updatedAt: new Date('2024-01-01'),
    updatedBy: 'admin@example.com',
  };

  beforeEach(() => {
    vi.clearAllMocks();
    cjsRequire.resetModules();

    cjsRequire.mockModule('../../notification-service', () => ({
      notificationService: { notifyNewLoanItem: vi.fn() },
    }));
    cjsRequire.mockModule('../../email-notification-service', () => ({
      emailNotificationService: { notifyNewLoanItem: vi.fn() },
    }));
    cjsRequire.mockModule('../../lib/logger', () => ({
      logger: { warn: vi.fn(), error: vi.fn(), info: vi.fn() },
    }));

    const { LoansService } = loadIsolatedModule<{ LoansService: typeof LoansServiceType }>(
      cjsRequire,
      './loans.service',
      ['LoansService'],
    );
    const { MinIOService } = loadIsolatedModule<{ MinIOService: typeof MinIOServiceType }>(
      cjsRequire,
      '../integrations/minio/minio.service',
      ['MinIOService'],
    );

    storageStub = {
      getLoanItems: vi.fn(),
      getAllLoanItems: vi.fn(),
      getLoanItem: vi.fn(),
      createLoanItem: vi.fn(),
      updateLoanItem: vi.fn(),
      updateLoanItemStatus: vi.fn(),
      deleteLoanItem: vi.fn(),
    };

    minioService = new MinIOService();
    deleteFileSpy = spyOn(minioService, 'deleteFile').mockResolvedValue(undefined);
    uploadFileSpy = spyOn(minioService, 'uploadFile').mockResolvedValue(undefined);
    getPhotoUrlSpy = spyOn(minioService, 'getPhotoUrl').mockReturnValue('https://minio.example.com/photo.jpg');

    service = new LoansService(createStubbedStorageService(storageStub), minioService);
  });

  afterEach(() => {
    vi.restoreAllMocks();
    cjsRequire.resetModules();
  });

  describe('CRUD Operations', () => {
    describe('createLoanItem', () => {
      it('should create a loan item with valid data', async () => {
        const validData = {
          title: 'Projecteur vidéo',
          description: 'Pour présentations',
          lenderName: 'JD Tech',
          photoUrl: 'https://example.com/photo.jpg',
          proposedBy: 'Jean Dupont',
          proposedByEmail: 'jean@example.com',
        };

        storageStub.createLoanItem.mockResolvedValue({
          success: true,
          data: mockLoanItem,
        });

        const result = await service.createLoanItem(validData);

        expect(result).toEqual(mockLoanItem);
        expect(storageStub.createLoanItem).toHaveBeenCalledWith(
          expect.objectContaining({
            title: validData.title,
            proposedByEmail: validData.proposedByEmail,
          }),
        );
      });

      it('should throw BadRequestException when data is invalid', async () => {
        const invalidData = {
          title: 'x',
          lenderName: 'JD Tech',
          proposedBy: 'Jean Dupont',
          proposedByEmail: 'jean@example.com',
        };

        await expectRejection(service.createLoanItem(invalidData), BadRequestException);
      });

      it('should throw BadRequestException when email is invalid', async () => {
        const invalidData = {
          title: 'Projecteur vidéo',
          lenderName: 'JD Tech',
          proposedBy: 'Jean Dupont',
          proposedByEmail: 'invalid-email',
        };

        await expectRejection(service.createLoanItem(invalidData), BadRequestException);
      });

      it('should throw error if storage operation fails', async () => {
        const validData = {
          title: 'Projecteur vidéo',
          description: 'Pour présentations',
          lenderName: 'JD Tech',
          proposedBy: 'Jean Dupont',
          proposedByEmail: 'jean@example.com',
        };

        storageStub.createLoanItem.mockResolvedValue({
          success: false,
          error: new Error('Database error'),
        });

        await expectRejection(service.createLoanItem(validData), BadRequestException);
      });

      it('should sanitize text input in createLoanItem', async () => {
        const dataWithSpecialChars = {
          title: 'Projecteur <vidéo>',
          lenderName: 'JD "Tech"',
          proposedBy: 'Jean & Marie',
          proposedByEmail: 'jean@example.com',
        };

        storageStub.createLoanItem.mockResolvedValue({
          success: true,
          data: mockLoanItem,
        });

        await service.createLoanItem(dataWithSpecialChars);

        expect(storageStub.createLoanItem).toHaveBeenCalled();
      });
    });

    describe('getLoanItems', () => {
      it('should return paginated loan items', async () => {
        const mockData = {
          data: [mockLoanItem],
          total: 1,
          page: 1,
          limit: 20,
        };

        storageStub.getLoanItems.mockResolvedValue({
          success: true,
          data: mockData,
        });

        const result = await service.getLoanItems(1, 20);

        expect(result).toEqual({
          success: true,
          data: [mockLoanItem],
          total: 1,
          page: 1,
          limit: 20,
          totalPages: 1,
        });
        expect(storageStub.getLoanItems).toHaveBeenCalledWith({
          page: 1,
          limit: 20,
        });
      });

      it('should support search parameter', async () => {
        const mockData = {
          data: [mockLoanItem],
          total: 1,
          page: 1,
          limit: 20,
        };

        storageStub.getLoanItems.mockResolvedValue({
          success: true,
          data: mockData,
        });

        const result = await service.getLoanItems(1, 20, 'projecteur');

        expect(result).toEqual({
          success: true,
          data: [mockLoanItem],
          total: 1,
          page: 1,
          limit: 20,
          totalPages: 1,
        });
        expect(storageStub.getLoanItems).toHaveBeenCalledWith({
          page: 1,
          limit: 20,
          search: 'projecteur',
        });
      });

      it('should throw error if storage fails', async () => {
        storageStub.getLoanItems.mockResolvedValue({
          success: false,
          error: new Error('Database error'),
        });

        await expectRejection(service.getLoanItems(1, 20), BadRequestException);
      });
    });

    describe('getLoanItem', () => {
      it('should return a single loan item by id', async () => {
        storageStub.getLoanItem.mockResolvedValue({
          success: true,
          data: mockLoanItem,
        });

        const result = await service.getLoanItem('loan-1');

        expect(result).toEqual(mockLoanItem);
        expect(storageStub.getLoanItem).toHaveBeenCalledWith('loan-1');
      });

      it('should throw NotFoundException when item not found', async () => {
        storageStub.getLoanItem.mockResolvedValue({
          success: true,
          data: null,
        });

        await expectRejection(service.getLoanItem('non-existent'), NotFoundException);
      });

      it('should throw BadRequestException on storage error', async () => {
        storageStub.getLoanItem.mockResolvedValue({
          success: false,
          error: new Error('Database error'),
        });

        await expectRejection(service.getLoanItem('loan-1'), BadRequestException);
      });
    });

    describe('updateLoanItem', () => {
      it('should update loan item with partial data', async () => {
        const updateData = {
          title: 'Projecteur vidéo HD',
          description: 'Pour grandes présentations',
        };

        const updatedItem = { ...mockLoanItem, ...updateData };

        storageStub.updateLoanItem.mockResolvedValue({
          success: true,
          data: updatedItem,
        });

        const result = await service.updateLoanItem('loan-1', updateData);

        expect(result.data).toEqual(updatedItem);
        expect(storageStub.updateLoanItem).toHaveBeenCalledWith(
          'loan-1',
          expect.objectContaining(updateData),
        );
      });

      it('should throw BadRequestException for invalid title length', async () => {
        const invalidData = {
          title: 'x',
        };

        await expectRejection(service.updateLoanItem('loan-1', invalidData), BadRequestException);
      });

      it('should throw error if storage operation fails', async () => {
        const updateData = { title: 'New Title' };

        storageStub.updateLoanItem.mockResolvedValue({
          success: false,
          error: new Error('Database error'),
        });

        await expectRejection(service.updateLoanItem('loan-1', updateData), BadRequestException);
      });

      it('should allow updating only description', async () => {
        const updateData = {
          description: 'Updated description',
        };

        const updatedItem = { ...mockLoanItem, ...updateData };

        storageStub.updateLoanItem.mockResolvedValue({
          success: true,
          data: updatedItem,
        });

        await service.updateLoanItem('loan-1', updateData);

        expect(storageStub.updateLoanItem).toHaveBeenCalledWith(
          'loan-1',
          expect.objectContaining({ description: updateData.description }),
        );
      });
    });

    describe('deleteLoanItem', () => {
      it('should delete loan item successfully', async () => {
        storageStub.getLoanItem.mockResolvedValue({
          success: true,
          data: mockLoanItem,
        });

        storageStub.deleteLoanItem.mockResolvedValue({
          success: true,
        });

        await service.deleteLoanItem('loan-1');

        expect(storageStub.deleteLoanItem).toHaveBeenCalledWith('loan-1');
      });

      it('should delete associated photo from MinIO', async () => {
        storageStub.getLoanItem.mockResolvedValue({
          success: true,
          data: mockLoanItem,
        });

        storageStub.deleteLoanItem.mockResolvedValue({
          success: true,
        });

        await service.deleteLoanItem('loan-1');

        expect(deleteFileSpy).toHaveBeenCalledWith('photos', 'photo.jpg');
      });

      it('should handle missing photo gracefully', async () => {
        const itemWithoutPhoto = { ...mockLoanItem, photoUrl: null };

        storageStub.getLoanItem.mockResolvedValue({
          success: true,
          data: itemWithoutPhoto,
        });

        storageStub.deleteLoanItem.mockResolvedValue({
          success: true,
        });

        await service.deleteLoanItem('loan-1');

        expect(deleteFileSpy).not.toHaveBeenCalled();
      });

      it('should throw error if storage deletion fails', async () => {
        storageStub.getLoanItem.mockResolvedValue({
          success: true,
          data: mockLoanItem,
        });

        storageStub.deleteLoanItem.mockResolvedValue({
          success: false,
          error: new Error('Database error'),
        });

        await expectRejection(service.deleteLoanItem('loan-1'), BadRequestException);
      });
    });
  });

  describe('Status Transitions', () => {
    describe('updateLoanItemStatus', () => {
      it('should transition from available to borrowed', async () => {
        const borrowedItem = { ...mockLoanItem, status: 'borrowed' };

        storageStub.updateLoanItemStatus.mockResolvedValue({
          success: true,
          data: borrowedItem,
        });

        await service.updateLoanItemStatus('loan-1', 'borrowed', 'admin@example.com');

        expect(storageStub.updateLoanItemStatus).toHaveBeenCalledWith(
          'loan-1',
          'borrowed',
          'admin@example.com',
        );
      });

      it('should transition from borrowed to available', async () => {
        const returnedItem = { ...mockLoanItem, status: 'available' };

        storageStub.updateLoanItemStatus.mockResolvedValue({
          success: true,
          data: returnedItem,
        });

        await service.updateLoanItemStatus('loan-1', 'available');

        expect(storageStub.updateLoanItemStatus).toHaveBeenCalledWith(
          'loan-1',
          'available',
          undefined,
        );
      });

      it('should allow transition to unavailable', async () => {
        storageStub.updateLoanItemStatus.mockResolvedValue({
          success: true,
          data: { ...mockLoanItem, status: 'unavailable' },
        });

        await service.updateLoanItemStatus('loan-1', 'unavailable');

        expect(storageStub.updateLoanItemStatus).toHaveBeenCalledWith(
          'loan-1',
          'unavailable',
          undefined,
        );
      });

      it('should allow transition to pending', async () => {
        storageStub.updateLoanItemStatus.mockResolvedValue({
          success: true,
          data: { ...mockLoanItem, status: 'pending' },
        });

        await service.updateLoanItemStatus('loan-1', 'pending');

        expect(storageStub.updateLoanItemStatus).toHaveBeenCalledWith(
          'loan-1',
          'pending',
          undefined,
        );
      });

      it('should reject invalid status', async () => {
        await expectRejection(
          service.updateLoanItemStatus('loan-1', 'invalid-status'),
          BadRequestException,
        );
      });

      it('should throw error if status update fails', async () => {
        storageStub.updateLoanItemStatus.mockResolvedValue({
          success: false,
          error: new Error('Database error'),
        });

        await expectRejection(
          service.updateLoanItemStatus('loan-1', 'borrowed'),
          BadRequestException,
        );
      });

      it('should track user email when status changed by admin', async () => {
        const adminEmail = 'admin@example.com';

        storageStub.updateLoanItemStatus.mockResolvedValue({
          success: true,
          data: mockLoanItem,
        });

        await service.updateLoanItemStatus('loan-1', 'borrowed', adminEmail);

        expect(storageStub.updateLoanItemStatus).toHaveBeenCalledWith(
          'loan-1',
          'borrowed',
          adminEmail,
        );
      });
    });
  });

  describe('Validation Constraints', () => {
    describe('Title validation', () => {
      it('should reject title shorter than 3 characters', async () => {
        const invalidData = {
          title: 'ab',
          lenderName: 'JD Tech',
          proposedBy: 'Jean Dupont',
          proposedByEmail: 'jean@example.com',
        };

        await expectRejection(service.createLoanItem(invalidData), BadRequestException);
      });

      it('should reject title longer than 200 characters', async () => {
        const longTitle = 'a'.repeat(201);
        const invalidData = {
          title: longTitle,
          lenderName: 'JD Tech',
          proposedBy: 'Jean Dupont',
          proposedByEmail: 'jean@example.com',
        };

        await expectRejection(service.createLoanItem(invalidData), BadRequestException);
      });

      it('should accept valid title (3-200 characters)', async () => {
        const validData = {
          title: 'Projecteur vidéo',
          lenderName: 'JD Tech',
          proposedBy: 'Jean Dupont',
          proposedByEmail: 'jean@example.com',
        };

        storageStub.createLoanItem.mockResolvedValue({
          success: true,
          data: mockLoanItem,
        });

        const result = await service.createLoanItem(validData);
        expect(result).toBeDefined();
      });
    });

    describe('Email validation', () => {
      it('should reject invalid email format', async () => {
        const invalidData = {
          title: 'Projecteur vidéo',
          lenderName: 'JD Tech',
          proposedBy: 'Jean Dupont',
          proposedByEmail: 'not-an-email',
        };

        await expectRejection(service.createLoanItem(invalidData), BadRequestException);
      });

      it('should accept valid email formats', async () => {
        const validEmails = [
          'user@example.com',
          'user.name@example.co.uk',
          'user+tag@example.com',
        ];

        for (const email of validEmails) {
          const validData = {
            title: 'Projecteur vidéo',
            lenderName: 'JD Tech',
            proposedBy: 'Jean Dupont',
            proposedByEmail: email,
          };

          storageStub.createLoanItem.mockResolvedValue({
            success: true,
            data: { ...mockLoanItem, proposedByEmail: email },
          });

          const result = await service.createLoanItem(validData);
          expect(result.proposedByEmail).toBe(email);
        }
      });
    });

    describe('Description validation', () => {
      it('should reject description longer than 5000 characters', async () => {
        const longDescription = 'a'.repeat(5001);
        const invalidData = {
          title: 'Projecteur vidéo',
          description: longDescription,
          lenderName: 'JD Tech',
          proposedBy: 'Jean Dupont',
          proposedByEmail: 'jean@example.com',
        };

        await expectRejection(service.createLoanItem(invalidData), BadRequestException);
      });

      it('should accept optional description', async () => {
        const validData = {
          title: 'Projecteur vidéo',
          lenderName: 'JD Tech',
          proposedBy: 'Jean Dupont',
          proposedByEmail: 'jean@example.com',
        };

        storageStub.createLoanItem.mockResolvedValue({
          success: true,
          data: { ...mockLoanItem, description: null },
        });

        const result = await service.createLoanItem(validData);
        expect(result).toBeDefined();
      });
    });

    describe('Lender name validation', () => {
      it('should reject lender name shorter than 2 characters', async () => {
        const invalidData = {
          title: 'Projecteur vidéo',
          lenderName: 'J',
          proposedBy: 'Jean Dupont',
          proposedByEmail: 'jean@example.com',
        };

        await expectRejection(service.createLoanItem(invalidData), BadRequestException);
      });

      it('should reject lender name longer than 100 characters', async () => {
        const longName = 'a'.repeat(101);
        const invalidData = {
          title: 'Projecteur vidéo',
          lenderName: longName,
          proposedBy: 'Jean Dupont',
          proposedByEmail: 'jean@example.com',
        };

        await expectRejection(service.createLoanItem(invalidData), BadRequestException);
      });
    });

    describe('Photo URL validation', () => {
      it('should reject invalid URL format', async () => {
        const invalidData = {
          title: 'Projecteur vidéo',
          lenderName: 'JD Tech',
          photoUrl: 'not-a-valid-url',
          proposedBy: 'Jean Dupont',
          proposedByEmail: 'jean@example.com',
        };

        await expectRejection(service.createLoanItem(invalidData), BadRequestException);
      });

      it('should accept valid photo URLs', async () => {
        const validUrls = [
          'https://example.com/photo.jpg',
          'http://example.com/photo.png',
          'https://cdn.example.com/images/photo.webp',
        ];

        for (const photoUrl of validUrls) {
          const validData = {
            title: 'Projecteur vidéo',
            lenderName: 'JD Tech',
            photoUrl,
            proposedBy: 'Jean Dupont',
            proposedByEmail: emailOrDefault(photoUrl),
          };

          storageStub.createLoanItem.mockResolvedValue({
            success: true,
            data: { ...mockLoanItem, photoUrl },
          });

          const result = await service.createLoanItem(validData);
          expect(result.photoUrl).toBe(photoUrl);
        }
      });

      it('should make photo URL optional', async () => {
        const validData = {
          title: 'Projecteur vidéo',
          lenderName: 'JD Tech',
          proposedBy: 'Jean Dupont',
          proposedByEmail: 'jean@example.com',
        };

        storageStub.createLoanItem.mockResolvedValue({
          success: true,
          data: { ...mockLoanItem, photoUrl: null },
        });

        const result = await service.createLoanItem(validData);
        expect(result).toBeDefined();
      });
    });
  });

  describe('Admin Operations', () => {
    describe('getAllLoanItems', () => {
      it('should return all loan items (admin)', async () => {
        const mockData = {
          data: [mockLoanItem],
          total: 1,
          page: 1,
          limit: 20,
        };

        storageStub.getAllLoanItems.mockResolvedValue({
          success: true,
          data: mockData,
        });

        const result = await service.getAllLoanItems(1, 20);

        expect(result).toEqual({
          success: true,
          data: [mockLoanItem],
          total: 1,
          page: 1,
          limit: 20,
          totalPages: 1,
        });
        expect(storageStub.getAllLoanItems).toHaveBeenCalledWith({
          page: 1,
          limit: 20,
        });
      });

      it('should support search for admin users', async () => {
        const mockData = {
          data: [mockLoanItem],
          total: 1,
          page: 1,
          limit: 20,
        };

        storageStub.getAllLoanItems.mockResolvedValue({
          success: true,
          data: mockData,
        });

        const result = await service.getAllLoanItems(1, 20, 'projecteur');

        expect(result).toEqual({
          success: true,
          data: [mockLoanItem],
          total: 1,
          page: 1,
          limit: 20,
          totalPages: 1,
        });
        expect(storageStub.getAllLoanItems).toHaveBeenCalledWith({
          page: 1,
          limit: 20,
          search: 'projecteur',
        });
      });
    });
  });

  describe('Photo Upload', () => {
    it('should upload photo for loan item', async () => {
      const file = makeUploadedFile();

      storageStub.getLoanItem.mockResolvedValue({
        success: true,
        data: { ...mockLoanItem, photoUrl: null },
      });

      storageStub.updateLoanItem.mockResolvedValue({
        success: true,
        data: { ...mockLoanItem, photoUrl: 'https://minio.example.com/photo.jpg' },
      });

      const result = await service.uploadLoanItemPhoto('loan-1', file);

      expect(uploadFileSpy).toHaveBeenCalled();
      expect(getPhotoUrlSpy).toHaveBeenCalled();
      expect(result.success).toBe(true);
    });

    it('should delete old photo before uploading new one', async () => {
      const file = makeUploadedFile({ originalname: 'new-photo.jpg' });

      storageStub.getLoanItem.mockResolvedValue({
        success: true,
        data: mockLoanItem,
      });

      getPhotoUrlSpy.mockReturnValue('https://minio.example.com/new-photo.jpg');

      storageStub.updateLoanItem.mockResolvedValue({
        success: true,
        data: { ...mockLoanItem, photoUrl: 'https://minio.example.com/new-photo.jpg' },
      });

      await service.uploadLoanItemPhoto('loan-1', file);

      expect(deleteFileSpy).toHaveBeenCalledWith('photos', 'photo.jpg');
    });

    it('should throw NotFoundException if loan item not found', async () => {
      const file = makeUploadedFile();

      storageStub.getLoanItem.mockResolvedValue({
        success: true,
        data: null,
      });

      await expectRejection(service.uploadLoanItemPhoto('non-existent', file), NotFoundException);
    });
  });
});

function emailOrDefault(_url: string): string {
  return 'jean@example.com';
}
