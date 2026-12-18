import { completed, createLocalEnv, start, startNpm } from './process.mjs';

try {
  await createLocalEnv();
  for (const directory of ['backend', 'frontend']) {
    await completed(startNpm(['ci'], directory));
  }
  await completed(startNpm(['run', 'prisma:generate'], 'backend'));
  await completed(start('docker', ['compose', 'up', '-d', '--wait']));
  await completed(startNpm(['run', 'prisma:deploy'], 'backend'));
  await completed(startNpm(['run', 'prisma:seed'], 'backend'));
  console.log(
    'Ready. Run npm run dev. Frontend: http://localhost:3100; Swagger: http://localhost:3101/api/docs',
  );
} catch (error) {
  console.error(error.message);
  console.error(
    'For database commands, start Docker Desktop and retry. Existing .env files are preserved.',
  );
  process.exitCode = 1;
}
