// Installs the browsers for the tests: node scripts/install-browsers.mjs [playwright options]
// A download now and then stops halfway and never ends, which costs a whole CI run. A healthy
// one takes half a minute, so give each attempt three minutes and start over.
import { spawn, spawnSync } from 'node:child_process';

const ATTEMPTS = 3,
  LIMIT = Number(process.env.INSTALL_LIMIT_MS) || 3 * 60_000;
const command = process.env.INSTALL_COMMAND || 'npx playwright install';
const attempt = () =>
  new Promise((resolve) => {
    const [program, ...rest] = command.split(' '),
      // Its own process group, so that what it started ends with it.
      child = spawn(program, [...rest, ...process.argv.slice(2)], {
        stdio: 'inherit',
        detached: true,
      }),
      timer = setTimeout(() => {
        console.error(`No end after ${LIMIT / 1000} seconds.`);
        try {
          process.kill(-child.pid, 'SIGKILL');
        } catch {
          child.kill('SIGKILL');
        }
        // On a build machine a package install runs as root and would keep its lock.
        if (process.env.CI && process.platform === 'linux')
          spawnSync('sudo', ['-n', 'pkill', '-KILL', '-x', 'apt-get'], { timeout: 10_000 });
        resolve(false);
      }, LIMIT);
    child.on('error', (error) => {
      clearTimeout(timer);
      console.error(error.message);
      resolve(false);
    });
    child.on('exit', (code) => {
      clearTimeout(timer);
      resolve(code === 0);
    });
  });
for (let i = 1; i <= ATTEMPTS; i++) {
  if (await attempt()) process.exit(0);
  console.error(`Attempt ${i} of ${ATTEMPTS} failed.`);
}
process.exit(1);
