// Load .env if present. Imported first by index.js, so every module sees the values.
// (Not --env-file: with --watch on Node 22 it restarts in a loop on Windows.)
import { existsSync } from 'node:fs';

if (existsSync('.env')) process.loadEnvFile('.env');
