function Bars({ widths, size = 'line' }) {
  return widths.map((width, index) => (
    <span key={index} className={`skeleton-bar skeleton-${size}`} style={{ width }} />
  ));
}

function Bubble({ student = false }) {
  return <div className={`chat-message skeleton-bubble${student ? ' student-message' : ''}`}>
    <Bars size="small" widths={['6rem']} />
    <Bars widths={student ? ['85%'] : ['100%', '87%', '62%']} />
  </div>;
}

function Shape({ variant }) {
  switch (variant) {
    case 'history':
      return [0, 1, 2].map((row) => <div key={row} className="skeleton-row">
        <Bars widths={[row === 1 ? '65%' : '78%']} />
        <Bars size="small" widths={['42%']} />
      </div>);
    case 'chat':
      return <>
        <Bars size="heading" widths={['62%']} />
        <div className="chat-log"><Bubble student /><Bubble /></div>
        <Bars size="control" widths={['100%']} />
      </>;
    case 'reply':
      return <Bubble />;
    case 'quiz':
      return <>
        <Bars size="heading" widths={['67%']} />
        {[0, 1, 2, 3].map((option) => <div key={option} className="quiz-option skeleton-option">
          <Bars size="small" widths={['70%']} />
        </div>)}
      </>;
    case 'roadmap':
      return <>
        <Bars size="heading" widths={['56%']} />
        <Bars widths={['100%']} />
        {[0, 1, 2].map((module) => <div key={module} className="skeleton-row">
          <Bars widths={['64%']} />
        </div>)}
      </>;
    case 'scenarios':
      return [0, 1].map((scenario) => <div key={scenario} className="scenario-item">
        <Bars widths={['71%', '92%', '65%']} />
      </div>);
    case 'auth':
    case 'register':
      return <>
        <div className="auth-intro skeleton-stack"><Bars size="heading" widths={['88%']} /><Bars widths={['75%', '57%']} /></div>
        <div className="panel skeleton-stack">
          <Bars size="heading" widths={['62%']} />
          <Bars size="control" widths={variant === 'register' ? ['100%', '100%', '100%', '100%'] : ['100%', '100%']} />
          <Bars size="control" widths={['8rem']} />
        </div>
      </>;
    case 'workspace':
      return <>
        <aside className="workspace-nav skeleton-stack"><Bars size="heading" widths={['9rem']} /><Bars widths={['75%', '68%', '77%', '62%']} /></aside>
        <div className="workspace-main skeleton-stack">
          <Bars size="heading" widths={['min(75%, 18rem)']} />
          <div className="panel reading-panel skeleton-stack"><Bars widths={['100%', '91%', '69%']} /></div>
        </div>
      </>;
    case 'field':
      return <Bars size="control" widths={['100%']} />;
    default:
      return <>
        <Bars size="heading" widths={['65%']} />
        <Bars widths={['100%', '94%', '71%']} />
        <div className="skeleton-stack study-divider"><Bars widths={['95%', '81%', '54%']} /></div>
      </>;
  }
}

export default function Skeleton({ label, variant, layout = '' }) {
  return <>
    {label && <span className="sr-only" role="status">{label}</span>}
    <div className={layout || 'skeleton-stack'} aria-hidden="true"><Shape variant={variant} /></div>
  </>;
}
