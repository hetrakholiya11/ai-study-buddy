import multer from 'multer';
import { randomUUID } from 'node:crypto';
import { tmpdir } from 'node:os';
import { extname } from 'node:path';

const extensions = new Set(['.pdf', '.txt', '.docx', '.pptx']);
const storage = multer.diskStorage({
  destination: tmpdir(),
  filename: (_req, file, callback) => callback(null, 'studybuddy-' + randomUUID() + extname(file.originalname).toLowerCase()),
});

export default multer({
  storage,
  fileFilter(_req, file, callback) {
    if (!extensions.has(extname(file.originalname).toLowerCase())) {
      return callback(Object.assign(new Error('Choose a PDF, TXT, DOCX, or PPTX file.'), { status: 400 }));
    }
    callback(null, true);
  },
  limits: { fileSize: 10 * 1024 * 1024, files: 10, fields: 5, fieldSize: 100_000, parts: 16 },
});
