import { readdir, readFile } from 'node:fs/promises';
import path from 'node:path';
import { markdownToPdf } from './markdownToPdf';

const LIBRARY_DIR = path.resolve(__dirname, '../../../demo-documents');

export async function loadDemoLibrary(slug: string) {
  const dir = path.join(LIBRARY_DIR, slug);
  const names = (await readdir(dir)).filter((name) => !name.startsWith('.')).sort();

  return Promise.all(
    names.map(async (name) => {
      const source = await readFile(path.join(dir, name));
      const buffer = name.endsWith('.pdf.md')
        ? await markdownToPdf(source.toString('utf8'))
        : source;

      return { originalname: name.replace(/\.pdf\.md$/, '.pdf'), buffer, size: buffer.length };
    }),
  );
}
