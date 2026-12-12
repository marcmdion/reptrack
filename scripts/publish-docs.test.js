import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { isNote, publishDocs } from './publish-docs.mjs';

function write(path, text = 'x') {
  mkdirSync(join(path, '..'), { recursive: true });
  writeFileSync(path, text);
}

describe('isNote', () => {
  it('keeps Markdown and .gitkeep, not build files', () => {
    expect(isNote('LESSONS.md')).toBe(true);
    expect(isNote('README.MD')).toBe(true);
    expect(isNote('.gitkeep')).toBe(true);
    expect(isNote('index.html')).toBe(false);
    expect(isNote('sw.js')).toBe(false);
  });
});

describe('publishDocs', () => {
  let root;
  let dist;
  let docs;

  beforeEach(() => {
    root = mkdtempSync(join(tmpdir(), 'publish-docs-'));
    dist = join(root, 'dist');
    docs = join(root, 'docs');
    write(join(dist, 'index.html'), 'new');
    write(join(dist, 'assets', 'index-new.js'));
  });

  afterEach(() => rmSync(root, { recursive: true, force: true }));

  it('keeps every note and drops old build files', () => {
    write(join(docs, 'LESSONS.md'), 'lessons');
    write(join(docs, 'features', 'log-ux.md'), 'page');
    write(join(docs, 'adr', '.gitkeep'), '');
    write(join(docs, 'adr', '0001-offline.md'), 'adr');
    write(join(docs, 'index.html'), 'old');
    write(join(docs, 'assets', 'index-old.js'));
    write(join(docs, 'old-tool', 'graph.html'));

    publishDocs(dist, docs);

    expect(readFileSync(join(docs, 'LESSONS.md'), 'utf8')).toBe('lessons');
    expect(existsSync(join(docs, 'features', 'log-ux.md'))).toBe(true);
    expect(existsSync(join(docs, 'adr', '.gitkeep'))).toBe(true);
    expect(existsSync(join(docs, 'adr', '0001-offline.md'))).toBe(true);
    expect(readFileSync(join(docs, 'index.html'), 'utf8')).toBe('new');
    expect(existsSync(join(docs, 'assets', 'index-new.js'))).toBe(true);
    expect(existsSync(join(docs, 'assets', 'index-old.js'))).toBe(false);
    expect(existsSync(join(docs, 'old-tool'))).toBe(false);
    expect(existsSync(join(docs, '.nojekyll'))).toBe(true);
  });

  it('works when docs/ does not exist yet', () => {
    publishDocs(dist, docs);
    expect(existsSync(join(docs, 'index.html'))).toBe(true);
  });

  it('refuses to run without a build', () => {
    rmSync(dist, { recursive: true });
    expect(() => publishDocs(dist, docs)).toThrow(/not found/);
  });
});
