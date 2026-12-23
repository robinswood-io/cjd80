import { Injectable, OnModuleInit } from '@nestjs/common';
import { promises as fs } from 'fs';
import { join } from 'path';
import { readdir, stat } from 'fs/promises';
import { Readable } from 'node:stream';
import { SeaweedS3WormClient, signS3Request } from '@robinswood/s3-worm';
import { logger } from '../../../lib/logger';
import { getErrorMessage, hasErrorCode } from '../../common/utils/error-utils';

function encodeRfc3986(value: string): string {
  return encodeURIComponent(value).replace(/[!'()*]/gu, (ch) =>
    `%${ch.charCodeAt(0).toString(16).toUpperCase()}`,
  );
}

@Injectable()
export class MinIOService implements OnModuleInit {
  private client: SeaweedS3WormClient | null = null;
  private endpoint: string;
  private port: number;
  private externalPort: number;
  private useSSL: boolean;
  private accessKey: string;
  private secretKey: string;
  private region: string;
  private bucketLoanItems: string;
  private bucketAssets: string;
  private initialized: boolean = false;

  constructor() {
    this.endpoint = process.env['S3_ENDPOINT'] || process.env['MINIO_ENDPOINT'] || '172.18.0.1';
    this.port = parseInt(process.env['S3_PORT'] || process.env['MINIO_PORT'] || '8333', 10);
    this.externalPort = parseInt(process.env['MINIO_EXTERNAL_PORT'] || '9002', 10);
    this.useSSL = process.env['MINIO_USE_SSL'] === 'true';
    this.accessKey = process.env['S3_ACCESS_KEY_ID'] || process.env['MINIO_ACCESS_KEY'] || (process.env.NODE_ENV === 'production' ? '' : 'minioadmin');
    this.secretKey = process.env['S3_SECRET_ACCESS_KEY'] || process.env['MINIO_SECRET_ACCESS_KEY'] || (process.env.NODE_ENV === 'production' ? '' : 'minioadmin');
    this.region = process.env['S3_REGION'] || 'eu-west-3';
    this.bucketLoanItems = process.env['MINIO_BUCKET_LOAN_ITEMS'] || 'loan-items';
    this.bucketAssets = process.env['MINIO_BUCKET_ASSETS'] || 'assets';
  }

  private getBaseEndpointUrl(): string {
    if (this.endpoint.includes('://')) {
      return this.endpoint.replace(/\/+$/u, '');
    }
    const protocol = this.useSSL ? 'https' : 'http';
    return `${protocol}://${this.endpoint}:${String(this.port)}`;
  }

  private buildObjectUrl(bucket: string, key?: string): URL {
    const url = new URL(this.getBaseEndpointUrl());
    const parts = key === undefined
      ? [bucket]
      : [bucket, ...key.replace(/^\/+/u, '').split('/')];
    url.pathname = `/${parts.map((part) => encodeRfc3986(part)).join('/')}`;
    url.search = '';
    return url;
  }

  private async signedFetch(method: 'GET' | 'HEAD' | 'DELETE', url: URL): Promise<Response> {
    const headers = signS3Request({
      method,
      url,
      credentials: {
        accessKeyId: this.accessKey,
        secretAccessKey: this.secretKey,
        region: this.region,
      },
    });
    return fetch(url.toString(), {
      method,
      headers,
      signal: AbortSignal.timeout(10_000),
    });
  }

  private async listBucketNames(): Promise<string[]> {
    const url = new URL(this.getBaseEndpointUrl());
    url.pathname = '/';
    url.search = '';
    const res = await this.signedFetch('GET', url);
    if (!res.ok) {
      throw new Error(`S3 listBuckets failed HTTP ${String(res.status)}`);
    }
    const xml = await res.text();
    const names: string[] = [];
    for (const match of xml.matchAll(/<Name>([^<]+)<\/Name>/gu)) {
      const name = match[1];
      if (name) names.push(name);
    }
    return names;
  }

  async onModuleInit() {
    void this.initialize().catch((error: unknown) => {
      logger.warn('S3 initialization failed at module init, will retry on first use', { error });
    });
  }

  async initialize(): Promise<void> {
    if (this.initialized && this.client) {
      return;
    }
    if (!this.accessKey || !this.secretKey) {
      throw new Error('Identifiants S3 absents');
    }

    try {
      this.client = new SeaweedS3WormClient({
        endpoint: this.getBaseEndpointUrl(),
        accessKeyId: this.accessKey,
        secretAccessKey: this.secretKey,
        region: this.region,
      });

      try {
        await this.listBucketNames();
      } catch (listError) {
        logger.warn('S3 connection test failed, will retry on first operation', { error: listError });
      }

      await this.ensureBuckets();
      this.initialized = true;
      logger.info('SeaweedFS S3 service initialized (@robinswood/s3-worm)', {
        endpoint: this.getBaseEndpointUrl(),
        buckets: [this.bucketLoanItems, this.bucketAssets],
      });
    } catch (error) {
      logger.error('Failed to initialize SeaweedFS S3 service', { error });
      this.initialized = false;
      throw error;
    }
  }

  async ensureBuckets(): Promise<void> {
    if (!this.client) {
      throw new Error('S3 client not initialized');
    }

    try {
      const buckets = [this.bucketLoanItems, this.bucketAssets];
      for (const bucket of buckets) {
        await this.client.createBucket(bucket);
      }
    } catch (error) {
      logger.error('Failed to ensure S3 buckets', { error });
      throw error;
    }
  }

  async uploadFile(
    bucket: string,
    filename: string,
    buffer: Buffer,
    mimetype: string,
  ): Promise<void> {
    if (!this.client || !this.initialized) {
      await this.initialize();
    }
    if (!this.client) {
      throw new Error('S3 client not initialized');
    }

    try {
      await this.client.putObject({
        bucket,
        key: filename,
        body: buffer,
        contentType: mimetype,
      });
      logger.debug('File uploaded to SeaweedFS S3', { bucket, filename, size: buffer.length });
    } catch (error) {
      logger.error('Failed to upload file to SeaweedFS S3', { bucket, filename, error });
      throw error;
    }
  }

  async deleteFile(bucket: string, filename: string): Promise<void> {
    if (!this.client) {
      await this.initialize();
    }
    if (!this.client) {
      throw new Error('S3 client not initialized');
    }

    try {
      const res = await this.signedFetch('DELETE', this.buildObjectUrl(bucket, filename));
      if (!res.ok && res.status !== 404) {
        throw new Error(`S3 deleteFile(${bucket}/${filename}) failed HTTP ${String(res.status)}`);
      }
      logger.debug('File deleted from SeaweedFS S3', { bucket, filename });
    } catch (error) {
      if (!hasErrorCode(error, 'NoSuchKey')) {
        logger.error('Failed to delete file from SeaweedFS S3', { bucket, filename, error });
        throw error;
      }
    }
  }

  async getObjectStream(bucket: string, filename: string): Promise<NodeJS.ReadableStream> {
    if (!this.client || !this.initialized) {
      await this.initialize();
    }
    if (!this.client) {
      throw new Error('S3 client not initialized');
    }

    try {
      const obj = await this.client.getObjectVerified({ bucket, key: filename });
      return Readable.from([Buffer.from(obj.body)]);
    } catch (error) {
      logger.error('Failed to get object stream from SeaweedFS S3', { bucket, filename, error });
      throw error;
    }
  }

  getFileUrl(bucket: string, filename: string): string {
    if (this.endpoint.includes('://')) {
      return `${this.getBaseEndpointUrl()}/${bucket}/${filename}`;
    }
    const protocol = this.useSSL ? 'https' : 'http';
    const host = this.endpoint === 'minio' ? 'localhost' : this.endpoint;
    const port = this.endpoint === 'minio' ? this.externalPort : this.port;
    return `${protocol}://${host}:${port}/${bucket}/${filename}`;
  }

  getPhotoUrl(filename: string): string {
    return this.getFileUrl(this.bucketLoanItems, filename);
  }

  getAssetUrl(filename: string): string {
    return this.getFileUrl(this.bucketAssets, filename);
  }

  get loanItemsBucket(): string {
    return this.bucketLoanItems;
  }

  get assetsBucket(): string {
    return this.bucketAssets;
  }

  async healthCheck(): Promise<{ status: 'healthy' | 'unhealthy'; connected: boolean; buckets: string[]; error?: string }> {
    try {
      if (!this.client) {
        await this.initialize();
      }
      if (!this.client) {
        return {
          status: 'unhealthy',
          connected: false,
          buckets: [],
          error: 'Client not initialized',
        };
      }

      const bucketNames = await this.listBucketNames();
      const requiredBuckets = [this.bucketLoanItems, this.bucketAssets];
      const missingBuckets = requiredBuckets.filter((b: string) => !bucketNames.includes(b));

      if (missingBuckets.length > 0) {
        await this.ensureBuckets();
      }

      return {
        status: 'healthy',
        connected: true,
        buckets: bucketNames,
      };
    } catch (error) {
      logger.error('S3 health check failed', { error });
      return {
        status: 'unhealthy',
        connected: false,
        buckets: [],
        error: getErrorMessage(error),
      };
    }
  }

  async migrateLocalFiles(deleteAfterMigration: boolean = false): Promise<{
    loanItems: { success: number; errors: number };
    assets: { success: number; errors: number };
  }> {
    if (!this.client) {
      await this.initialize();
    }

    const results = {
      loanItems: { success: 0, errors: 0 },
      assets: { success: 0, errors: 0 },
    };

    try {
      const loanItemsDir = join(process.cwd(), 'public', 'uploads', 'loan-items');
      try {
        const files = await readdir(loanItemsDir);
        for (const file of files) {
          try {
            const filePath = join(loanItemsDir, file);
            const stats = await stat(filePath);
            if (stats.isFile()) {
              const buffer = await fs.readFile(filePath);
              const ext = file.split('.').pop()?.toLowerCase();
              const mimetype = this.getMimeType(ext || '');
              await this.uploadFile(this.bucketLoanItems, file, buffer, mimetype);
              results.loanItems.success++;
              if (deleteAfterMigration) {
                await fs.unlink(filePath);
              }
            }
          } catch (error) {
            logger.error('Failed to migrate loan item file', { file, error });
            results.loanItems.errors++;
          }
        }
      } catch (error) {
        if (!hasErrorCode(error, 'ENOENT')) {
          logger.warn('Loan items directory not found or not accessible', { path: loanItemsDir, error });
        }
      }

      const assetsDir = join(process.cwd(), 'attached_assets');
      try {
        const files = await readdir(assetsDir);
        for (const file of files) {
          try {
            const filePath = join(assetsDir, file);
            const stats = await stat(filePath);
            if (stats.isFile()) {
              const buffer = await fs.readFile(filePath);
              const ext = file.split('.').pop()?.toLowerCase();
              const mimetype = this.getMimeType(ext || '');
              await this.uploadFile(this.bucketAssets, file, buffer, mimetype);
              results.assets.success++;
              if (deleteAfterMigration) {
                await fs.unlink(filePath);
              }
            }
          } catch (error) {
            logger.error('Failed to migrate asset file', { file, error });
            results.assets.errors++;
          }
        }
      } catch (error) {
        if (!hasErrorCode(error, 'ENOENT')) {
          logger.warn('Assets directory not found or not accessible', { path: assetsDir, error });
        }
      }

      logger.info('SeaweedFS S3 migration completed', results);
      return results;
    } catch (error) {
      logger.error('Failed to migrate files to SeaweedFS S3', { error });
      throw error;
    }
  }

  private getMimeType(ext: string): string {
    const mimeTypes: Record<string, string> = {
      jpg: 'image/jpeg',
      jpeg: 'image/jpeg',
      png: 'image/png',
      webp: 'image/webp',
      gif: 'image/gif',
    };
    return mimeTypes[ext.toLowerCase()] || 'application/octet-stream';
  }
}
