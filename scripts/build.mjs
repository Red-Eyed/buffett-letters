import { readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const root = dirname(dirname(fileURLToPath(import.meta.url)));
const htmlPath = join(root, 'index.html');
const html = await readFile(htmlPath, 'utf8');
const payloadPattern = /<script id="book-data" type="application\/json">([\s\S]*?)<\/script>/;
const match = html.match(payloadPattern);
if (!match) throw new Error('The HTML book has no chapter catalog.');
const chapters = JSON.parse(match[1]);

/** Missing Ukrainian files retain any translation already embedded in the book. */
async function readTranslation(id, previous) {
  try {
    return await readFile(join(root, 'letters/uk', id + '.md'), 'utf8');
  } catch (error) {
    if (error.code === 'ENOENT') return previous || '';
    throw error;
  }
}

for (const chapter of chapters) {
  if (!/^[\w.() -]+$/.test(chapter.id)) {
    throw new Error('Unsafe chapter identifier: ' + chapter.id);
  }
  chapter.en = await readFile(join(root, 'letters/en', chapter.id + '.md'), 'utf8');
  if (!chapter.en.trim()) throw new Error('Empty English chapter: ' + chapter.id);
  chapter.uk = await readTranslation(chapter.id, chapter.uk);
}

// Escape markup delimiters so imported text cannot terminate the JSON script block.
const payload = JSON.stringify(chapters).replace(/</g, '\\u003c');
const output = html.replace(payloadPattern, () =>
  '<script id="book-data" type="application/json">' + payload + '</script>');
await writeFile(htmlPath, output);
console.log('Built index.html with ' + chapters.length + ' chapters.');
