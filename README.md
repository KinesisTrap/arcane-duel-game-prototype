# Arcane Duel — prototype

A fast, decision-dense **deckbuilding × CCG hybrid**: two archmages duel by channelling Arcane Power into spells, creatures and artifacts, upgrading a personal deck and overwhelming the opponent. A single match lasts ~10–15 minutes.

This repository is a **playable vertical slice** (single-player vs AI) plus a full Game Design Document. The rules engine is fully decoupled from presentation so it can grow and migrate to a commercial engine without a rewrite.

## Play the demo

A browser build is deployed to GitHub Pages — no checkout or local setup required:

**https://kinesistrap.github.io/arcane-duel-game-prototype/**

> The demo updates automatically on every push to `main` via GitHub Actions.

## Design document

The complete GDD lives in [`docs/GDD.md`](docs/GDD.md) (also available as `docs/GDD.html` / `docs/GDD.pdf`). It covers the high concept, design pillars, core loop, systems, content and production notes.

## Gameplay at a glance

- **Two resources.** Per-turn **Arcane** (resets to 0 each turn) vs. bankable **Essence** — a constant tempo-vs-investment tension.
- **Two identities.** *Fire* = aggression and reach; *Water* = sustain and resilience.
- **Free play, paid acquisition.** Cards in hand are played for free (deckbuilder model); Arcane and Essence are spent to buy new cards into the deck.
- **Automatic combat.** At end of turn all of the active player's creatures attack; resolution is deterministic and easy to read.
- **Low variance.** Randomness is limited to deck shuffles and market order.

## Tech stack

- **TypeScript** monorepo (npm workspaces)
- **`@arcane-duel/core`** — engine-agnostic, data-driven rules engine (state, actions, events, AI). Cards are defined in [`packages/core/data/cards.json`](packages/core/data/cards.json).
- **`@arcane-duel/web`** — React + Vite presentation layer.

## Project structure

```
packages/
  core/    Rules engine, card data, AI (no UI dependencies)
  web/     React + Vite client
docs/      Game Design Document (md / html / pdf)
```

## Run locally

Requires Node.js 20+.

```bash
npm install        # install workspace dependencies
npm run dev        # start the web client (http://localhost:5173)
```

Other scripts:

```bash
npm run build      # build core, then the web client (output: packages/web/dist)
npm test           # run the core engine test suite
```

## License

Prototype / portfolio project. All rights reserved unless stated otherwise.
