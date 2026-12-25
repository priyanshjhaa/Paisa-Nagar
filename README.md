# Paisa Nagar (पैसा नगर)

A town defence game where the town is your personal finances. Your salary arrives by train, you send your money to work, your bills attack at night, and The Paisa Times reports what happened.

**Phase 1, Real Town:** one playable month with made-up numbers.

**Phase 2, Dream Town:** a year in about a minute on a copy of the town, with random events and a verdict. Add `?seed=6` to the address to replay a particular year.

```bash
npm install
npm run dev     # http://localhost:5183
npm test
```

- `src/engine` holds the money rules. Whole rupees, no drawing code. The only randomness is Dream Town's, and it is seeded.
- `src/game` draws the town (PixiJS) and plays out what the engine decided.
- `src/ui` holds the panels, dialogs and newspaper.

Real financial data must never be committed. `src/engine/sample.ts` is fictional.
