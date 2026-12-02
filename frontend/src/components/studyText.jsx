function inline(text) {
  return text.split(/(\*\*[^*]+\*\*|`[^`]+`)/g).map((part, index) => {
    if (index % 2 === 0) return part;
    if (part.startsWith('**')) return <strong key={index}>{part.slice(2, -2)}</strong>;
    return <code key={index}>{part.slice(1, -1)}</code>;
  });
}

function collectBlocks(content) {
  const blocks = [];
  let block;
  for (const line of content.split(/\r?\n/)) {
    if (block?.kind === 'code') {
      if (/^\s*```\s*$/.test(line)) block = undefined;
      else block.lines.push(line);
      continue;
    }
    const fence = line.match(/^\s*```\s*([\w+-]*)\s*$/);
    const heading = line.match(/^\s*#{1,6}\s+(.+)$/);
    const bullet = line.match(/^\s*(?:[-*]|(\d+)\.)\s+(.+)$/);
    if (fence) {
      block = { kind: 'code', label: fence[1], lines: [] };
      blocks.push(block);
    } else if (heading) {
      blocks.push({ kind: 'heading', text: heading[1] });
      block = undefined;
    } else if (bullet) {
      const kind = bullet[1] ? 'ol' : 'ul';
      if (block?.kind !== kind) {
        block = { kind, start: Number(bullet[1]), lines: [] };
        blocks.push(block);
      }
      block.lines.push(bullet[2]);
    } else if (!line.trim()) {
      block = undefined;
    } else {
      if (block?.kind !== 'paragraph') {
        block = { kind: 'paragraph', lines: [] };
        blocks.push(block);
      }
      block.lines.push(line);
    }
  }
  return blocks;
}

// Render a small Markdown subset as React text and elements. No HTML is evaluated.
export default function StudyText({ content }) {
  return <div className="study-text">{collectBlocks(content).map((block, index) => {
    if (block.kind === 'heading') return <h3 key={index}>{inline(block.text)}</h3>;
    if (block.kind === 'code') return <div className="code-block" key={index}>{block.label && <span>{block.label}</span>}<pre tabIndex={0}><code>{block.lines.join('\n')}</code></pre></div>;
    if (block.kind === 'ul' || block.kind === 'ol') {
      const List = block.kind;
      return <List key={index} start={block.kind === 'ol' ? block.start : undefined}>{block.lines.map((line, position) => <li key={position}>{inline(line)}</li>)}</List>;
    }
    return <p key={index}>{inline(block.lines.join('\n'))}</p>;
  })}</div>;
}
