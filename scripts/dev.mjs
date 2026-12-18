import { createServer } from 'node:net';
import { completed, createLocalEnv, start, startNpm } from './process.mjs';

const children = [];
let stopping = false;
function stop(code = 0) {
  if (stopping) return;
  stopping = true;
  process.exitCode = code;
  for (const child of children) {
    if (!child.pid || child.exitCode !== null) continue;
    if (process.platform === 'win32')
      start('taskkill', ['/PID', String(child.pid), '/T', '/F']);
    else {
      try {
        process.kill(-child.pid, 'SIGTERM');
      } catch {
        child.kill('SIGTERM');
      }
    }
  }
}
process.on('SIGINT', () => stop());
process.on('SIGTERM', () => stop());

async function ensurePortFree(port) {
  await new Promise((resolve, reject) => {
    const server = createServer();
    server.once('error', () =>
      reject(
        new Error(
          `Port ${port} is already occupied. Stop the previous app instance.`,
        ),
      ),
    );
    server.listen(port, () => server.close(resolve));
  });
}

try {
  await createLocalEnv();
  await Promise.all([ensurePortFree(3100), ensurePortFree(3101)]);
  await completed(start('docker', ['compose', 'up', '-d', '--wait']));
  console.log(
    'Frontend: http://localhost:3100/baseline\nSwagger: http://localhost:3101/api/docs',
  );
  for (const [directory, script] of [
    ['backend', 'start:dev'],
    ['frontend', 'dev'],
  ]) {
    const child = startNpm(
      ['run', script],
      directory,
      process.platform !== 'win32',
    );
    children.push(child);
    child.once('error', (error) => {
      console.error(error.message);
      stop(1);
    });
    child.once('exit', (code) => {
      if (!stopping) stop(code || 1);
    });
  }
} catch (error) {
  console.error(error.message);
  console.error(
    'First run: npm install && npm run setup (Docker Desktop must be running).',
  );
  stop(1);
}
