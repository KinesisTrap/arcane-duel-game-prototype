# Arcane Duel — Game Design Document

> A fast, decision-dense duel of archmages that fuses **deckbuilding** (Star Realms, Hero Realms) with **collectible card game** combat (Hearthstone-style board play).

| | |
|---|---|
| **Working title** | Arcane Duel |
| **Document version** | 1.0 |
| **Status** | Playable vertical slice |
| **Last updated** | 2026-06-16 |
| **Author / Designer** | Petr |
| **Genre** | Single-player tactical card game (deckbuilder × CCG hybrid) |
| **Platform (target)** | PC (Windows / macOS / Linux); prototype runs in-browser |
| **Engine (prototype)** | TypeScript + React/Vite, engine-agnostic core |
| **Players** | 1 (vs AI); architecture supports hot-seat / online later |
| **Session length** | 10–15 minutes |

> **Document structure note.** This GDD follows a conventional professional layout (high-concept → pillars → core loop → systems → content → production), adapted from widely used industry templates (e.g. the "10-page design doc" approach popularized by Scott Rogers' *Level Up!* and common studio GDD skeletons). It is written to double as a living development reference and a portfolio piece.

---

## 1. High Concept

Two archmages meet in a **ritual duel**. They never strike each other directly. Instead, each channels **Arcane Power** into spells, creatures, and artifacts, gradually upgrading a personal deck and overwhelming the opponent.

The game asks one question every turn: **where do you invest your power right now** — into immediate tempo, into long-term deck quality, or into banked elemental resources for a stronger future turn?

**Elevator pitch:** *"A 12-minute deckbuilding duel where every card you buy reshapes the deck you'll draw next turn, and Fire and Water pull you toward opposite playstyles."*

---

## 2. Vision & Design Pillars

The entire design is filtered through five pillars. Any feature that does not serve a pillar is cut.

1. **Clarity over complexity.** Few rules, no hidden state, readable board. A new player should understand a full turn within one minute.
2. **Meaningful decisions, minimal randomness.** Randomness is limited to deck shuffles and market order. Every turn presents clear, consequential trade-offs.
3. **Two expressive identities.** *Fire* = aggression and reach; *Water* = sustain and resilience. Players should *feel* the archetype they are building.
4. **Fast, complete matches.** A game resolves in 10–15 minutes with a clear winner.
5. **Build to extend.** Content is data-driven; the rules engine is isolated from presentation so the game can grow and migrate to a commercial engine without a rewrite.

---

## 3. Target Audience & Market Context

- **Primary audience:** players of digital deckbuilders and card battlers (Slay the Spire, Star Realms, Hearthstone, Marvel Snap) who want short, thoughtful sessions.
- **Secondary audience:** tabletop card-game fans looking for a quick digital duel.
- **Positioning:** a *short-session, low-variance* alternative to long ladder-grind card games. The hybrid of "buy cards into your deck" + "play them onto a board" is the core differentiator.

**Unique selling points**
- Dual-currency economy (per-turn **Arcane** vs. bankable **Essence**) that creates a genuine tempo-vs-investment tension.
- Three distinct acquisition systems (trade row, sequential elemental stacks, unlimited essences) on a single compact board.
- Deterministic combat resolution that is trivial to read and to balance.

---

## 4. Core Gameplay Loop

```mermaid
flowchart TD
    A[Start of turn: Arcane resets to 0, draw 5 cards] --> B[Play cards from hand for free]
    B --> C{Generated Arcane / banked Essence}
    C --> D[Buy: Essences, Arcane row, Fire/Water top card]
    D --> E[End turn]
    E --> F[All your creatures attack automatically]
    F --> G[Arcane trade row refills to 5]
    G --> H[Opponent's turn]
    H --> A
```

**One turn, step by step**
1. **Upkeep.** Active player's Arcane is set to **0**; the player draws back up to a 5-card hand.
2. **Play phase.** Cards are played from hand **for free** (pure deckbuilder model). Played cards generate value: `Arcane Spark` gives Arcane, creatures enter the board, spells resolve, artifacts trigger.
3. **Buy phase.** The player spends **Arcane** (this turn only) and **Essence** (banked) to acquire new cards and resources. Buying and playing are interleaved freely.
4. **End of turn.** All of the active player's creatures attack automatically; the shared Arcane trade row refills to five; control passes to the opponent.

---

## 5. Game Systems

### 5.1 Victory & Defeat
- Each archmage begins with **20 Health**.
- A player **loses** when their Health reaches **0**. The opponent wins immediately.
- There are no draws in the current scope (combat is sequential; lethal is checked per hit).

### 5.2 Resource Economy (dual currency)

The economy is the heart of the design: a **use-it-or-lose-it** resource in tension with a **bankable** one.

| Resource | How it is gained | Persistence | Spent on |
|---|---|---|---|
| **Arcane Power** (`✦`) | **Only** by playing cards that grant it (`Arcane Spark` = +1). Starts each turn at **0**. | Resets to 0 every turn (does **not** carry over). | Buying Essences and Arcane-deck cards. |
| **Fire Essence** (`🔥`) | Bought from the Essence stack for **2 Arcane**. | **Banked** — persists across turns. | Buying Fire-deck cards. |
| **Water Essence** (`💧`) | Bought from the Essence stack for **2 Arcane**. | **Banked** — persists across turns. | Buying Water-deck cards. |

- **Design intent.** Arcane forces "spend it now" decisions; Essence lets a player *save power across turns* to reach expensive elemental cards. Converting surplus Arcane into Essence is the primary long-game lever. Spent Essence returns to a conceptually infinite pool.
- **Cap.** Arcane is capped at **10** to prevent runaway accumulation in a single turn.

### 5.3 Card Acquisition — Three Markets

All markets are **shared** between both players.

**A) Essence Stack (unlimited).**
`Fire Essence` and `Water Essence` are always available and can be bought any number of times per turn (Arcane permitting). Conceptually an infinite face-up stack.

**B) Arcane Trade Row (a "shop"/trade row).**
The neutral Arcane deck is shuffled face-down; **five** cards are revealed into an open row. The player may buy **any** revealed card with Arcane. At the **end of each turn** the row **refills to five** from the draw pile. This is the classic deckbuilder trade row.

**C) Elemental Stacks — Fire & Water (sequential reveal).**
Each elemental deck is a shuffled face-down stack with **only the top card revealed and purchasable**. When the top card is bought, the next card flips up. This creates anticipation and a light "take it or it blocks the next card" tension. Fire cards cost Fire Essence; Water cards cost Water Essence.

> **Rarity = power.** A card's number of copies in its deck is inversely related to its strength. Weaker cards appear more often (higher copy count); premium cards are rare. This makes deck order meaningful without adding explicit rarity rules.

### 5.4 Where Bought Cards Go
- **Creatures & Spells** → the buyer's **discard pile** (shuffled back into the deck on the next reshuffle), the standard deckbuilder cycle.
- **Artifacts** → **equipped directly to the hero** (they are *not* shuffled into the deck). One artifact slot per hero.

### 5.5 Deck, Hand & Draw
- **Starting deck (per player):** 7 × `Arcane Spark` + 3 × `Apprentice` (10 cards).
- **Hand:** the player draws up to **5 cards** at the start of each turn.
- **Reshuffle:** when the draw pile is empty, the discard pile is shuffled to form a new draw pile (seeded RNG — reproducible).

### 5.6 The Board
Each player controls:
- **1 Hero** (carries Health and the artifact).
- **Up to 3 Creatures.**
- **1 Artifact slot.**

No other zones exist in the current scope, keeping the board readable.

### 5.7 Combat (deterministic, end-of-turn)
At the end of the active player's turn, **all of their creatures attack automatically**:
- Creatures attack **left to right**.
- **Targeting priority:** enemy creatures first (in order), then the enemy hero once no blockers remain.
- **Simultaneous trade:** when a creature attacks a creature, both deal their Attack to each other at once.

**Example.** A `4/3` attacks a `2/6`. The defender takes 4 (→ `2/2`), the attacker takes 2 (→ `4/1`); both survive. A `4/3` vs a `1/3`: defender dies, attacker survives at `4/2`.

> **Why automatic combat?** It removes fiddly attack micro-management, reinforces Pillar 1 (clarity), and makes outcomes fully predictable for planning and for balancing.

### 5.8 Artifacts (charge engines)
Artifacts are persistent, hero-attached engines that reward committing to an element:
- **Fire Wand** — each Fire card you play adds **1 charge**; at **3 charges** it deals **5 damage to a random enemy**, then resets.
- **Water Crystal** — each Water card you play adds **1 charge**; at **3 charges** it restores **3 Health** to your hero, then resets.

### 5.9 Playstyle Identities

| | **Fire — Aggression / Reach** | **Water — Sustain / Control** |
|---|---|---|
| Fantasy | Burn the opponent down | Outlast and stabilize |
| Creatures | High Attack, fragile | High Health, durable |
| Spells | Direct damage (`Fire Bolt`) | Healing (`Healing Stream`) |
| Artifact | Burst damage engine | Healing engine |
| Win condition | Race to 0 HP | Grind the opponent out |

---

## 6. Content — First Card Set

13 card definitions across starter, essence, and three market decks. **Stat notation:** `Attack/Health`. Values below reflect the live data (`packages/core/data/cards.json`).

### Starter cards (opening deck only, not purchasable)
| Card | Type | Element | Stats / Effect | Copies |
|---|---|---|---|---|
| Arcane Spark | Resource | Neutral | +1 Arcane Power when played | 7 |
| Apprentice | Creature | Neutral | 1/1 | 3 |

### Essence stack (unlimited; cost in Arcane)
| Card | Element | Effect | Cost |
|---|---|---|---|
| Fire Essence | Fire | Bank +1 Fire Essence | ✦ 2 |
| Water Essence | Water | Bank +1 Water Essence | ✦ 2 |

### Arcane Trade Row (cost in Arcane; copies = rarity)
| Card | Stats / Effect | Cost | Copies |
|---|---|---|---|
| Guardian | 1/3 defender | ✦ 3 | 5 |
| Arcane Sentinel | 3/3 balanced | ✦ 4 | 3 |
| Arcane Golem | 4/4 finisher | ✦ 5 | 2 |

### Fire Deck (top card only; cost in Fire Essence)
| Card | Type | Stats / Effect | Cost | Copies |
|---|---|---|---|---|
| Fire Elemental | Creature | 4/3 aggressive | 🔥 2 | 2 |
| Fire Bolt | Spell | Deal 4 damage to any enemy | 🔥 1 | 2 |
| Fire Wand | Artifact | 3 Fire charges → 5 damage to a random enemy | 🔥 2 | 1 |

### Water Deck (top card only; cost in Water Essence)
| Card | Type | Stats / Effect | Cost | Copies |
|---|---|---|---|---|
| Water Spirit | Creature | 2/6; Battlecry: restore 5 Health | 💧 2 | 2 |
| Healing Stream | Spell | Restore 4 Health to your hero | 💧 1 | 2 |
| Water Crystal | Artifact | 3 Water charges → restore 3 Health | 💧 2 | 1 |

> **Content note.** The Fire Wand and Water Spirit rules text in the data file currently lags their tuned effect values (5 vs the older 3). The effect values above are authoritative; card description strings should be re-synced during the next content pass.

---

## 7. Opponent AI

The first-version AI is intentionally simple, transparent, and greedy — a baseline to validate the loop and to be replaced later.

**Policy (per turn):**
1. **Play everything playable** (free), highest-value first — this banks Arcane from `Arcane Spark` and develops the board.
2. **Buy greedily**: repeatedly take the highest-value affordable purchase (creatures/spells/artifacts scored by stats and effect magnitude; essences scored low so they are bought with leftover Arcane, gradually banking toward elemental cards).
3. **End the turn** when no further play or buy is available.

**Roadmap for AI:** weighted heuristics per archetype → lookahead/expectimax on the deterministic combat model → optional difficulty tiers.

---

## 8. Art Direction

- **Tone:** dark, arcane, ritualistic; rich jewel tones (ember orange for Fire, glacial blue for Water, violet for Arcane) over near-black backgrounds.
- **Cards:** full-bleed painted illustration with a thin elemental border and a lightweight UI overlay (cost badge, name banner, type line, Attack/Health badges). Keeping text as an overlay (not baked into art) keeps it crisp and lets live stats update.
- **Table:** a top-down ritual dueling table with a central rune circle splitting the Fire and Water sides.
- **Heroes:** portrait of each archmage (player = Water Archmage, AI = Fire Archmage) with a health bar and resource readout.
- **Prototype assets:** AI-generated placeholder illustrations (one per card + table, card back, hero portraits) live in `packages/web/public/assets/`. These are stand-ins for a future commissioned art pass.

---

## 9. Audio (planned, not in slice)

Out of scope for the vertical slice. Planned: ambient ritual drone, distinct SFX per element (fire crackle / water chime), card play/buy/draw cues, combat impacts, victory/defeat stings. Audio will be driven by the same **event stream** the UI already consumes (see §11.2), so wiring is additive.

---

## 10. UX / UI

- **Layout:** opponent zone (top), three markets and an inspector/log sidebar (center/right), player zone (bottom), and a fanned **hand bar** along the bottom edge.
- **Card inspector:** hovering any card (hand, board, market, artifact) shows an enlarged view with full rules text — solving the "what does this card do?" readability problem.
- **Readable state:** Health bars, Arcane/Essence counters, deck/discard counts, artifact charge counters, market stock, and an event **Log** are all always visible.
- **Affordances:** unaffordable/illegal cards are dimmed; the active hero is highlighted; opponent hand is shown as face-down backs (count only).
- **Language:** in-game text is **English**.

---

## 11. Technical Architecture

### 11.1 Monorepo layout
```
arcane-duel/
├── packages/
│   ├── core/                 # Pure game logic — no UI, no DOM
│   │   ├── data/cards.json   # Data-driven card definitions
│   │   └── src/
│   │       ├── types.ts      # Domain types & constants
│   │       ├── cards.ts      # Card registry & deck builders
│   │       ├── game.ts       # Rules: actions, combat, markets, turns
│   │       ├── ai.ts         # Opponent policy
│   │       └── utils.ts      # Seeded RNG, shuffle, helpers
│   └── web/                  # Thin React/Vite presentation layer
│       ├── public/assets/    # Art
│       └── src/App.tsx       # Rendering + input → core actions
```

### 11.2 Core design principles
- **Logic is UI-agnostic.** `@arcane-duel/core` has zero rendering dependencies and could run in a terminal, a test, or a server.
- **Reducer-style state transitions.** `applyAction(state, action) → { state, events }`. State is treated as immutable (structural cloning per action).
- **Event stream.** Every state change emits typed **events** (`card_played`, `damage_dealt`, `artifact_triggered`, …). The UI replays events for the log today and for animations/audio tomorrow. This is the seam that keeps presentation decoupled.
- **Deterministic & reproducible.** A **seeded RNG** drives all shuffles, so any match/bug is replayable from its seed.
- **Data-driven content.** Cards are JSON. New cards = new data, not new branching code (effects and artifact abilities are typed and interpreted generically).

### 11.3 Action & event vocabulary (current)
- **Actions:** `play_card`, `buy_card`, `end_turn`.
- **Events (selection):** `turn_started`, `cards_drawn`, `card_played`, `card_bought`, `arcane_gained`, `essence_gained`, `essence_spent`, `creature_summoned`, `artifact_equipped`, `damage_dealt`, `heal_applied`, `artifact_charged`, `artifact_triggered`, `creature_died`, `combat_started`, `creature_attacked`, `turn_ended`, `player_defeated`, `game_over`.

### 11.4 Quality
- Core logic is covered by unit tests (`packages/core/src/game.test.ts`, run via Vitest).
- Strict TypeScript across both packages.

---

## 12. Engine Portability Strategy

The project is structured so a future move to a commercial engine (Unity / Godot) reuses the expensive part — the rules — and rewrites only presentation.

| Layer | Portability | Migration plan |
|---|---|---|
| Card data (`cards.json`) | **Direct** | Load as ScriptableObjects (Unity) / Resources (Godot). |
| Rules, combat, AI (`core`) | **High** | Port 1:1 to C#/GDScript, or keep the TS core behind a thin bridge / as a service. |
| Events → feedback | **High** | Map existing events to animations, VFX, SFX. |
| UI / Input | Rewrite | Rebuild with native engine UI. |
| Art / Audio | Replace | Swap placeholder assets for production assets. |

**What ports in roughly a day:** rules, balance, card data, AI. **What gets rebuilt:** visuals, animation, menus, persistence.

---

## 13. Scope & Roadmap

### 13.1 Vertical slice — **done**
A complete, playable match vs AI: start a game, draw, play cards for free, buy from all three markets, bank essences, summon creatures, equip artifacts, resolve automatic combat, and win or lose. No networking, no saves, no VFX — mechanics first.

### 13.2 Milestone 2 — Content & balance
- Re-sync card rules text with tuned values; expand to ~24–30 cards (early-game elemental creatures, more spells, a second artifact per element).
- AI-vs-AI **batch simulation** harness to measure win rates, game length, and archetype viability; tune from data.
- First-time-user onboarding / tutorial prompts.

### 13.3 Milestone 3 — Production polish
- Animations & audio driven by the event stream.
- Commissioned art pass; UI theming.
- Difficulty tiers and improved AI (heuristics → lookahead).

### 13.4 Milestone 4 — Modes & meta (stretch)
- Hot-seat and/or online multiplayer (the deterministic core + action log is well-suited to lockstep or server authority).
- Run-based / progression mode; unlockable cards; save system.

---

## 14. Balancing Methodology

- **Single source of truth:** all numbers live in `cards.json`; tuning requires no code changes.
- **Determinism enables testing:** seeded matches make regressions reproducible.
- **Data-driven tuning:** the planned AI-vs-AI simulator will report average game length (target 10–15 min equivalent in turns), per-archetype win rate (target near 50/50), and "dead card" frequency.
- **Levers:** copy counts (availability), costs (Arcane vs Essence), stat lines, effect magnitudes, artifact charge thresholds.

---

## 15. Risks & Mitigations

| Risk | Impact | Mitigation |
|---|---|---|
| Slow economy start (0 Arcane turn 1) feels sluggish | Medium | Tune starter Spark count / early elemental costs; validate via simulation. |
| Fire vs Water imbalance | Medium | Data-driven tuning; symmetrical artifact/spell design; sim win-rate tracking. |
| Automatic combat feels low-agency | Medium | Add targeted spells and positioning levers; keep combat readable. |
| Content scaling complexity | Low | Generic effect interpreter; new cards are data, not code. |
| Engine migration cost | Low | Core/presentation separation already in place. |

---

## 16. Appendix A — Glossary

- **Arcane Power (✦):** per-turn currency, resets to 0 each turn; gained only from played cards.
- **Essence (🔥/💧):** banked currency bought with Arcane; spent on elemental cards.
- **Trade Row:** the five face-up Arcane cards, refilled to five at end of turn.
- **Elemental Stack:** a face-down Fire/Water deck with only its top card purchasable.
- **Battlecry:** a one-time effect that triggers when a creature is played.
- **Charge:** a counter on an artifact that fires its ability at a threshold.

## 17. Appendix B — Reference Numbers

| Constant | Value |
|---|---|
| Starting Health | 20 |
| Hand size / cards drawn per turn | 5 |
| Max creatures on board | 3 |
| Artifact slots | 1 |
| Arcane cap (per turn) | 10 |
| Arcane Trade Row size | 5 |
| Essence cost (in Arcane) | 2 |
| Starter deck | 7× Arcane Spark, 3× Apprentice |

---

*Arcane Duel — design document v1.0. Built as an engine-agnostic prototype with a data-driven, event-sourced rules core intended for extension and engine migration.*
