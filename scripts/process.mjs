import { spawn } from 'node:child_process';
import { access, copyFile } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

export const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const npmCli =
  process.env.npm_execpath ??
  join(dirname(process.execPath), 'node_modules/npm/bin/npm-cli.js');

export function start(command, args, cwd = root, detached = false) {
  return spawn(command, args, {
    cwd,
    stdio: 'inherit',
    windowsHide: true,
    detached,
  });
}

export function startNpm(args, directory = '', detached = false) {
  return start(
    process.execPath,
    [npmCli, ...args],
    join(root, directory),
    detached,
  );
}

export function completed(child) {
  return new Promise((resolve, reject) => {
    child.once('error', reject);
    child.once('exit', (code, signal) => {
      if (code === 0) resolve();
      else
        reject(
          new Error(`Command failed (${signal ?? code}). See output above.`),
        );
    });
  });
}

export async function createLocalEnv() {
  for (const [source, target] of [
    ['backend/.env.example', 'backend/.env'],
    ['frontend/.env.example', 'frontend/.env.local'],
  ]) {
    try {
      await access(join(root, target));
    } catch {
      await copyFile(join(root, source), join(root, target));
    }
  }
}
