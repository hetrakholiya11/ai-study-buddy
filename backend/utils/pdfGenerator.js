import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { existsSync } from 'node:fs';
import PDFDocument from 'pdfkit';

const bodyFont = resolve(dirname(fileURLToPath(import.meta.url)), '../assets/StudyBuddyPDF.ttf');
const ink = '#172a34';
const accent = '#9c3c2c';

function clean(text) {
  return String(text ?? '').replace(/\*\*/g, '');
}

export function generateSummaryPDF(summary, response) {
  const doc = new PDFDocument({ size: 'A4', margin: 48, info: { Title: summary.title, Author: 'StudyBuddy' } });
  doc.on('error', (error) => response.destroy(error));
  if (existsSync(bodyFont)) doc.font(bodyFont);
  doc.pipe(response);
  doc.fillColor(accent).fontSize(10).text('STUDYBUDDY');
  doc.moveDown(.5).fillColor(ink).fontSize(23).text(summary.title);
  doc.moveDown(.5).fillColor(accent).fontSize(15).text('Study summary').moveDown(.5);

  for (const line of summary.summaryText.split(/\r?\n/)) {
    const heading = line.match(/^\s*#{1,6}\s+(.+)$/);
    const bullet = line.match(/^\s*[-*]\s+(.+)$/);
    if (heading) doc.moveDown(.35).fillColor(accent).fontSize(13).text(clean(heading[1]));
    else if (bullet) doc.fillColor(ink).fontSize(11).text('• ' + clean(bullet[1]), { indent: 10 });
    else if (line.trim()) doc.fillColor(ink).fontSize(11).text(clean(line));
    else doc.moveDown(.35);
  }

  if (summary.scenarios?.length) {
    doc.addPage().fillColor(accent).fontSize(15).text('Practice scenarios').moveDown(.5);
    for (const item of summary.scenarios) {
      doc.fillColor(ink).fontSize(11);
      for (const text of [item.scenario, item.question, item.answer, item.explanation]) if (text) doc.text(clean(text)).moveDown(.22);
      doc.moveDown(.65);
    }
  }
  doc.end();
}
