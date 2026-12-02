import { Link } from 'react-router-dom';
import { useId, useState } from 'react';
import Skeleton from './skeleton';

export default function StudyHistory({ title, items, loading, error, reload, selected, href, details, newAction }) {
  const bodyId = useId();
  const [expanded, setExpanded] = useState(true);
  return <section className="panel study-history">
    <div className="panel-header"><h2>{title}</h2><div className="actions">{newAction}
      <button className="text-link" type="button" aria-expanded={expanded} aria-controls={bodyId} onClick={() => setExpanded(!expanded)}>{expanded ? 'Hide list' : 'Show list'}</button>
    </div></div>
    <div id={bodyId} hidden={!expanded}>
    {error && <div className="notice"><p role="alert">{error}</p><button className="text-link" type="button" onClick={reload}>Retry</button></div>}
    {loading && <Skeleton label={'Loading ' + title.toLowerCase() + '…'} variant="history" layout="history-list" />}
    {items && !items.length && <p className="field-hint">Saved items will appear here.</p>}
    {items?.length > 0 && <ul className="history-list">{items.map((item) => (
      <li key={item._id}><Link to={href(item)} aria-current={selected === item._id ? 'true' : undefined}>
        <strong>{item.title}</strong>
        {details && <span>{details(item)}</span>}
      </Link></li>
    ))}</ul>}
    </div>
  </section>;
}
