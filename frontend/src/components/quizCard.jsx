export default function QuizCard({ question, position, total, selected, onSelect, review = false, disabled = false }) {
  return (
    <fieldset className="quiz-question" disabled={disabled}>
      <legend><span className="eyebrow">Question {position} of {total}</span><span className="question-text">{question.question}</span></legend>
      {question.options.map((option, index) => {
        const isAnswer = index === question.correctAnswer;
        const isSelected = index === selected;
        const contents = <><span>{option}</span>{review && isAnswer && <strong>Correct answer</strong>}{review && isSelected && <strong>{isAnswer ? 'Your answer' : 'Your answer (incorrect)'}</strong>}</>;
        return review
          ? <div className={'quiz-option ' + (isAnswer ? 'quiz-correct' : isSelected ? 'quiz-incorrect' : '')} key={index}>{contents}</div>
          : <label className="quiz-option" key={index}><input type="radio" name={'question-' + position} checked={isSelected} onChange={() => onSelect(index)} />{contents}</label>;
      })}
      {review && typeof question.explanation === 'string' && <p className="notice">{question.explanation}</p>}
    </fieldset>
  );
}
