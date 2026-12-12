// Copies the Vite build (dist/) into docs/, which GitHub Pages serves.
// Old build files in docs/ are removed first, but notes are kept:
// any Markdown file (LESSONS.md, features/, adr/ ...) and .gitkeep files.
import { cpSync, existsSync, readdirSync, rmSync, rmdirSync, writeFileSync } from 'node:fs';
import { extname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

export function isNote(name) {
  return extname(name).toLowerCase() === '.md' || name === '.gitkeep';
}

// Removes every non-note file under dir, then any folder left empty.
// Returns true when dir itself is now empty.
export function clearBuildFiles(dir) {
  let empty = true;
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) {
      if (clearBuildFiles(path)) rmdirSync(path);
      else empty = false;
    } else if (isNote(entry.name)) {
      empty = false;
    } else {
      rmSync(path, { force: true });
    }
  }
  return empty;
}

export function publishDocs(distDir, docsDir) {
  if (!existsSync(distDir)) throw new Error(`${distDir} not found. Run the build first.`);
  if (existsSync(docsDir)) clearBuildFiles(docsDir);
  cpSync(distDir, docsDir, { recursive: true });
  writeFileSync(join(docsDir, '.nojekyll'), '');
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  publishDocs(process.argv[2] ?? 'dist', process.argv[3] ?? 'docs');
  console.log('Published dist/ to docs/ (notes kept).');
}
