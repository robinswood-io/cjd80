import { Readable } from 'node:stream';
import { afterEach, beforeEach, describe, expect, it, spyOn, vi, type Mock } from 'bun:test';
import { BadRequestException } from '@nestjs/common';
import type { BrandingConfig } from '../../../shared/schema';
import {
  asRecord,
  createStubbedStorageService,
  expectRejection,
  getSpyArg,
} from '../../../test/utils/bun-test-compat';
import { MinIOService } from '../integrations/minio/minio.service';
import { BrandingService } from './branding.service';

type GetBrandingConfigResult =
  | { success: true; data: BrandingConfig | null }
  | { success: false; error?: Error };

type UpdateBrandingConfigResult =
  | { success: true; data: BrandingConfig }
  | { success: false; error?: Error };

type DeleteBrandingConfigResult =
  | { success: true }
  | { success: false; error?: Error };

describe('BrandingService', () => {
  let service: BrandingService;
  let getBrandingConfigMock: ReturnType<typeof vi.fn<() => Promise<GetBrandingConfigResult>>>;
  let updateBrandingConfigMock: ReturnType<typeof vi.fn<(config: string, userEmail: string) => Promise<UpdateBrandingConfigResult>>>;
  let deleteBrandingConfigMock: ReturnType<typeof vi.fn<() => Promise<DeleteBrandingConfigResult>>>;
  let minioService: MinIOService;
  let uploadFileSpy: Mock<MinIOService['uploadFile']>;
  let getObjectStreamSpy: Mock<MinIOService['getObjectStream']>;

  const mockBrandingConfig: BrandingConfig = {
    id: 1,
    config: JSON.stringify({
      colors: { primary: '#3B82F6' },
      organization: { name: 'Test Organization' },
    }),
    updatedBy: 'admin@test.com',
    updatedAt: new Date('2024-01-15T10:00:00Z'),
  };

  beforeEach(() => {
    getBrandingConfigMock = vi.fn();
    updateBrandingConfigMock = vi.fn();
    deleteBrandingConfigMock = vi.fn();

    const storageService = createStubbedStorageService({
      getBrandingConfig: getBrandingConfigMock,
      updateBrandingConfig: updateBrandingConfigMock,
      deleteBrandingConfig: deleteBrandingConfigMock,
    });

    minioService = new MinIOService();
    uploadFileSpy = spyOn(minioService, 'uploadFile').mockResolvedValue(undefined);
    getObjectStreamSpy = spyOn(minioService, 'getObjectStream');

    service = new BrandingService(storageService, minioService);
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  describe('getBrandingConfig', () => {
    it('returns default config when no custom config exists', async () => {
      getBrandingConfigMock.mockResolvedValue({ success: true, data: null });

      const result = await service.getBrandingConfig();

      expect(result.isDefault).toBe(true);
      expect(JSON.parse(result.config)).toHaveProperty('organization');
      expect(getBrandingConfigMock).toHaveBeenCalledTimes(1);
    });

    it('throws BadRequestException when storage returns known error', async () => {
      getBrandingConfigMock.mockResolvedValue({
        success: false,
        error: new Error('Database connection failed'),
      });

      await expectRejection(service.getBrandingConfig(), BadRequestException);
      await expectRejection(service.getBrandingConfig(), 'Database connection failed');
    });

    it('throws BadRequestException when storage returns unknown error', async () => {
      getBrandingConfigMock.mockResolvedValue({ success: false });

      await expectRejection(service.getBrandingConfig(), 'Unknown error');
    });

    it('returns existing config unchanged when already normalized', async () => {
      const normalizedConfig = JSON.stringify({
        logoFilename: 'logo-main.png',
        logoUrl: '/api/admin/branding/logo/logo-main.png',
      });

      getBrandingConfigMock.mockResolvedValue({
        success: true,
        data: { ...mockBrandingConfig, config: normalizedConfig },
      });

      const result = await service.getBrandingConfig();

      expect(result.isDefault).toBe(false);
      expect(result.config).toBe(normalizedConfig);
      expect(updateBrandingConfigMock).not.toHaveBeenCalled();
    });

    it('normalizes legacy logo URL and persists updated config', async () => {
      const legacyConfig = JSON.stringify({
        logoUrl: 'https://cdn.example.com/assets/logo-legacy.png',
      });

      getBrandingConfigMock.mockResolvedValue({
        success: true,
        data: { ...mockBrandingConfig, config: legacyConfig, updatedBy: null },
      });

      updateBrandingConfigMock.mockResolvedValue({
        success: true,
        data: mockBrandingConfig,
      });

      const result = await service.getBrandingConfig();
      const parsed = asRecord(JSON.parse(result.config));

      expect(parsed['logoFilename']).toBe('logo-legacy.png');
      expect(parsed['logoUrl']).toBe('/api/admin/branding/logo/logo-legacy.png');
      expect(updateBrandingConfigMock).toHaveBeenCalledWith(
        result.config,
        'system@branding.local',
      );
    });

    it('cleans absolute legacy URL with unextractable filename', async () => {
      const legacyConfig = JSON.stringify({
        logoFilename: 'folder/logo.png',
        logoUrl: 'https://minio.internal:9000/random/path/logo.png',
      });

      getBrandingConfigMock.mockResolvedValue({
        success: true,
        data: { ...mockBrandingConfig, config: legacyConfig },
      });

      updateBrandingConfigMock.mockResolvedValue({ success: true, data: mockBrandingConfig });

      const result = await service.getBrandingConfig();
      const parsed = asRecord(JSON.parse(result.config));

      expect(parsed['logoUrl']).toBeUndefined();
      expect(updateBrandingConfigMock).toHaveBeenCalledTimes(1);
    });

    it('does not fail when normalization persistence fails', async () => {
      const legacyConfig = JSON.stringify({
        logoUrl: '/assets/logo-fallback.png',
      });

      getBrandingConfigMock.mockResolvedValue({
        success: true,
        data: { ...mockBrandingConfig, config: legacyConfig },
      });

      updateBrandingConfigMock.mockRejectedValue(new Error('Write failed'));

      const result = await service.getBrandingConfig();

      expect(result.config).toContain('/api/admin/branding/logo/logo-fallback.png');
      expect(result.isDefault).toBe(false);
    });
  });

  describe('updateBrandingConfig', () => {
    const userEmail = 'admin@test.com';
    const validConfig = JSON.stringify({ colors: { primary: '#00a844' } });

    it('throws when config is missing', async () => {
      await expectRejection(service.updateBrandingConfig('', userEmail), 'Configuration manquante');
    });

    it('throws when storage update fails', async () => {
      updateBrandingConfigMock.mockResolvedValue({
        success: false,
        error: new Error('Failed to update'),
      });

      await expectRejection(service.updateBrandingConfig(validConfig, userEmail), 'Failed to update');
    });

    it('returns updated config when storage update succeeds', async () => {
      const updated: BrandingConfig = {
        ...mockBrandingConfig,
        config: validConfig,
        updatedBy: userEmail,
      };

      updateBrandingConfigMock.mockResolvedValue({ success: true, data: updated });

      const result = await service.updateBrandingConfig(validConfig, userEmail);

      expect(result).toEqual(updated);
      expect(updateBrandingConfigMock).toHaveBeenCalledWith(validConfig, userEmail);
    });
  });

  describe('resetBrandingConfig', () => {
    it('returns default branding after successful reset', async () => {
      deleteBrandingConfigMock.mockResolvedValue({ success: true });

      const result = await service.resetBrandingConfig();

      expect(result.isDefault).toBe(true);
      expect(JSON.parse(result.config)).toHaveProperty('app');
      expect(deleteBrandingConfigMock).toHaveBeenCalledTimes(1);
    });

    it('throws when reset fails', async () => {
      deleteBrandingConfigMock.mockResolvedValue({
        success: false,
        error: new Error('Delete failed'),
      });

      await expectRejection(service.resetBrandingConfig(), 'Delete failed');
    });
  });

  describe('uploadLogo', () => {
    const userEmail = 'admin@test.com';
    const mockFile: Express.Multer.File = {
      fieldname: 'logo',
      originalname: 'company-logo.png',
      encoding: '7bit',
      mimetype: 'image/png',
      size: 128,
      destination: '',
      filename: '',
      path: '',
      buffer: Buffer.from([0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A, 0x00]),
      stream: Readable.from([]),
    };

    it('uploads logo and stores branding config for default branding', async () => {
      spyOn(Date, 'now').mockReturnValue(1700000000000);

      getBrandingConfigMock.mockResolvedValue({ success: true, data: null });
      updateBrandingConfigMock.mockResolvedValue({ success: true, data: mockBrandingConfig });
      uploadFileSpy.mockResolvedValue(undefined);

      const result = await service.uploadLogo(mockFile, userEmail);

      expect(result).toEqual({
        filename: 'logo-1700000000000.png',
        url: '/api/admin/branding/logo/logo-1700000000000.png',
      });

      expect(uploadFileSpy).toHaveBeenCalledWith(
        'assets',
        'logo-1700000000000.png',
        mockFile.buffer,
        'image/png',
      );

      expect(updateBrandingConfigMock).toHaveBeenCalledWith(
        expect.stringContaining('"logoFilename":"logo-1700000000000.png"'),
        userEmail,
      );
    });

    it('merges uploaded logo into existing custom config', async () => {
      spyOn(Date, 'now').mockReturnValue(1700000001234);

      const existingConfig = JSON.stringify({
        colors: { primary: '#123456' },
      });

      getBrandingConfigMock.mockResolvedValue({
        success: true,
        data: { ...mockBrandingConfig, config: existingConfig },
      });

      updateBrandingConfigMock.mockResolvedValue({ success: true, data: mockBrandingConfig });
      uploadFileSpy.mockResolvedValue(undefined);

      await service.uploadLogo(mockFile, userEmail);

      const savedRaw = getSpyArg(updateBrandingConfigMock.mock.calls, 0, 0);
      if (typeof savedRaw !== 'string') {
        throw new Error('Expected serialized branding config string');
      }
      const savedConfig = asRecord(JSON.parse(savedRaw));
      expect(asRecord(savedConfig['colors'])['primary']).toBe('#123456');
      expect(savedConfig['logoFilename']).toBe('logo-1700000001234.png');
    });

    it('rethrows BadRequestException from update flow', async () => {
      getBrandingConfigMock.mockResolvedValue({ success: true, data: null });
      updateBrandingConfigMock.mockResolvedValue({
        success: false,
        error: new Error('Persist failed'),
      });
      uploadFileSpy.mockResolvedValue(undefined);

      await expectRejection(service.uploadLogo(mockFile, userEmail), BadRequestException);
      await expectRejection(service.uploadLogo(mockFile, userEmail), 'Persist failed');
    });

    it('wraps generic upload errors in BadRequestException', async () => {
      uploadFileSpy.mockRejectedValue(new Error('MinIO unavailable'));

      await expectRejection(
        service.uploadLogo(mockFile, userEmail),
        "Erreur lors de l'upload du logo: MinIO unavailable",
      );
    });
  });

  describe('getLogoStream', () => {
    it('delegates stream retrieval to MinIO assets bucket', async () => {
      const stream = Readable.from(['logo']);
      getObjectStreamSpy.mockResolvedValue(stream);

      const result = await service.getLogoStream('logo.png');

      expect(result).toBe(stream);
      expect(getObjectStreamSpy).toHaveBeenCalledWith('assets', 'logo.png');
    });
  });
});
