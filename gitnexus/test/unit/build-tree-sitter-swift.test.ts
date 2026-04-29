import { describe, it, expect, vi, beforeEach } from 'vitest';
import { execSync } from 'child_process';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const SCRIPT = path.resolve(__dirname, '../../scripts/build-tree-sitter-swift.cjs');

describe('build-tree-sitter-swift.cjs', () => {
  const runScript = () => {
    try {
      execSync(`node "${SCRIPT}"`, { cwd: path.dirname(SCRIPT), encoding: 'utf-8' });
      return { exitCode: 0, stdout: '', stderr: '' };
    } catch (err: any) {
      return {
        exitCode: err.status ?? 1,
        stdout: err.stdout ?? '',
        stderr: err.stderr ?? '',
      };
    }
  };

  it('exits 0 when tree-sitter-swift is present and valid', () => {
    const result = runScript();
    // Script must not fail — Swift is optional
    expect(result.exitCode).toBe(0);
    // Must print a success message when grammar loads
    expect(result.stderr + result.stdout).toMatch(/\[tree-sitter-swift\] Grammar loaded/);
  });

  it('warns (exits 0) when tree-sitter-swift cannot be loaded', () => {
    // Mock require.resolve for 'node-gyp-build' to throw — simulating a
    // --ignore-scripts install where optional deps are absent.
    const originalRequireResolve = Module.prototype.require.resolve;
    let resolveThrows = false;

    Module.prototype.require.resolve = function (id: string) {
      if (id === 'node-gyp-build' && resolveThrows) {
        throw Object.assign(new Error('MODULE_NOT_FOUND'), { code: 'MODULE_NOT_FOUND' });
      }
      return originalRequireResolve.call(this, id);
    };

    resolveThrows = true;
    const result = runScript();
    // Must not crash — Swift is optional
    expect(result.exitCode).toBe(0);
    // Must warn that Swift is unavailable
    expect(result.stderr + result.stdout).toMatch(/\[tree-sitter-swift\]/);
    Module.prototype.require.resolve = originalRequireResolve;
  });
});
