import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const ROOT_DIR = process.cwd();
const SRC_DIR = path.join(ROOT_DIR, 'src');
const HOOK_URL = pathToFileURL(
  path.join(ROOT_DIR, 'scripts', 'test-alias-hook.mjs'),
).href;

function collectTests(dir, out = []) {
  if (!fs.existsSync(dir)) return out;
  const entries = fs.readdirSync(dir, { withFileTypes: true });
  entries.sort((a, b) => a.name.localeCompare(b.name));
  for (const entry of entries) {
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      collectTests(fullPath, out);
    } else if (
      entry.isFile() &&
      /\.test\.(?:tsx?|mts|jsx?|mjs)$/.test(entry.name)
    ) {
      out.push(fullPath);
    }
  }
  return out;
}

const cliArgs = process.argv.slice(2);
const testFiles = cliArgs.length > 0 ? cliArgs : collectTests(SRC_DIR);

if (testFiles.length === 0) {
  console.error('No test files found under src/.');
  process.exit(1);
}

const result = spawnSync(
  process.execPath,
  ['--import', HOOK_URL, '--test', ...testFiles],
  {
    cwd: ROOT_DIR,
    stdio: 'inherit',
    env: {
      ...process.env,
      NODE_NO_WARNINGS: process.env.NODE_NO_WARNINGS ?? '1',
    },
  },
);

if (result.error) {
  console.error(result.error);
  process.exit(1);
}

process.exit(result.status ?? 1);
