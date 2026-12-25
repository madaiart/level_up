import { readFileSync, readdirSync } from 'node:fs';
import { builtinModules } from 'node:module';
import { join } from 'node:path';

const packageRoot = join(__dirname, '..');
const srcDir = __dirname;

function sourceFiles(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const full = join(dir, entry.name);
    if (entry.isDirectory()) {
      return sourceFiles(full);
    }
    return /\.ts$/.test(entry.name) && !/\.spec\.ts$/.test(entry.name) ? [full] : [];
  });
}

function importedSpecifiers(code: string): string[] {
  const patterns = [
    /\bfrom\s+['"]([^'"]+)['"]/g,
    /\bimport\s+['"]([^'"]+)['"]/g,
    /\bimport\s*\(\s*['"]([^'"]+)['"]\s*\)/g,
    /\brequire\s*\(\s*['"]([^'"]+)['"]\s*\)/g,
  ];
  return patterns.flatMap((pattern) => [...code.matchAll(pattern)].map((match) => match[1] ?? ''));
}

describe('@knowledge-hub/utils package rules', () => {
  it('has no runtime dependencies', () => {
    const pkg = JSON.parse(readFileSync(join(packageRoot, 'package.json'), 'utf8')) as {
      dependencies?: Record<string, string>;
    };
    expect(Object.keys(pkg.dependencies ?? {})).toEqual([]);
  });

  it('has source files to check', () => {
    expect(sourceFiles(srcDir).length).toBeGreaterThan(0);
  });

  it('does not import Node-only modules (it is imported by the browser)', () => {
    const builtins = new Set(builtinModules);
    const offending = sourceFiles(srcDir).flatMap((file) =>
      importedSpecifiers(readFileSync(file, 'utf8'))
        .filter((spec) => spec.startsWith('node:') || builtins.has(spec.split('/')[0] ?? spec))
        .map((spec) => `${file}: ${spec}`),
    );
    expect(offending).toEqual([]);
  });

  it('imports only its own relative modules (no runtime packages)', () => {
    const offending = sourceFiles(srcDir).flatMap((file) =>
      importedSpecifiers(readFileSync(file, 'utf8'))
        .filter((spec) => !spec.startsWith('.'))
        .map((spec) => `${file}: ${spec}`),
    );
    expect(offending).toEqual([]);
  });
});
