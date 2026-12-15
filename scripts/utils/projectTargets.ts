import fs from 'fs';
import path from 'path';

export interface ResolveProjectTargetsOptions {
  cliTargets?: string[] | undefined;
}

export function resolveProjectTargets(options: ResolveProjectTargetsOptions = {}): string[] {
  const fromCli = options.cliTargets?.map((entry) => path.resolve(entry)).filter((entry) => fs.existsSync(entry));
  if (fromCli && fromCli.length > 0) {
    return fromCli;
  }

  const fromEnv = process.env['CURSOR_CONFIG_TARGETS']
    ?.split(',')
    .map((entry) => entry.trim())
    .filter(Boolean)
    .map((entry) => path.resolve(entry))
    .filter((entry) => fs.existsSync(entry));
  if (fromEnv && fromEnv.length > 0) {
    return fromEnv;
  }

  return [process.cwd()];
}
