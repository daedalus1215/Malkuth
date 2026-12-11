// Settings from a .env in malkuth's own folder (gitignored), so each machine keeps its own without touching the
// shell profile. Imported first by server.js, before anything reads process.env. The shell's values win over it.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const ENV_FILE = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '.env');

if (fs.existsSync(ENV_FILE)) process.loadEnvFile(ENV_FILE);
