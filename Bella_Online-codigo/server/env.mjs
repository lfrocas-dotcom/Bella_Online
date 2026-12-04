import { config, parse } from 'dotenv';
import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';

const projectRoot = resolve(import.meta.dirname, '..');

export function loadServerEnv({ directory = projectRoot, env = process.env } = {}) {
  // Las variables del alojamiento prevalecen sobre la configuración local.
  config({ path: resolve(directory, '.env'), processEnv: env, override: false, quiet: true });
  const fallbackPath = resolve(directory, '.env.example');
  if (!existsSync(fallbackPath)) return;
  const fallback = parse(readFileSync(fallbackPath));
  // El ejemplo contiene opciones locales de emulación: no activarlas en producción.
  for (const name of ['GEMINI_API_KEY', 'GEMINI_MODEL']) {
    if (!env[name]?.trim() && fallback[name]?.trim()) env[name] = fallback[name];
  }
}

loadServerEnv();
