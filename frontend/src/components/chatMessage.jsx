import StudyText from './studyText';

export default function ChatMessage({ message }) {
  const isStudent = message.role === 'user';
  return <article className={'chat-message' + (isStudent ? ' student-message' : '')}>
    <h3>{isStudent ? 'You' : 'StudyBuddy'}</h3>
    {isStudent ? <p className="preserve-whitespace">{message.content}</p> : <StudyText content={message.content} />}
  </article>;
}
