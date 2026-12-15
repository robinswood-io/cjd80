import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { nanoid } from 'nanoid';

const currentDir = path.dirname(fileURLToPath(import.meta.url));

/**
 * @typedef {{
 *   info?: (msg: string, opts?: unknown) => void;
 *   warn?: (msg: string, opts?: unknown) => void;
 *   error: (msg: string, opts?: unknown) => void;
 * }} ViteLogger
 * @typedef {{
 *   middlewares: import('express').RequestHandler;
 *   transformIndexHtml: (url: string, template: string) => Promise<string>;
 *   ssrFixStacktrace: (err: Error) => void;
 * }} ViteDevServer
 * @typedef {{
 *   createServer: (opts: unknown) => Promise<ViteDevServer>;
 *   createLogger: () => ViteLogger;
 * }} ViteModule
 */

/**
 * @param {unknown} value
 * @returns {value is ViteModule}
 */
function isViteModule(value) {
  return (
    typeof value === 'object' &&
    value !== null &&
    typeof Reflect.get(value, 'createServer') === 'function' &&
    typeof Reflect.get(value, 'createLogger') === 'function'
  );
}

/**
 * @param {string} message
 * @param {string} [source]
 * @returns {void}
 */
export function log(message, source = 'express') {
  const formattedTime = new Date().toLocaleTimeString('en-US', {
    hour: 'numeric',
    minute: '2-digit',
    second: '2-digit',
    hour12: true,
  });
  console.log(`${formattedTime} [${source}] ${message}`);
}

/**
 * @param {import('express').Express} app
 * @param {import('node:http').Server} server
 * @returns {Promise<void>}
 */
export async function setupVite(app, server) {
  const viteSpecifier = 'vite';
  /** @type {unknown} */
  const viteModule = await import(viteSpecifier);
  if (!isViteModule(viteModule)) {
    throw new Error('Vite module is unavailable');
  }
  const viteLogger = viteModule.createLogger();
  const vite = await viteModule.createServer({
    configFile: false,
    customLogger: {
      ...viteLogger,
      /**
       * @param {string} msg
       * @param {unknown} [options]
       * @returns {void}
       */
      error: (msg, options) => {
        viteLogger.error(msg, options);
        process.exit(1);
      },
    },
    server: {
      middlewareMode: true,
      hmr: { server },
      allowedHosts: true,
    },
    appType: 'custom',
  });
  app.use(vite.middlewares);
  app.use(
    /**
     * @param {import('express').Request} req
     * @param {import('express').Response} res
     * @param {import('express').NextFunction} next
     * @returns {Promise<void>}
     */
    async (req, res, next) => {
      const url = req.originalUrl;
      try {
        const clientTemplate = path.resolve(currentDir, '..', 'client', 'index.html');
        let template = await fs.promises.readFile(clientTemplate, 'utf-8');
        template = template.replace('src="/src/main.tsx"', `src="/src/main.tsx?v=${nanoid()}"`);
        const page = await vite.transformIndexHtml(url, template);
        res.status(200).set({ 'Content-Type': 'text/html' }).end(page);
      } catch (e) {
        if (e instanceof Error) {
          vite.ssrFixStacktrace(e);
        }
        next(e);
      }
    },
  );
}

/**
 * @param {import('express').Express} app
 * @returns {void}
 */
export function serveStatic(app) {
  const distPath = path.resolve(currentDir, 'public');
  if (!fs.existsSync(distPath)) {
    throw new Error(`Could not find the build directory: ${distPath}, make sure to build the client first`);
  }
  app.use(express.static(distPath));
  app.use(
    /**
     * @param {import('express').Request} _req
     * @param {import('express').Response} res
     * @returns {void}
     */
    (_req, res) => {
      res.sendFile(path.resolve(distPath, 'index.html'));
    },
  );
}
