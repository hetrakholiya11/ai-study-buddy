import { readFile, unlink } from 'node:fs/promises';
import { extname, basename } from 'node:path';
import { parseOffice } from 'officeparser';
import { fail, fieldText } from './studyRequest.js';

export const materialLimit = 90_000;

async function readDocument(file) {
  const extension = extname(file.originalname).toLowerCase();
  const buffer = await readFile(file.path);
  if (extension === '.txt') return buffer.toString('utf8');
  if (extension === '.pdf') {
    if (!buffer.subarray(0, 1024).includes(Buffer.from('%PDF-'))) throw new Error('Invalid PDF file.');
  } else if (buffer[0] !== 0x50 || buffer[1] !== 0x4b) {
    throw new Error('Invalid Office document.');
  }
  const result = await (await parseOffice(file.path, {
    ocr: false,
    extractAttachments: false,
    decompressionLimits: { maxUncompressedBytes: 80 * 1024 * 1024, maxZipEntries: 2500 },
  })).to('text');
  return typeof result === 'string' ? result : result?.value;
}

export async function readMaterials(req) {
  const files = Array.isArray(req.files) ? req.files : Object.values(req.files ?? {}).flat();
  if (req.file) files.push(req.file);
  try {
    if (!files.length) return { text: fieldText(req.body.text, materialLimit, 'Study material'), names: [] };
    const sources = [];
    let total = 0;
    for (const file of files) {
      const name = basename(file.originalname).replace(/[\r\n]/g, ' ').slice(0, 150);
      let text;
      try {
        text = (await readDocument(file))?.trim();
      } catch {
        fail(422, 'Could not read "' + name + '". Try a supported, unencrypted file.');
      }
      if (!text) fail(422, 'No readable text was found in "' + name + '".');
      total += text.length + name.length + 8;
      if (total > materialLimit) fail(413, 'The combined study material is too long. Try fewer pages or files.');
      sources.push({ name, text });
    }
    return { text: sources.map(({ name, text }) => name + '\n' + text).join('\n\n'), names: sources.map(({ name }) => name) };
  } finally {
    await Promise.allSettled(files.map((file) => unlink(file.path)));
  }
}
