import { Badge, Button } from 'react-bootstrap';
import type { PlaceWordQuestion as Q } from '../types';
import type { QuestionProps } from './shared';
import { placeWordLabel, placeWordTokens } from '../engine/rules';

export default function PlaceWord({ question: q, answer, onChange, disabled }: QuestionProps<Q, number>) {
  const slots = Array.from({ length: q.tokens.length + 1 }, (_, i) => i);
  const word = placeWordLabel(q);
  // Tokens as they read with the word placed (capital letter moved to the new first word);
  // with nothing placed yet the sentence starts with a capital, so its case gives no hint.
  const shown =
    typeof answer === 'number'
      ? placeWordTokens(q, answer).filter((_, i) => i !== answer)
      : placeWordTokens(q, q.tokens.length).slice(0, -1);
  const placed = typeof answer === 'number' ? placeWordTokens(q, answer)[answer] : word;
  return (
    <>
      <p className="mb-2">
        Place the word{' '}
        <Badge bg="primary" className="fs-6">
          {word}
        </Badge>{' '}
        in the sentence. Tap the spot where it belongs.
      </p>
      <div className="d-flex flex-wrap align-items-center gap-1 place-word" role="group" aria-label="Sentence">
        {slots.map((pos) => (
          <span key={pos} className="d-inline-flex align-items-center gap-1">
            {answer === pos ? (
              <Button size="sm" variant="primary" disabled={disabled} onClick={() => onChange(pos)} aria-label={`${word} is placed here`}>
                {placed}
              </Button>
            ) : (
              <Button
                size="sm"
                variant="outline-secondary"
                className="slot"
                disabled={disabled}
                onClick={() => onChange(pos)}
                aria-label={`Insert "${word}" ${pos === 0 ? 'at the start' : `after "${shown[pos - 1]}"`}`}
              >
                ▾
              </Button>
            )}
            {pos < shown.length && <span>{shown[pos]}</span>}
          </span>
        ))}
      </div>
    </>
  );
}
