import { existsSync, readFileSync, rmSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { resolve } from 'node:path';

const root = resolve(import.meta.dirname, '..');
const build = resolve(root, '.cpp-build');
const cacheFile = resolve(build, 'CMakeCache.txt');

if (existsSync(cacheFile)) {
  const cache = readFileSync(cacheFile, 'utf8');
  if (!cache.includes(root)) {
    rmSync(build, { recursive: true, force: true });
  }
}

function run(command, args) {
  const result = spawnSync(command, args, { cwd: root, stdio: 'inherit' });
  if (result.status !== 0) process.exit(result.status ?? 1);
}

run('cmake', ['-S', 'cpp', '-B', build, '-DCMAKE_BUILD_TYPE=Release']);
run('cmake', ['--build', build, '--config', 'Release']);

const names =
  process.platform === 'win32'
    ? ['Release/algorithm_benchmarks.exe', 'algorithm_benchmarks.exe']
    : ['algorithm_benchmarks', 'Release/algorithm_benchmarks'];

const executable = names.map(name => resolve(build, name)).find(existsSync);
if (!executable) throw new Error('C++ benchmark executable was not produced by CMake.');

run(executable, [resolve(root, 'src/data/cpp-benchmarks.generated.json')]);
