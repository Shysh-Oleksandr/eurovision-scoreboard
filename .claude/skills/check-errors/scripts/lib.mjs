// Shared paths and helpers for the check-errors scripts. Run them from any
// directory: paths are resolved from this file.
import fs from 'fs';
import { createRequire } from 'module';
import path from 'path';
import { fileURLToPath } from 'url';

const here = path.dirname(fileURLToPath(import.meta.url));

export const FRONTEND = path.resolve(here, '../../../..');
export const BACKEND = path.resolve(FRONTEND, '../douze-points-backend');

/** `require` from the backend's node_modules (mongodb, google-auth-library). */
export const backendRequire = createRequire(path.join(BACKEND, 'package.json'));
/** `require` from the frontend's node_modules (source-map). */
export const frontendRequire = createRequire(
  path.join(FRONTEND, 'package.json'),
);

/** A value from the backend's .env, never printed. */
export function backendEnv(key) {
  const env = fs.readFileSync(path.join(BACKEND, '.env'), 'utf8');
  const match = env.match(new RegExp(`^${key}=(.*)$`, 'm'));

  if (!match) throw new Error(`${key} is not in douze-points-backend/.env`);

  return match[1].trim().replace(/^["']|["']$/g, '');
}
