import { Readable } from 'node:stream';
import { afterEach, beforeAll, beforeEach, describe, expect, it, spyOn, vi, type Mock } from 'bun:test';
import { BadRequestException, NotFoundException } from '@nestjs/common';
import express, { type Response } from 'express';
import request from 'supertest';
import type { Admin } from '../../../shared/schema';
import { createStubbedStorageService, expectRejection } from '../../../test/utils/bun-test-compat';
import { MinIOService } from '../integrations/minio/minio.service';
import { BrandingController } from './branding.controller';
import { BrandingService } from './branding.service';

const makeAdmin = (): Admin => ({
  email: 'admin@komuno.test',
  firstName: 'Admin',
  lastName: 'Komuno',
  password: null,
  addedBy: null,
  role: 'super_admin',
  status: 'active',
  isActive: true,
  notificationEmail: null,
  createdAt: new Date('2026-01-01T00:00:00.000Z'),
  updatedAt: new Date('2026-01-01T00:00:00.000Z'),
});

const makeUploadedFile = (
  overrides: Partial<Express.Multer.File> = {},
): Express.Multer.File => ({
  fieldname: 'logo',
  originalname: 'logo.png',
  encoding: '7bit',
  mimetype: 'image/png',
  size: 1024,
  destination: '',
  filename: 'logo.png',
  path: '',
  buffer: Buffer.from('file-content'),
  stream: Readable.from([]),
  ...overrides,
});

describe('BrandingController', () => {
  let controller: BrandingController;
  let service: BrandingService;
  let baseResponse: Response | undefined;
  let getBrandingConfigSpy: Mock<BrandingService['getBrandingConfig']>;
  let getLogoStreamSpy: Mock<BrandingService['getLogoStream']>;
  let updateBrandingConfigSpy: Mock<BrandingService['updateBrandingConfig']>;
  let resetBrandingConfigSpy: Mock<BrandingService['resetBrandingConfig']>;
  let uploadLogoSpy: Mock<BrandingService['uploadLogo']>;

  beforeAll(async () => {
    const app = express();
    app.get('/probe-res', (_req, res) => {
      baseResponse = res;
      res.status(200).end();
    });
    await request(app).get('/probe-res');
  });

  beforeEach(() => {
    service = new BrandingService(createStubbedStorageService({}), new MinIOService());
    getBrandingConfigSpy = spyOn(service, 'getBrandingConfig');
    getLogoStreamSpy = spyOn(service, 'getLogoStream');
    updateBrandingConfigSpy = spyOn(service, 'updateBrandingConfig');
    resetBrandingConfigSpy = spyOn(service, 'resetBrandingConfig');
    uploadLogoSpy = spyOn(service, 'uploadLogo');
    controller = new BrandingController(service);
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  const makeResponse = () => {
    if (!baseResponse) {
      throw new Error('Express response fixture not initialized');
    }
    const res = baseResponse;
    const setHeaderSpy = spyOn(res, 'setHeader').mockImplementation(() => res);
    return { res, setHeaderSpy };
  };

  describe('getBranding', () => {
    it('retourne success=true avec la config', async () => {
      const brandingConfig = {
        config: '{"colors":{"primary":"#123456"}}',
        isDefault: false,
      };
      getBrandingConfigSpy.mockResolvedValue(brandingConfig);

      const result = await controller.getBranding();

      expect(result).toEqual({ success: true, data: brandingConfig });
      expect(getBrandingConfigSpy).toHaveBeenCalledTimes(1);
    });

    it('propage les erreurs du service', async () => {
      getBrandingConfigSpy.mockRejectedValue(
        new BadRequestException('Erreur lecture branding'),
      );

      await expectRejection(controller.getBranding(), BadRequestException);
    });
  });

  describe('getLogoByFilename', () => {
    it('rejette un nom de fichier invalide', async () => {
      const { res } = makeResponse();

      await expectRejection(
        controller.getLogoByFilename('../invalid.png', res),
        BadRequestException,
      );
      expect(getLogoStreamSpy).not.toHaveBeenCalled();
    });

    it('sert le logo avec content-type image/png', async () => {
      const stream = Readable.from([]);
      const { res, setHeaderSpy } = makeResponse();
      const pipeSpy = spyOn(stream, 'pipe').mockImplementation((destination) => destination);
      getLogoStreamSpy.mockResolvedValue(stream);

      await controller.getLogoByFilename('logo-123.png', res);

      expect(getLogoStreamSpy).toHaveBeenCalledWith('logo-123.png');
      expect(setHeaderSpy).toHaveBeenCalledWith('Content-Type', 'image/png');
      expect(setHeaderSpy).toHaveBeenCalledWith('Cache-Control', 'public, max-age=3600');
      expect(pipeSpy).toHaveBeenCalledWith(res);
    });

    it('rejette les noms qui ne correspondent pas à un logo applicatif généré', async () => {
      const { res } = makeResponse();

      await expectRejection(
        controller.getLogoByFilename('avatar.png', res),
        BadRequestException,
      );
      await expectRejection(
        controller.getLogoByFilename('logo.unknownext', res),
        BadRequestException,
      );
      expect(getLogoStreamSpy).not.toHaveBeenCalled();
    });

    it('retourne NotFoundException si le service échoue', async () => {
      const { res } = makeResponse();
      getLogoStreamSpy.mockRejectedValue(new Error('Not found'));

      await expectRejection(
        controller.getLogoByFilename('logo-missing.png', res),
        NotFoundException,
      );
    });
  });

  describe('updateBranding', () => {
    const admin = makeAdmin();

    it('met à jour la config avec success=true', async () => {
      const body = { config: '{"organization":{"name":"Komuno"}}' };
      const updatedConfig = {
        id: 1,
        config: body.config,
        updatedBy: admin.email,
        updatedAt: new Date('2026-01-01T00:00:00.000Z'),
      };
      updateBrandingConfigSpy.mockResolvedValue(updatedConfig);

      const result = await controller.updateBranding(body, admin);

      expect(updateBrandingConfigSpy).toHaveBeenCalledWith(body.config, admin.email);
      expect(result).toEqual({ success: true, data: updatedConfig });
    });

    it('propage les erreurs du service', async () => {
      updateBrandingConfigSpy.mockRejectedValue(
        new BadRequestException('Configuration invalide'),
      );

      await expectRejection(
        controller.updateBranding({ config: '{"bad":true}' }, admin),
        BadRequestException,
      );
    });
  });

  describe('resetBranding', () => {
    it('réinitialise la config avec success=true', async () => {
      const defaultConfig = {
        config: '{"organization":{"name":"Default"}}',
        isDefault: true,
      };
      resetBrandingConfigSpy.mockResolvedValue(defaultConfig);

      const result = await controller.resetBranding();

      expect(resetBrandingConfigSpy).toHaveBeenCalledTimes(1);
      expect(result).toEqual({ success: true, data: defaultConfig });
    });

    it('propage les erreurs du service', async () => {
      resetBrandingConfigSpy.mockRejectedValue(
        new BadRequestException('Reset impossible'),
      );

      await expectRejection(controller.resetBranding(), BadRequestException);
    });
  });

  describe('uploadLogo', () => {
    const admin = makeAdmin();

    it('rejette si aucun fichier n\'est fourni', async () => {
      const uploadLogoMethod = Reflect.get(controller, 'uploadLogo');
      if (typeof uploadLogoMethod !== 'function') {
        throw new Error('uploadLogo method missing');
      }
      await expectRejection(
        Promise.resolve(Reflect.apply(uploadLogoMethod, controller, [undefined, admin])),
        BadRequestException,
      );
      expect(uploadLogoSpy).not.toHaveBeenCalled();
    });

    it('rejette un mime type non autorisé', async () => {
      const file = makeUploadedFile({
        mimetype: 'text/plain',
        originalname: 'logo.txt',
      });

      await expectRejection(controller.uploadLogo(file, admin), BadRequestException);
      expect(uploadLogoSpy).not.toHaveBeenCalled();
    });

    it('rejette un fichier trop volumineux (> 5MB)', async () => {
      const file = makeUploadedFile({
        size: 5 * 1024 * 1024 + 1,
      });

      await expectRejection(controller.uploadLogo(file, admin), BadRequestException);
      expect(uploadLogoSpy).not.toHaveBeenCalled();
    });

    it('upload le logo avec success=true pour un fichier valide', async () => {
      const file = makeUploadedFile();
      const uploadResult = {
        filename: 'logo-1710000000000.png',
        url: '/api/admin/branding/logo/logo-1710000000000.png',
      };
      uploadLogoSpy.mockResolvedValue(uploadResult);

      const result = await controller.uploadLogo(file, admin);

      expect(uploadLogoSpy).toHaveBeenCalledWith(file, admin.email);
      expect(result).toEqual({ success: true, data: uploadResult });
    });

    it('propage les erreurs du service', async () => {
      const file = makeUploadedFile();
      uploadLogoSpy.mockRejectedValue(new BadRequestException('Erreur upload'));

      await expectRejection(controller.uploadLogo(file, admin), BadRequestException);
    });
  });
});
