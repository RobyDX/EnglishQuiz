# Modello dati e storage

## Tipi TypeScript (`src/types/`)

```ts
export type Level = 'A1' | 'A2' | 'B1' | 'B2' | 'C1' | 'C2';

export type QuestionType =
  | 'multiple-choice' | 'verb-form' | 'fill-blank' | 'verb-conjugate'
  | 'word-bank' | 'place-word' | 'word-order' | 'error-spot' | 'error-correct'
  | 'true-false' | 'reading-mc' | 'match-pairs' | 'odd-one-out'
  | 'sentence-choice' | 'transform';

export interface QuestionBase {
  id: string;           // univoco globalmente, es. "a1-mc-001"
  type: QuestionType;
  level: Level;
  topics?: Topic[];                  // uno o più argomenti tra le 15 categorie (vedi 02, `TOPICS`)
  topic: string;                     // slug libero legacy, usato dal test di livello; da rimuovere a migrazione completa
  prompt: string;
  explanation: string;                    // regola, in inglese (obbligatoria)
  wrongReasons?: Record<string, string>;  // perché una risposta sbagliata specifica è errata, in inglese
  exactMatch?: boolean;                   // solo risposte digitate: niente confronto tollerante su virgole/contrazioni (02, 01 §6)
}

// place-word: `firstIsName?: boolean` = il primo token è un nome proprio e tiene la maiuscola (02 §6)
// error-spot: `fix: ""` = la parola va tolta (02 §8)

// Question = unione discriminata su `type`; i payload sono definiti in 02-tipologie-domande.md

export interface QuizSession {
  level: Level;
  questions: Question[];
  answers: Record<string, unknown>;   // id domanda -> risposta (tipo dipende da type)
  status: 'answering' | 'submitted';
  showSolutions: boolean;
}

export interface QuizResult {
  total: number;
  correct: number;
  percent: number;                    // intero 0-100
  perQuestion: Record<string, boolean>;
}

export interface HistoryEntry {
  date: string;                       // ISO 8601
  level: Level;
  total: number;
  correct: number;
  percent: number;
}
```

## Forma delle risposte per tipologia

| Tipo | Risposta `A` |
|------|--------------|
| multiple-choice, verb-form, odd-one-out, sentence-choice | `number` (indice opzione) |
| fill-blank, verb-conjugate, word-bank | `string[]` (una per spazio) |
| place-word | `number` (posizione di inserimento) |
| word-order | `string[]` (parole nell'ordine scelto) |
| error-spot | `number` (indice token) |
| error-correct, transform | `string` |
| true-false | `boolean[]` |
| reading-mc | `number[]` |
| match-pairs | `Record<string,string>` (left → right) |

## File dei contenuti
- `src/data/<livello>/<tipo>.json`, ciascuno: `{ "level": "A1", "type": "multiple-choice", "questions": Question[] }`.
- Caricamento lazy di un livello alla volta tramite `import.meta.glob` in `src/data/index.ts`.
- Test di validazione (`src/data/data.test.ts`): vedi `07-contenuti.md`.

## Persistenza (`localStorage`)
| Chiave | Contenuto |
|--------|-----------|
| `eq.prefs` | `{ lastLevel: Level, questionCount: 5\|10\|20\|40 }` (gli argomenti non si salvano: a ogni apertura di `#/quiz` nessun argomento è selezionato = tutti) |
| `eq.history` | `HistoryEntry[]` (max 50, i più recenti in testa) |
| `eq.placement` | `PlacementSaved` = `{ date: string, level: Level, perLevel: Record<Level, { answered: number, correct: number }> }`: ultimo test di livello (`answered` = domande fatte a quel livello, saltate incluse; `correct` = giuste) |
| `eq.placementHistory` | `PlacementSaved[]` (max 50, i più recenti in testa): storico dei test di livello. Se manca l'ultimo `eq.placement` (dati di versioni precedenti), lo si mostra comunque in testa. "Clear history" svuota sia lo storico sia `eq.placement` (il livello attuale sparisce) |
| `eq.seen.<livello>` | `string[]` ultimi ~100 `id` visti, per evitare ripetizioni |

- Il quiz in corso **non** è persistito (MVP). Ogni scheda del browser/indirizzo ha il suo archivio: niente sincronizzazione tra browser o dispositivi.
- Un quiz viene scritto in `eq.history` **una sola volta** (scrittura fuori dagli updater di React). Al caricamento, i doppioni lasciati da versioni vecchie (stesso livello e punteggio, a meno di 2 s di distanza) vengono ignorati.
- Accesso sempre in `try/catch` (modalità privata / storage disabilitato): l'app deve funzionare senza.
- Versioning: le chiavi hanno prefisso `eq.`; eventuali migrazioni future con campo `v`.
