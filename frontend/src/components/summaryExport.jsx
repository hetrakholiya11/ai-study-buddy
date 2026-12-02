import { useState } from 'react';
import { aiService } from '../services/aiService';
import { downloadFile, downloadText } from '../services/downloadText';
import { studyError } from '../services/useStudyData';

export default function SummaryExport({ summary, publicLink = false }) {
  const [status, setStatus] = useState('');
  const [downloading, setDownloading] = useState(false);
  const plainText = summary.summaryText + '\n';

  async function copy() {
    try {
      await navigator.clipboard.writeText(plainText);
      setStatus('Summary copied.');
    } catch {
      setStatus('Could not access the clipboard. Use Download text to save a copy.');
    }
  }

  async function pdf() {
    setStatus('');
    setDownloading(true);
    try {
      downloadFile('studybuddy-summary.pdf', await aiService.getSummaryPDF(summary._id, publicLink));
    } catch (error) {
      setStatus(studyError(error, 'The PDF could not be downloaded. Try again or download the text.'));
    } finally {
      setDownloading(false);
    }
  }

  return <>
    <div className="actions">
      <button className="btn btn-secondary" type="button" onClick={copy}>Copy summary</button>
      <button className="btn btn-secondary" type="button" onClick={() => downloadText('studybuddy-summary.txt', plainText)}>Download text</button>
      <button className="btn btn-primary" type="button" onClick={pdf} disabled={downloading}>{downloading ? 'Preparing PDF…' : 'Download PDF'}</button>
    </div>
    <div role="status">{status && <p className="notice">{status}</p>}</div>
  </>;
}
