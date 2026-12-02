import { useId, useState } from 'react';
import { noteFileBytes, studyFileTypes } from '../services/aiService';

export default function MaterialFiles({ files, onChange, maxFiles = 10, disabled }) {
  const hint = useId();
  const [error, setError] = useState('');
  const [over, setOver] = useState(false);

  function pick(selection) {
    if (disabled || !selection.length) return;
    setError('');
    const incoming = Array.from(selection);
    const invalid = incoming.find((file) => !/\.(pdf|txt|docx|pptx)$/i.test(file.name) || !file.size || file.size > noteFileBytes);
    if (invalid) {
      setError(invalid.name + ' must be a nonempty PDF, TXT, DOCX or PPTX file up to 10 MB.');
      return;
    }
    const next = maxFiles === 1 ? [] : [...files];
    for (const file of incoming) {
      if (!next.some((selected) => selected.name === file.name && selected.size === file.size && selected.lastModified === file.lastModified)) next.push(file);
    }
    if (next.length > maxFiles) {
      setError('Choose up to ' + maxFiles + (maxFiles === 1 ? ' file.' : ' files.'));
      return;
    }
    onChange(next);
  }

  return <div className={'file-drop' + (over ? ' dragging' : '')}
    onDragOver={(event) => { event.preventDefault(); if (!disabled) setOver(true); }}
    onDragLeave={() => setOver(false)}
    onDrop={(event) => { event.preventDefault(); setOver(false); pick(event.dataTransfer.files); }}>
    <label className="file-picker btn btn-secondary">
      {maxFiles === 1 ? 'Choose a file' : 'Choose files'}
      <input type="file" className="sr-only" accept={studyFileTypes} multiple={maxFiles > 1} disabled={disabled} aria-describedby={hint} onChange={(event) => {
        pick(event.target.files);
        event.target.value = '';
      }} />
    </label>
    <p id={hint} className="field-hint">Drop {maxFiles === 1 ? 'one file' : 'up to ' + maxFiles + ' files'} here. PDF, TXT, DOCX, or PPTX, up to 10 MB each.</p>
    {error && <p className="form-error" role="alert">{error}</p>}
    {!!files.length && <ul className="material-list">{files.map((file, index) => <li key={file.name + file.size + file.lastModified} className="file-selected">
      <strong>{file.name}</strong><button type="button" className="text-link" disabled={disabled} aria-label={'Remove ' + file.name} onClick={() => {
        setError('');
        onChange(files.filter((_item, position) => position !== index));
      }}>Remove</button>
    </li>)}</ul>}
  </div>;
}
