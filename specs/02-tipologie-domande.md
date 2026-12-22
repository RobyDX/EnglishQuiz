# Tipologie di domande

Ogni tipologia ha: **scopo**, **interazione UI**, **schema JSON**, **regola di correzione**, **livelli consigliati**. Campi comuni a tutte le domande:

```jsonc
{
  "id": "a1-mc-001",        // univoco, formato <livello>-<sigla>-<nnn>
  "type": "multiple-choice",
  "level": "A1",
  "topics": ["verb-tenses"], // uno o più argomenti, vedi elenco sotto
  "prompt": "She ___ to school every day.", // consegna / testo
  "explanation": "With he/she/it, the present simple verb takes -s: she goes.", // OBBLIGATORIA: la regola, in inglese
  "wrongReasons": { "0": "'go' is the base form; it is used with I/you/we/they, not with 'she'." } // opzionale: perché ogni distrattore è sbagliato
}
```

- Tutto il testo (prompt, opzioni, `explanation`, `wrongReasons`) è **in inglese**.
- `explanation` = la **regola** grammaticale/lessicale in 1–2 frasi, con un esempio corretto.
- `wrongReasons` (chiave = indice dell'opzione, per i tipi a scelta) = **perché quella risposta specifica è sbagliata**. Se manca, l'app mostra "Your answer doesn't match the rule below." seguito dalla regola.
- **`word-bank`**: ogni parola del riquadro che non è la risposta giusta **deve** avere una spiegazione propria (obbligatorio, verificato dai test). Chiave = la parola (`"the"`), oppure `"<n° spazio da 0>:<parola>"` (es. `"0:are"`) quando la stessa parola è sbagliata per motivi diversi in spazi diversi. La chiave per spazio ha la precedenza. Esempio per *I saw ___ elephant*: `a` → "used before a consonant sound…", `the` → "used for something specific both people already know…". Quando più spazi sono sbagliati, le spiegazioni si mostrano tutte.
- **`fill-blank`, `verb-conjugate`, `error-correct`** (testo libero): `wrongReasons` è obbligatorio con almeno uno degli errori tipici; chiave = risposta errata normalizzata (minuscolo, senza punteggiatura finale), per i gap anche `"<n° spazio>:<risposta>"` (es. `"goed": "'go' is irregular: the past is 'went', not 'goed'."`).
- **`transform`, `word-order`, `place-word`, `error-spot`**: `wrongReasons` opzionale (chiave = risposta normalizzata o indice).
- **Fallback** (quando non c'è una spiegazione scritta per la risposta data), sempre legato alla risposta: scelta → `"X" does not fit here.`; gap → `"X" does not fit in gap n.`; error-spot → `"X" is correct in this sentence. The mistake is "Y".`; true/false → `Statement n is true/false according to the text.`; reading → `Question n: the text supports "Y".`; match → `"left" matches "right", not "X".`; poi sempre la regola.

Risposta data dall'utente = `A` (tipo specifico). Domanda non risposta = errata.

---

## 1. `multiple-choice` – Scelta multipla (parola/frase giusta)
- **Scopo**: scegliere la parola o la frase corretta tra 3–4 opzioni.
- **UI**: radio button (Bootstrap `list-group` selezionabile, ampio per il touch).
- **Schema**: `{ "options": ["go","goes","going"], "correct": 1 }`
- **Correzione**: indice scelto === `correct`.
- **Livelli**: A1–C2.

## 2. `verb-form` – Scegli la forma verbale giusta
- **Scopo**: scegliere la forma corretta del verbo (tempo, persona, ausiliare).
- **UI**: come `multiple-choice`, ma la frase mostra il verbo base tra parentesi e lo spazio evidenziato.
- **Schema**: `{ "verb": "go", "options": ["goes","went","has gone","is going"], "correct": 1 }`
  Esempio: *Yesterday he ___ (go) to London.* → `went`
- **Correzione**: indice === `correct`.
- **Livelli**: A1–C1.

## 3. `fill-blank` – Completa digitando
- **Scopo**: scrivere la parola mancante (o più parole).
- **UI**: `<input>` inline nella frase, uno per ogni `___`. Invio sposta al campo successivo / invia sull'ultimo.
- **Schema**: `{ "text": "I ___ a student and she ___ a teacher.", "answers": [["am"], ["is","'s"]] }`
  (`answers[i]` = risposte accettate per lo spazio *i*)
- **Correzione**: **tutti** gli spazi corretti (dopo normalizzazione e confronto tollerante su virgole e contrazioni, §6 progettazione; `exactMatch: true` lo spegne).
- **Livelli**: A1–C2.

## 4. `verb-conjugate` – Coniuga il verbo
- **Scopo**: scrivere la forma corretta del verbo tra parentesi.
- **UI**: input inline, verbo base mostrato come suggerimento.
- **Schema**: `{ "text": "They ___ (not / like) coffee.", "answers": [["don't like","do not like"]] }`
- **Correzione**: come `fill-blank`.
- **Livelli**: A1–C1.

## 5. `word-bank` – Completa con parole da un elenco
- **Scopo**: riempire gli spazi usando le parole di un riquadro (ognuna usata una volta).
- **UI**: per ogni spazio un `<select>` con le parole del riquadro; le parole già usate vengono evidenziate. Le parole del riquadro sono **mescolate** a ogni quiz (`buildQuiz`), perché nei dati la risposta è spesso la prima.
- **Schema**: `{ "bank": ["in","on","at","under"], "text": "The book is ___ the table.", "answers": ["on"] }`
- **Correzione**: tutti gli spazi uguali alla risposta.
- **Livelli**: A1–B2 (preposizioni, articoli, connettivi).

## 6. `place-word` – Posiziona la parola giusta nella frase
- **Scopo**: scegliere **dove** inserire una parola data (avverbi di frequenza, aggettivi, ausiliari, *not*…).
- **UI**: la frase è divisa in token; tra un token e l'altro compare un segnaposto cliccabile (▾). Al click, la parola viene inserita e mostrata nella frase; si può riposizionare.
- **Schema**:
  ```json
  { "word": "always",
    "tokens": ["She","goes","to","school","by","bus"],
    "correctPositions": [1] }
  ```
  `correctPositions` = indici di inserimento validi (0 = prima del primo token, n = dopo l'ultimo). Esempio: *She **always** goes…* → posizione 1.
- **Maiuscole**: i dati scrivono la frase come nella soluzione (se la parola va all'inizio, `word` può avere la maiuscola e `tokens[0]` è minuscolo). L'app mostra la parola da inserire **sempre in minuscolo** (tranne *I*), così la maiuscola non suggerisce la posizione; a frase vuota il primo token ha la maiuscola. Quando la parola è inserita, la maiuscola passa alla **nuova prima parola**: la parola inserita in posizione 0 prende la maiuscola e il vecchio primo token la perde, tranne *I* (*I'm*, …) e i nomi propri, segnati con `firstIsName: true` (es. *Anna*, *Everest*, *English*). Vale anche per *Your answer* / *Correct answer* (`placeWordTokens` in `rules.ts`).
- **Correzione**: la posizione scelta ∈ `correctPositions`.
- **Livelli**: A2–C1.

## 7. `word-order` – Riordina le parole
- **Scopo**: ricostruire una frase corretta da parole mescolate.
- **UI**: "chip" (pulsanti) toccabili: toccando una parola passa nell'area risposta, toccando nell'area risposta torna indietro. (Niente drag-and-drop obbligatorio, per mobile.)
- **Schema**: `{ "words": ["school","to","goes","she"], "solutions": [["she","goes","to","school"]] }`
- **Correzione**: la sequenza (case-insensitive, senza punteggiatura finale) coincide con una delle `solutions`.
- **Livelli**: A1–B2.

## 8. `error-spot` – Trova l'errore
- **Scopo**: individuare la parola sbagliata in una frase.
- **UI**: frase in token cliccabili; se ne seleziona uno.
- **Schema**: `{ "tokens": ["He","don't","like","pizza"], "wrongIndex": 1, "fix": "doesn't" }`
- **Correzione**: indice scelto === `wrongIndex`. La soluzione mostra anche `fix`: `"don't" should be "doesn't"`.
- **Parola da togliere**: `fix: ""` (stringa vuota) quando la correzione è eliminare la parola (*I can ~~to~~ swim*); `wrongIndex` è la parola da togliere e la soluzione mostra `"to" should be removed`. Mai scrivere l'istruzione in `fix` ("delete …"): il test sui dati lo vieta.
- **Livelli**: A2–C2.

## 9. `error-correct` – Correggi la frase
- **Scopo**: riscrivere correttamente una frase sbagliata.
- **UI**: textarea precompilata con la frase errata.
- **Schema**: `{ "wrong": "She have two brothers.", "solutions": ["She has two brothers."] }`
- **Correzione**: testo normalizzato ∈ `solutions`, con il confronto tollerante su virgole e contrazioni (§6 progettazione), mai se rende giusta la frase `wrong` o una chiave di `wrongReasons`; `exactMatch: true` per le domande su punteggiatura o contrazioni.
- **Livelli**: B1–C2.

## 10. `true-false` – Vero / Falso (con testo)
- **Scopo**: comprensione di un breve testo.
- **UI**: testo + una o più affermazioni, ciascuna con pulsanti Vero/Falso (btn-group).
- **Schema**: `{ "passage": "Tom lives in Rome…", "statements": [{"text":"Tom lives in Paris.","answer":false}] }`
- **Correzione**: tutte le affermazioni corrette = domanda corretta.
- **Livelli**: A1–C2.

## 11. `reading-mc` – Comprensione con scelta multipla
- **Scopo**: leggere un testo e rispondere a domande.
- **UI**: testo comprimibile (accordion) + sotto-domande a scelta multipla.
- **Schema**: `{ "passage": "…", "items": [{ "q": "…", "options": ["…"], "correct": 0 }] }`
- **Correzione**: tutte le sotto-domande corrette.
- **Livelli**: A2–C2.

## 12. `match-pairs` – Abbina
- **Scopo**: collegare parole ↔ definizioni / sinonimi / contrari (tutto in inglese).
- **UI**: colonna sinistra fissa; per ogni elemento un `<select>` con le opzioni di destra (mobile-friendly, no linee da tracciare).
- **Schema**: `{ "pairs": [{"left":"big","right":"large"},{"left":"happy","right":"glad"}] }` (le opzioni a destra sono mescolate in rendering)
- **Correzione**: tutte le coppie giuste.
- **Livelli**: A1–C2 (vocabolario).

## 13. `odd-one-out` – Trova l'intruso
- **Scopo**: scegliere la parola che non appartiene al gruppo.
- **UI**: gruppo di chip tra cui sceglierne uno.
- **Schema**: `{ "options": ["apple","banana","table","orange"], "correct": 2, "category": "fruit" }`
- **Correzione**: indice === `correct`.
- **Livelli**: A1–B1.

## 14. `sentence-choice` – Scegli la frase corretta
- **Scopo**: tra 3–4 frasi inglesi, scegliere quella grammaticalmente corretta o che meglio esprime un significato descritto **in inglese** (es. *"Which sentence correctly says that the action started in the past and continues now?"*). Niente italiano.
- **UI**: opzioni radio con frasi complete.
- **Schema**: `{ "options": ["…","…","…"], "correct": 0 }` (come `multiple-choice`, ma le opzioni sono frasi intere)
- **Correzione**: indice === `correct`.
- **Livelli**: A1–B2.

## 15. `transform` – Trasforma la frase
- **Scopo**: riscrivere la frase con una parola-guida (stile *key word transformation* B2–C2) o cambiando forma (attivo→passivo, diretto→indiretto).
- **UI**: frase originale, parola-guida in evidenza, textarea.
- **Schema**: `{ "original": "I haven't seen him for years.", "keyword": "LAST", "template": "The last time I ___ him was years ago.", "solutions": ["saw"] }` oppure `solutions` = frasi complete.
- **Correzione**: testo normalizzato ∈ `solutions`.
- **Livelli**: B1–C2.

---

## Argomenti (`topics`)
Ogni domanda ha **uno o più** argomenti (`topics: Topic[]`) tra le 15 categorie seguenti. Gli slug sono quelli di `TOPICS` in `src/types/index.ts`.

| Slug | Categoria | Esempi |
|------|-----------|--------|
| `verb-tenses` | Verb tenses | present/past/future/perfect, *to be*, *have*, domande e negazioni dei tempi |
| `modal-verbs` | Modal verbs | *can, could, must, should, have to* |
| `conditionals-wishes` | Conditionals & wishes | zero/first/second/third/mixed, *wish / if only* |
| `passive-reported-speech` | Passive & reported speech | passivo, causativo, discorso indiretto |
| `articles-determiners` | Articles & determiners | *a/an/the*, zero article, plurali, quantifiers |
| `pronouns-relative-clauses` | Pronouns & relative clauses | pronomi personali/possessivi, *who/which/that* |
| `adjectives-adverbs` | Adjectives & adverbs | comparativi, superlativi, avverbi di frequenza |
| `prepositions` | Prepositions | tempo, luogo, movimento, preposizioni dipendenti |
| `gerunds-infinitives-linking` | Gerunds, infinitives & linking words | *-ing* vs *to*, connettivi, inversione, cleft (C1–C2) |
| `everyday-life` | Everyday life | famiglia, casa, cibo, shopping, routine |
| `travel-places-leisure` | Travel, places & leisure | viaggi, trasporti, sport, hobby, intrattenimento |
| `work-education-technology` | Work, education & technology | lavoro, scuola, internet, dispositivi |
| `society-health-environment` | Society, health & environment | salute, natura, ambiente, politica, notizie |
| `phrasal-collocations-idioms` | Phrasal verbs, collocations & idioms | *look after, make a decision*, idiomi |
| `confusing-words-word-formation` | Confusing words & word formation | *make/do, say/tell*, falsi amici, prefissi/suffissi |

Le funzioni comunicative (saluti, telefonate, email) e le tipologie di lettura/cloze non sono argomenti: si coprono con le categorie sopra e con la matrice delle tipologie.

## Tipologie per livello (matrice di default)

| Tipo | A1 | A2 | B1 | B2 | C1 | C2 |
|------|----|----|----|----|----|----|
| multiple-choice | ● | ● | ● | ● | ● | ● |
| verb-form | ● | ● | ● | ● | ● | |
| fill-blank | ● | ● | ● | ● | ● | ● |
| verb-conjugate | ● | ● | ● | ● | ● | |
| word-bank | ● | ● | ● | ● | | |
| place-word | | ● | ● | ● | ● | |
| word-order | ● | ● | ● | ● | | |
| error-spot | | ● | ● | ● | ● | ● |
| error-correct | | | ● | ● | ● | ● |
| true-false | ● | ● | ● | ● | ● | ● |
| reading-mc | | ● | ● | ● | ● | ● |
| match-pairs | ● | ● | ● | ● | ● | ● |
| odd-one-out | ● | ● | ● | | | |
| sentence-choice | ● | ● | ● | ● | | |
| transform | | | ● | ● | ● | ● |

## Linee guida per scrivere nuove domande
1. Una sola risposta corretta non ambigua; se ci sono varianti valide, elencarle in `answers`/`solutions`.
2. Distrattori plausibili ma chiaramente errati.
3. Una `explanation` (la regola, 1–2 frasi **in inglese semplice** con esempio) per **ogni** domanda; `wrongReasons` per i distrattori più insidiosi.
4. Nessuna parola italiana nelle domande o nelle spiegazioni (tranne nomi propri).
5. Lessico e grammatica coerenti con il livello dichiarato.
6. Contenuti originali, senza riferimenti a testi protetti da copyright.
