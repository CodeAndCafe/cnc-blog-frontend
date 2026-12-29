import fs from 'node:fs';
import { registerHooks } from 'node:module';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import ts from 'typescript';

const ROOT_DIR = process.cwd();
const SRC_DIR = path.join(ROOT_DIR, 'src');
const EXTENSIONS = [
  '.ts',
  '.tsx',
  '.mts',
  '.mjs',
  '.js',
  '.jsx',
  '.json',
  '.d.ts',
];

function resolveFileCandidate(basePath) {
  if (fs.existsSync(basePath) && fs.statSync(basePath).isFile()) {
    return basePath;
  }
  for (const ext of EXTENSIONS) {
    const candidate = `${basePath}${ext}`;
    if (fs.existsSync(candidate) && fs.statSync(candidate).isFile()) {
      return candidate;
    }
  }
  if (fs.existsSync(basePath) && fs.statSync(basePath).isDirectory()) {
    for (const ext of EXTENSIONS) {
      const indexCandidate = path.join(basePath, `index${ext}`);
      if (
        fs.existsSync(indexCandidate) &&
        fs.statSync(indexCandidate).isFile()
      ) {
        return indexCandidate;
      }
    }
  }
  return null;
}

registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier.startsWith('@/')) {
      const resolved = resolveFileCandidate(
        path.join(SRC_DIR, specifier.slice(2)),
      );
      if (resolved) {
        return {
          url: pathToFileURL(resolved).href,
          shortCircuit: true,
        };
      }
    }

    if (
      (specifier.startsWith('./') || specifier.startsWith('../')) &&
      context.parentURL &&
      context.parentURL.startsWith('file:')
    ) {
      const parentDir = path.dirname(fileURLToPath(context.parentURL));
      const resolved = resolveFileCandidate(path.resolve(parentDir, specifier));
      if (resolved) {
        return {
          url: pathToFileURL(resolved).href,
          shortCircuit: true,
        };
      }
    }

    return nextResolve(specifier, context);
  },

  load(url, context, nextLoad) {
    if (!url.startsWith('file:')) {
      return nextLoad(url, context);
    }

    const filePath = fileURLToPath(url);
    if (filePath.includes(`${path.sep}node_modules${path.sep}`)) {
      return nextLoad(url, context);
    }

    if (filePath.endsWith('.d.ts')) {
      return {
        format: 'module',
        source: 'export {};\n',
        shortCircuit: true,
      };
    }

    if (
      filePath.endsWith('.ts') ||
      filePath.endsWith('.tsx') ||
      filePath.endsWith('.mts')
    ) {
      const rawSource = fs.readFileSync(filePath, 'utf8');
      const transpiled = ts.transpileModule(rawSource, {
        fileName: filePath,
        compilerOptions: {
          module: ts.ModuleKind.ESNext,
          target: ts.ScriptTarget.ES2022,
          jsx: ts.JsxEmit.ReactJSX,
          esModuleInterop: true,
          isolatedModules: true,
          sourceMap: false,
        },
      });
      return {
        format: 'module',
        source: transpiled.outputText,
        shortCircuit: true,
      };
    }

    if (filePath.endsWith('.json')) {
      const rawJson = fs.readFileSync(filePath, 'utf8');
      return {
        format: 'module',
        source: `export default ${rawJson};\n`,
        shortCircuit: true,
      };
    }

    return nextLoad(url, context);
  },
});
