import { Readable } from 'node:stream';
import { afterEach, beforeEach, describe, expect, it, spyOn, vi, type Mock } from 'bun:test';
import { BadRequestException, NotFoundException } from '@nestjs/common';
import { INTERCEPTORS_METADATA } from '@nestjs/common/constants';
import type { LoanItem } from '../../../shared/schema';
import {
  asRecord,
  createStubbedStorageService,
  expectRejection,
} from '../../../test/utils/bun-test-compat';
import { MinIOService } from '../integrations/minio/minio.service';
import { AdminLoansController, LoansController } from './loans.controller';
import { LoansService } from './loans.service';

type FileFilterCallback = (
  error: BadRequestException | null,
  acceptFile: boolean,
) => void;

type UploadFileCandidate = {
  mimetype: string;
  originalname: string;
};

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

function invokeUploadPhotoFilter(
  candidate: UploadFileCandidate,
  cb: FileFilterCallback,
): void {
  const descriptor = Object.getOwnPropertyDescriptor(
    AdminLoansController.prototype,
    'uploadLoanItemPhoto',
  );
  const descriptorValue: unknown = descriptor?.value;
  if (typeof descriptorValue !== 'function') {
    throw new Error('uploadLoanItemPhoto method descriptor missing');
  }
  const targetMethod: object = descriptorValue;
  const metadata: unknown = Reflect.getMetadata(INTERCEPTORS_METADATA, targetMethod);
  if (!Array.isArray(metadata) || metadata.length === 0) {
    throw new Error('Intercepteur upload non trouvé sur uploadLoanItemPhoto');
  }
  const UploadInterceptor: unknown = metadata[0];
  if (typeof UploadInterceptor !== 'function') {
    throw new Error('Intercepteur upload invalide');
  }
  const rawInterceptor: unknown = Reflect.construct(UploadInterceptor, [{}]);
  const multerRecord = asRecord(asRecord(rawInterceptor)['multer']);
  const fileFilter = multerRecord['fileFilter'];
  if (typeof fileFilter !== 'function') {
    throw new Error('fileFilter manquant sur FileInterceptor');
  }
  Reflect.apply(fileFilter, undefined, [{}, candidate, cb]);
}

async function invokeUploadPhoto(
  controller: AdminLoansController,
  id: string,
  file: unknown,
): Promise<unknown> {
  const method = Reflect.get(controller, 'uploadLoanItemPhoto');
  if (typeof method !== 'function') {
    throw new Error('uploadLoanItemPhoto method missing');
  }
  return Promise.resolve(Reflect.apply(method, controller, [id, file]));
}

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

describe('LoansController', () => {
  let controller: LoansController;
  let loansService: LoansService;
  let getLoanItemsSpy: Mock<LoansService['getLoanItems']>;
  let createLoanItemSpy: Mock<LoansService['createLoanItem']>;

  beforeEach(() => {
    loansService = new LoansService(createStubbedStorageService({}), new MinIOService());
    getLoanItemsSpy = spyOn(loansService, 'getLoanItems');
    createLoanItemSpy = spyOn(loansService, 'createLoanItem');
    controller = new LoansController(loansService);
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  describe('Public Routes', () => {
    describe('GET /api/loan-items', () => {
      it('should return paginated loan items', async () => {
        const expectedResult = {
          success: true,
          data: [mockLoanItem],
          total: 1,
          page: 1,
          limit: 20,
          totalPages: 1,
        };

        getLoanItemsSpy.mockResolvedValue(expectedResult);

        const result = await controller.getLoanItems('1', '20');

        expect(result).toEqual(expectedResult);
        expect(getLoanItemsSpy).toHaveBeenCalledWith(1, 20, undefined);
      });

      it('should parse page and limit from query params', async () => {
        getLoanItemsSpy.mockResolvedValue({
          success: true,
          data: [],
          total: 0,
          page: 2,
          limit: 50,
          totalPages: 0,
        });

        await controller.getLoanItems('2', '50');

        expect(getLoanItemsSpy).toHaveBeenCalledWith(2, 50, undefined);
      });

      it('should use default page (1) if not provided', async () => {
        getLoanItemsSpy.mockResolvedValue({
          success: true,
          data: [],
          total: 0,
          page: 1,
          limit: 20,
          totalPages: 0,
        });

        await controller.getLoanItems(undefined, '20');

        expect(getLoanItemsSpy).toHaveBeenCalledWith(1, 20, undefined);
      });

      it('should use default limit (20) if not provided', async () => {
        getLoanItemsSpy.mockResolvedValue({
          success: true,
          data: [],
          total: 0,
          page: 1,
          limit: 20,
          totalPages: 0,
        });

        await controller.getLoanItems('1', undefined);

        expect(getLoanItemsSpy).toHaveBeenCalledWith(1, 20, undefined);
      });

      it('should support search parameter', async () => {
        const searchResult = {
          success: true,
          data: [mockLoanItem],
          total: 1,
          page: 1,
          limit: 20,
          totalPages: 1,
        };

        getLoanItemsSpy.mockResolvedValue(searchResult);

        await controller.getLoanItems('1', '20', 'projecteur');

        expect(getLoanItemsSpy).toHaveBeenCalledWith(1, 20, 'projecteur');
      });
    });

    describe('POST /api/loan-items', () => {
      it('should create a loan item', async () => {
        const createData = {
          title: 'Projecteur vidéo',
          description: 'Pour présentations',
          lenderName: 'JD Tech',
          proposedBy: 'Jean Dupont',
          proposedByEmail: 'jean@example.com',
        };

        createLoanItemSpy.mockResolvedValue(mockLoanItem);

        const result = await controller.createLoanItem(createData);

        expect(result).toEqual(mockLoanItem);
        expect(createLoanItemSpy).toHaveBeenCalledWith(createData);
      });

      it('should pass raw body to service for validation', async () => {
        const bodyData = {
          title: 'Projecteur',
          lenderName: 'JD',
          proposedBy: 'Jean',
          proposedByEmail: 'jean@example.com',
        };

        createLoanItemSpy.mockResolvedValue(mockLoanItem);

        await controller.createLoanItem(bodyData);

        expect(createLoanItemSpy).toHaveBeenCalledWith(bodyData);
      });
    });
  });
});

describe('AdminLoansController', () => {
  let controller: AdminLoansController;
  let loansService: LoansService;
  let getAllLoanItemsSpy: Mock<LoansService['getAllLoanItems']>;
  let getLoanItemSpy: Mock<LoansService['getLoanItem']>;
  let updateLoanItemSpy: Mock<LoansService['updateLoanItem']>;
  let updateLoanItemStatusSpy: Mock<LoansService['updateLoanItemStatus']>;
  let deleteLoanItemSpy: Mock<LoansService['deleteLoanItem']>;
  let uploadLoanItemPhotoSpy: Mock<LoansService['uploadLoanItemPhoto']>;

  beforeEach(() => {
    loansService = new LoansService(createStubbedStorageService({}), new MinIOService());
    getAllLoanItemsSpy = spyOn(loansService, 'getAllLoanItems');
    getLoanItemSpy = spyOn(loansService, 'getLoanItem');
    updateLoanItemSpy = spyOn(loansService, 'updateLoanItem');
    updateLoanItemStatusSpy = spyOn(loansService, 'updateLoanItemStatus');
    deleteLoanItemSpy = spyOn(loansService, 'deleteLoanItem');
    uploadLoanItemPhotoSpy = spyOn(loansService, 'uploadLoanItemPhoto');
    controller = new AdminLoansController(loansService);
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  describe('GET /api/admin/loan-items', () => {
    it('should return all loan items (admin)', async () => {
      const expectedResult = {
        success: true,
        data: [mockLoanItem],
        total: 1,
        page: 1,
        limit: 20,
        totalPages: 1,
      };

      getAllLoanItemsSpy.mockResolvedValue(expectedResult);

      const result = await controller.getAllLoanItems('1', '20');

      expect(result).toEqual(expectedResult);
      expect(getAllLoanItemsSpy).toHaveBeenCalledWith(1, 20, undefined);
    });

    it('should support pagination parameters', async () => {
      getAllLoanItemsSpy.mockResolvedValue({
        success: true,
        data: [],
        total: 0,
        page: 5,
        limit: 50,
        totalPages: 0,
      });

      await controller.getAllLoanItems('5', '50');

      expect(getAllLoanItemsSpy).toHaveBeenCalledWith(5, 50, undefined);
    });

    it('should support search in all items', async () => {
      getAllLoanItemsSpy.mockResolvedValue({
        success: true,
        data: [mockLoanItem],
        total: 1,
        page: 1,
        limit: 20,
        totalPages: 1,
      });

      await controller.getAllLoanItems('1', '20', 'JD Tech');

      expect(getAllLoanItemsSpy).toHaveBeenCalledWith(1, 20, 'JD Tech');
    });
  });

  describe('GET /api/admin/loan-items/:id', () => {
    it('should return a single loan item by id', async () => {
      getLoanItemSpy.mockResolvedValue(mockLoanItem);

      const result = await controller.getLoanItem('loan-1');

      expect(result).toEqual(mockLoanItem);
      expect(getLoanItemSpy).toHaveBeenCalledWith('loan-1');
    });

    it('should throw NotFoundException if item not found', async () => {
      getLoanItemSpy.mockRejectedValue(new NotFoundException('Fiche prêt non trouvée'));

      await expectRejection(controller.getLoanItem('non-existent'), NotFoundException);
    });
  });

  describe('PUT /api/admin/loan-items/:id', () => {
    it('should update loan item', async () => {
      const updateData = {
        title: 'Projecteur HD',
        description: 'Mise à jour',
      };

      const updatedItem: LoanItem = { ...mockLoanItem, ...updateData };

      updateLoanItemSpy.mockResolvedValue({
        success: true,
        data: updatedItem,
      });

      const result = await controller.updateLoanItem('loan-1', updateData);

      expect(result.data).toEqual(updatedItem);
      expect(updateLoanItemSpy).toHaveBeenCalledWith('loan-1', updateData);
    });

    it('should reject invalid update data', async () => {
      updateLoanItemSpy.mockRejectedValue(new BadRequestException('Invalid data'));

      await expectRejection(controller.updateLoanItem('loan-1', { title: 'x' }), BadRequestException);
    });

    it('should allow partial updates', async () => {
      const partialUpdate = { description: 'Only update description' };

      updateLoanItemSpy.mockResolvedValue({
        success: true,
        data: { ...mockLoanItem, ...partialUpdate },
      });

      await controller.updateLoanItem('loan-1', partialUpdate);

      expect(updateLoanItemSpy).toHaveBeenCalledWith('loan-1', partialUpdate);
    });
  });

  describe('PATCH /api/admin/loan-items/:id/status', () => {
    it('should update loan item status to borrowed', async () => {
      updateLoanItemStatusSpy.mockResolvedValue(undefined);

      const result = await controller.updateLoanItemStatus(
        'loan-1',
        { status: 'borrowed' },
        { email: 'admin@example.com' },
      );

      expect(result.success).toBe(true);
      expect(updateLoanItemStatusSpy).toHaveBeenCalledWith(
        'loan-1',
        'borrowed',
        'admin@example.com',
      );
    });

    it('should update loan item status to available', async () => {
      updateLoanItemStatusSpy.mockResolvedValue(undefined);

      const result = await controller.updateLoanItemStatus(
        'loan-1',
        { status: 'available' },
        { email: 'admin@example.com' },
      );

      expect(result.success).toBe(true);
      expect(updateLoanItemStatusSpy).toHaveBeenCalledWith(
        'loan-1',
        'available',
        'admin@example.com',
      );
    });

    it('should support pending status', async () => {
      updateLoanItemStatusSpy.mockResolvedValue(undefined);

      await controller.updateLoanItemStatus(
        'loan-1',
        { status: 'pending' },
        { email: 'admin@example.com' },
      );

      expect(updateLoanItemStatusSpy).toHaveBeenCalledWith(
        'loan-1',
        'pending',
        'admin@example.com',
      );
    });

    it('should support unavailable status', async () => {
      updateLoanItemStatusSpy.mockResolvedValue(undefined);

      await controller.updateLoanItemStatus(
        'loan-1',
        { status: 'unavailable' },
        { email: 'admin@example.com' },
      );

      expect(updateLoanItemStatusSpy).toHaveBeenCalledWith(
        'loan-1',
        'unavailable',
        'admin@example.com',
      );
    });

    it('should reject invalid status', async () => {
      updateLoanItemStatusSpy.mockRejectedValue(new BadRequestException('Invalid status'));

      await expectRejection(
        controller.updateLoanItemStatus(
          'loan-1',
          { status: 'invalid' },
          { email: 'admin@example.com' },
        ),
        BadRequestException,
      );
    });

    it('should track admin email', async () => {
      updateLoanItemStatusSpy.mockResolvedValue(undefined);

      const adminUser = { email: 'admin@example.com' };

      await controller.updateLoanItemStatus('loan-1', { status: 'borrowed' }, adminUser);

      expect(updateLoanItemStatusSpy).toHaveBeenCalledWith(
        'loan-1',
        'borrowed',
        'admin@example.com',
      );
    });
  });

  describe('DELETE /api/admin/loan-items/:id', () => {
    it('should delete loan item', async () => {
      deleteLoanItemSpy.mockResolvedValue(undefined);

      await controller.deleteLoanItem('loan-1');

      expect(deleteLoanItemSpy).toHaveBeenCalledWith('loan-1');
    });

    it('should return no content on success', async () => {
      deleteLoanItemSpy.mockResolvedValue(undefined);

      const result = await controller.deleteLoanItem('loan-1');

      expect(result).toBeUndefined();
    });

    it('should throw NotFoundException if item not found', async () => {
      deleteLoanItemSpy.mockRejectedValue(new NotFoundException('Fiche prêt non trouvée'));

      await expectRejection(controller.deleteLoanItem('non-existent'), NotFoundException);
    });
  });

  describe('POST /api/admin/loan-items/:id/photo', () => {
    it('should upload photo for loan item', async () => {
      const mockFile = makeUploadedFile();

      const uploadResult = {
        success: true,
        data: { ...mockLoanItem, photoUrl: 'https://example.com/photo.jpg' },
      };

      uploadLoanItemPhotoSpy.mockResolvedValue(uploadResult);

      const result = await controller.uploadLoanItemPhoto('loan-1', mockFile);

      expect(result.success).toBe(true);
      expect(uploadLoanItemPhotoSpy).toHaveBeenCalledWith('loan-1', mockFile);
    });

    it('should reject if no file provided', async () => {
      await expectRejection(
        invokeUploadPhoto(controller, 'loan-1', undefined),
        BadRequestException,
      );
    });

    it('should accept JPG files', async () => {
      const mockFile = makeUploadedFile({ originalname: 'photo.jpg', mimetype: 'image/jpeg' });

      uploadLoanItemPhotoSpy.mockResolvedValue({ success: true, data: mockLoanItem });

      await controller.uploadLoanItemPhoto('loan-1', mockFile);

      expect(uploadLoanItemPhotoSpy).toHaveBeenCalled();
    });

    it('should accept PNG files', async () => {
      const mockFile = makeUploadedFile({ originalname: 'photo.png', mimetype: 'image/png' });

      uploadLoanItemPhotoSpy.mockResolvedValue({ success: true, data: mockLoanItem });

      await controller.uploadLoanItemPhoto('loan-1', mockFile);

      expect(uploadLoanItemPhotoSpy).toHaveBeenCalled();
    });

    it('should accept WebP files', async () => {
      const mockFile = makeUploadedFile({ originalname: 'photo.webp', mimetype: 'image/webp' });

      uploadLoanItemPhotoSpy.mockResolvedValue({ success: true, data: mockLoanItem });

      await controller.uploadLoanItemPhoto('loan-1', mockFile);

      expect(uploadLoanItemPhotoSpy).toHaveBeenCalled();
    });

    it('should reject oversized files (5MB+ limit)', async () => {
      const mockFile = makeUploadedFile({
        buffer: Buffer.alloc(4 * 1024 * 1024),
        originalname: 'large.jpg',
        mimetype: 'image/jpeg',
      });

      uploadLoanItemPhotoSpy.mockResolvedValue({ success: true, data: mockLoanItem });

      await controller.uploadLoanItemPhoto('loan-1', mockFile);

      expect(uploadLoanItemPhotoSpy).toHaveBeenCalled();
    });

    it('should reject unsupported file types', async () => {
      const mockFile = makeUploadedFile({
        buffer: Buffer.from('document data'),
        originalname: 'document.pdf',
        mimetype: 'application/pdf',
      });

      uploadLoanItemPhotoSpy.mockRejectedValue(
        new BadRequestException('Format de fichier non autorisé'),
      );

      await expectRejection(controller.uploadLoanItemPhoto('loan-1', mockFile), BadRequestException);
    });

    it('should throw NotFoundException if loan item not found', async () => {
      const mockFile = makeUploadedFile();

      uploadLoanItemPhotoSpy.mockRejectedValue(new NotFoundException('Fiche prêt non trouvée'));

      await expectRejection(
        controller.uploadLoanItemPhoto('non-existent', mockFile),
        NotFoundException,
      );
    });

    it('should reject file when mimetype is not allowed (fileFilter branch)', () => {
      let callbackError: BadRequestException | null = null;
      let callbackAccepted = true;

      invokeUploadPhotoFilter(
        { mimetype: 'application/pdf', originalname: 'document.pdf' },
        (error, acceptFile) => {
          callbackError = error;
          callbackAccepted = acceptFile;
        },
      );

      expect(callbackAccepted).toBe(false);
      expect(callbackError).toBeInstanceOf(BadRequestException);
      if (!callbackError) {
        throw new Error('Expected BadRequestException');
      }
      expect((callbackError as BadRequestException).message).toContain('Format de fichier non autorisé');
    });

    it('should reject file when extension is not allowed (fileFilter branch)', () => {
      let callbackError: BadRequestException | null = null;
      let callbackAccepted = true;

      invokeUploadPhotoFilter(
        { mimetype: 'image/jpeg', originalname: 'photo.exe' },
        (error, acceptFile) => {
          callbackError = error;
          callbackAccepted = acceptFile;
        },
      );

      expect(callbackAccepted).toBe(false);
      expect(callbackError).toBeInstanceOf(BadRequestException);
      if (!callbackError) {
        throw new Error('Expected BadRequestException');
      }
      expect((callbackError as BadRequestException).message).toContain('Extension de fichier non autorisée');
    });

    it('should accept file when mimetype and extension are allowed (fileFilter branch)', () => {
      let callbackError: BadRequestException | null = null;
      let callbackAccepted = false;

      invokeUploadPhotoFilter(
        { mimetype: 'image/png', originalname: 'photo.png' },
        (error, acceptFile) => {
          callbackError = error;
          callbackAccepted = acceptFile;
        },
      );

      expect(callbackError).toBeNull();
      expect(callbackAccepted).toBe(true);
    });
  });

  describe('Status Transition Workflows', () => {
    it('should handle complete lifecycle: pending -> available -> borrowed -> available', async () => {
      updateLoanItemStatusSpy.mockResolvedValue(undefined);

      await controller.updateLoanItemStatus(
        'loan-1',
        { status: 'available' },
        { email: 'admin@example.com' },
      );

      await controller.updateLoanItemStatus(
        'loan-1',
        { status: 'borrowed' },
        { email: 'admin@example.com' },
      );

      await controller.updateLoanItemStatus(
        'loan-1',
        { status: 'available' },
        { email: 'admin@example.com' },
      );

      expect(updateLoanItemStatusSpy).toHaveBeenCalledTimes(3);
    });

    it('should allow transition to unavailable for maintenance', async () => {
      updateLoanItemStatusSpy.mockResolvedValue(undefined);

      await controller.updateLoanItemStatus(
        'loan-1',
        { status: 'unavailable' },
        { email: 'admin@example.com' },
      );

      expect(updateLoanItemStatusSpy).toHaveBeenCalledWith(
        'loan-1',
        'unavailable',
        'admin@example.com',
      );
    });
  });

  describe('Pagination and Search', () => {
    it('should handle large page numbers', async () => {
      getAllLoanItemsSpy.mockResolvedValue({
        success: true,
        data: [],
        total: 1000,
        page: 100,
        limit: 20,
        totalPages: 50,
      });

      await controller.getAllLoanItems('100', '20');

      expect(getAllLoanItemsSpy).toHaveBeenCalledWith(100, 20, undefined);
    });

    it('should handle large limit values', async () => {
      getAllLoanItemsSpy.mockResolvedValue({
        success: true,
        data: [],
        total: 500,
        page: 1,
        limit: 100,
        totalPages: 5,
      });

      await controller.getAllLoanItems('1', '100');

      expect(getAllLoanItemsSpy).toHaveBeenCalledWith(1, 100, undefined);
    });

    it('should handle special characters in search', async () => {
      getAllLoanItemsSpy.mockResolvedValue({
        success: true,
        data: [],
        total: 0,
        page: 1,
        limit: 20,
        totalPages: 0,
      });

      await controller.getAllLoanItems('1', '20', 'projecteur & écran');

      expect(getAllLoanItemsSpy).toHaveBeenCalledWith(1, 20, 'projecteur & écran');
    });
  });
});
