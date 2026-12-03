import { spawn } from 'node:child_process';
import { validateRuntime } from './lib/runtime.mjs';
import { validateEnv } from './lib/env.mjs';
import { checkPortAvailable } from './lib/ports.mjs';

const children = [];

function spawnPnpm(args, env) {
  if (process.platform === 'win32') {
    return spawn(
      process.env.ComSpec || 'cmd.exe',
      ['/d', '/s', '/c', `pnpm ${args.join(' ')}`],
      { stdio: 'inherit', env },
    );
  }

  return spawn('pnpm', args, { stdio: 'inherit', env });
}

function stopChildren() {
  for (const child of children) {
    if (!child.killed) {
      child.kill('SIGTERM');
    }
  }
}

try {
  validateRuntime();
  const env = validateEnv();

  await checkPortAvailable(Number(env.API_PORT), 'API');
  await checkPortAvailable(Number(env.WEB_PORT), 'frontend');

  const childEnv = { ...env, ...process.env };
  const api = spawnPnpm(['run', 'api:dev'], childEnv);
  const web = spawnPnpm(['run', 'web:dev'], childEnv);
  children.push(api, web);

  for (const child of children) {
    child.on('exit', (code) => {
      if (code && code !== 0) {
        stopChildren();
        process.exit(code);
      }
    });
  }

  process.on('SIGINT', () => {
    stopChildren();
    process.exit(0);
  });

  process.on('SIGTERM', () => {
    stopChildren();
    process.exit(0);
  });
} catch (error) {
  console.error(error.message);
  process.exit(1);
}
