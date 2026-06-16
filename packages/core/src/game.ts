import {
  expandDeckCards,
  getCardDefinition,
  getEssenceCards,
  getStartingDeck,
} from './cards.js';
import type {
  ActionResult,
  BoardArtifact,
  BoardCreature,
  CardDefinition,
  Effect,
  EffectTarget,
  GameAction,
  GameConfig,
  GameEvent,
  GameState,
  MarketState,
  PlayCardAction,
  PlayerId,
  PlayerState,
} from './types.js';
import {
  ARCANE_ROW_SIZE,
  CARDS_PER_TURN,
  MAX_ARCANE,
  MAX_CREATURES,
} from './types.js';
import {
  cloneState,
  createRng,
  getOpponent,
  nextInstanceId,
  shuffle,
} from './utils.js';

function createPlayer(id: PlayerId, name: string, health: number): PlayerState {
  return {
    id,
    name,
    health,
    maxHealth: health,
    deck: shuffle(getStartingDeck(), createRng(id + 1)),
    hand: [],
    discard: [],
    creatures: [],
    artifact: null,
    arcane: 0,
    maxArcane: 0,
    fireEssence: 0,
    waterEssence: 0,
  };
}

function buildMarket(rng: { next: () => number }): MarketState {
  const arcane = shuffle(expandDeckCards('arcane'), rng);
  const arcaneRow = arcane.slice(0, ARCANE_ROW_SIZE);
  const arcaneDraw = arcane.slice(ARCANE_ROW_SIZE);
  return {
    arcaneDraw,
    arcaneRow,
    fireDeck: shuffle(expandDeckCards('fire'), rng),
    waterDeck: shuffle(expandDeckCards('water'), rng),
  };
}

export function createGame(config: GameConfig = {}): GameState {
  const health = config.startingHealth ?? 20;
  const rngSeed = config.rngSeed ?? Date.now();
  const rng = createRng(rngSeed);
  const market = buildMarket(rng);

  const state: GameState = {
    players: [
      createPlayer(0, config.playerNames?.[0] ?? 'Player', health),
      createPlayer(1, config.playerNames?.[1] ?? 'AI Opponent', health),
    ],
    activePlayer: 0,
    turn: 1,
    phase: 'main',
    winner: null,
    instanceCounter: 0,
    rngSeed,
    rngState: rng.state,
    market,
  };

  return startTurn(state, 0, [{ type: 'game_started' }]).state;
}

function getRng(state: GameState) {
  const rng = createRng(state.rngState);
  return {
    next: () => {
      const value = rng.next();
      state.rngState = rng.state;
      return value;
    },
  };
}

function drawCards(
  state: GameState,
  playerId: PlayerId,
  count: number,
): { state: GameState; events: GameEvent[] } {
  const next = cloneState(state);
  const player = next.players[playerId];
  const drawn: string[] = [];

  for (let i = 0; i < count; i++) {
    if (player.deck.length === 0) {
      if (player.discard.length === 0) {
        break;
      }
      const rng = getRng(next);
      player.deck = shuffle(player.discard, rng);
      player.discard = [];
    }
    const card = player.deck.shift();
    if (!card) {
      break;
    }
    drawn.push(card);
    player.hand.push(card);
  }

  return {
    state: next,
    events: drawn.length
      ? [{ type: 'cards_drawn', playerId, count: drawn.length, cardIds: drawn }]
      : [],
  };
}

function hasBoardSpace(player: PlayerState, card: CardDefinition): boolean {
  if (card.type === 'creature' && player.creatures.length >= MAX_CREATURES) {
    return false;
  }
  return true;
}

function essenceBalance(player: PlayerState, currency: CardDefinition['buyCurrency']): number {
  if (currency === 'fire_essence') {
    return player.fireEssence;
  }
  if (currency === 'water_essence') {
    return player.waterEssence;
  }
  return player.arcane;
}

function isAvailableInMarket(state: GameState, card: CardDefinition): boolean {
  switch (card.deck) {
    case 'essence':
      return true;
    case 'arcane':
      return state.market.arcaneRow.includes(card.id);
    case 'fire':
      return state.market.fireDeck[0] === card.id;
    case 'water':
      return state.market.waterDeck[0] === card.id;
    default:
      return false;
  }
}

export function canBuyCard(state: GameState, playerId: PlayerId, card: CardDefinition): boolean {
  const player = state.players[playerId];

  if (card.deck === 'essence') {
    return player.arcane >= card.cost;
  }

  if (!isAvailableInMarket(state, card)) {
    return false;
  }

  if (card.type === 'artifact' && player.artifact) {
    return false;
  }

  return essenceBalance(player, card.buyCurrency) >= card.cost;
}

function buyableMarketCards(state: GameState): CardDefinition[] {
  const ids = new Set<string>();
  for (const card of getEssenceCards()) {
    ids.add(card.id);
  }
  for (const id of state.market.arcaneRow) {
    ids.add(id);
  }
  if (state.market.fireDeck[0]) {
    ids.add(state.market.fireDeck[0]);
  }
  if (state.market.waterDeck[0]) {
    ids.add(state.market.waterDeck[0]);
  }
  return [...ids].map((id) => getCardDefinition(id));
}

export function getValidActions(state: GameState, playerId: PlayerId): GameAction[] {
  if (state.phase === 'game_over' || state.activePlayer !== playerId) {
    return [];
  }

  const actions: GameAction[] = [];
  const player = state.players[playerId];

  player.hand.forEach((cardId, handIndex) => {
    const card = getCardDefinition(cardId);
    if (!hasBoardSpace(player, card)) {
      return;
    }

    if (card.type === 'spell' && card.effects?.some((e) => e.target === 'any_enemy')) {
      const opponent = state.players[getOpponent(playerId)];
      actions.push({
        type: 'play_card',
        playerId,
        handIndex,
        spellTarget: { kind: 'hero', playerId: getOpponent(playerId) },
      });
      opponent.creatures.forEach((_, creatureIndex) => {
        actions.push({
          type: 'play_card',
          playerId,
          handIndex,
          spellTarget: {
            kind: 'creature',
            playerId: getOpponent(playerId),
            creatureIndex,
          },
        });
      });
      return;
    }

    actions.push({ type: 'play_card', playerId, handIndex });
  });

  for (const card of buyableMarketCards(state)) {
    if (canBuyCard(state, playerId, card)) {
      actions.push({ type: 'buy_card', playerId, cardId: card.id });
    }
  }

  actions.push({ type: 'end_turn', playerId });
  return actions;
}

export function applyAction(state: GameState, action: GameAction): ActionResult {
  if (state.phase === 'game_over') {
    return { state, events: [] };
  }

  switch (action.type) {
    case 'play_card':
      return playCard(state, action);
    case 'buy_card':
      return buyCard(state, action);
    case 'end_turn':
      return endTurn(state, action);
    default:
      return { state, events: [] };
  }
}

function playCard(state: GameState, action: PlayCardAction): ActionResult {
  if (state.activePlayer !== action.playerId || state.phase !== 'main') {
    return { state, events: [] };
  }

  const next = cloneState(state);
  const player = next.players[action.playerId];
  const cardId = player.hand[action.handIndex];
  if (!cardId) {
    return { state, events: [] };
  }

  const card = getCardDefinition(cardId);
  if (!hasBoardSpace(player, card)) {
    return { state, events: [] };
  }

  player.hand.splice(action.handIndex, 1);

  const events: GameEvent[] = [
    { type: 'card_played', playerId: action.playerId, cardId, handIndex: action.handIndex },
  ];

  if (card.type === 'creature') {
    const instance = nextInstanceId(next);
    const creature: BoardCreature = {
      instanceId: instance.id,
      cardId: card.id,
      attack: card.attack ?? 0,
      health: card.health ?? 0,
      maxHealth: card.health ?? 0,
    };
    next.instanceCounter = instance.state.instanceCounter;
    player.creatures.push(creature);
    events.push({ type: 'creature_summoned', playerId: action.playerId, creature });
  } else {
    player.discard.push(cardId);
  }

  if (card.effects) {
    for (const effect of card.effects) {
      const result = resolveEffect(next, action.playerId, effect, action.spellTarget, events);
      events.push(...result.events);
    }
  }

  const artifactResult = triggerArtifactOnCardPlay(next, action.playerId, card, events);
  events.push(...artifactResult.events);

  return { state: next, events };
}

function buyCard(
  state: GameState,
  action: { playerId: PlayerId; cardId: string },
): ActionResult {
  if (state.activePlayer !== action.playerId || state.phase !== 'main') {
    return { state, events: [] };
  }

  const card = getCardDefinition(action.cardId);
  const next = cloneState(state);
  const player = next.players[action.playerId];

  if (!canBuyCard(next, action.playerId, card)) {
    return { state, events: [] };
  }

  const events: GameEvent[] = [];

  if (card.deck === 'essence') {
    player.arcane -= card.cost;
    if (card.element === 'fire') {
      player.fireEssence += 1;
      events.push({ type: 'essence_gained', playerId: action.playerId, element: 'fire', amount: 1 });
    } else if (card.element === 'water') {
      player.waterEssence += 1;
      events.push({ type: 'essence_gained', playerId: action.playerId, element: 'water', amount: 1 });
    }
    return { state: next, events };
  }

  removeFromMarket(next.market, card);

  if (card.buyCurrency === 'fire_essence') {
    player.fireEssence -= card.cost;
    events.push({ type: 'essence_spent', playerId: action.playerId, element: 'fire', amount: card.cost });
  } else if (card.buyCurrency === 'water_essence') {
    player.waterEssence -= card.cost;
    events.push({ type: 'essence_spent', playerId: action.playerId, element: 'water', amount: card.cost });
  } else {
    player.arcane -= card.cost;
  }

  events.push({ type: 'card_bought', playerId: action.playerId, cardId: action.cardId });

  if (card.type === 'artifact') {
    const instance = nextInstanceId(next);
    const artifact: BoardArtifact = {
      instanceId: instance.id,
      cardId: card.id,
      charges: 0,
    };
    next.instanceCounter = instance.state.instanceCounter;
    player.artifact = artifact;
    events.push({ type: 'artifact_equipped', playerId: action.playerId, artifact });
  } else {
    player.discard.push(action.cardId);
  }

  return { state: next, events };
}

function removeFromMarket(market: MarketState, card: CardDefinition): void {
  if (card.deck === 'arcane') {
    const index = market.arcaneRow.indexOf(card.id);
    if (index >= 0) {
      market.arcaneRow.splice(index, 1);
    }
  } else if (card.deck === 'fire') {
    if (market.fireDeck[0] === card.id) {
      market.fireDeck.shift();
    }
  } else if (card.deck === 'water') {
    if (market.waterDeck[0] === card.id) {
      market.waterDeck.shift();
    }
  }
}

function refillArcaneRow(market: MarketState): void {
  while (market.arcaneRow.length < ARCANE_ROW_SIZE && market.arcaneDraw.length > 0) {
    const card = market.arcaneDraw.shift();
    if (!card) {
      break;
    }
    market.arcaneRow.push(card);
  }
}

function resolveEffect(
  state: GameState,
  playerId: PlayerId,
  effect: Effect,
  spellTarget: PlayCardAction['spellTarget'],
  existingEvents: GameEvent[],
): { events: GameEvent[] } {
  const events: GameEvent[] = [];
  const player = state.players[playerId];

  switch (effect.type) {
    case 'gain_arcane': {
      player.arcane = Math.min(player.arcane + effect.amount, MAX_ARCANE);
      events.push({ type: 'arcane_gained', playerId, amount: effect.amount });
      break;
    }
    case 'damage': {
      const target = resolveTarget(state, playerId, effect.target!, spellTarget);
      if (!target) {
        break;
      }
      if (target.kind === 'hero') {
        const hero = state.players[target.playerId];
        hero.health = Math.max(0, hero.health - effect.amount);
        events.push({
          type: 'damage_dealt',
          target: 'hero',
          playerId: target.playerId,
          amount: effect.amount,
        });
        if (hero.health <= 0) {
          events.push({ type: 'player_defeated', playerId: target.playerId });
          state.phase = 'game_over';
          state.winner = playerId;
          events.push({ type: 'game_over', winner: playerId });
        }
      } else {
        const creature = state.players[target.playerId].creatures[target.creatureIndex!];
        if (creature) {
          creature.health -= effect.amount;
          events.push({
            type: 'damage_dealt',
            target: 'creature',
            playerId: target.playerId,
            amount: effect.amount,
            creatureIndex: target.creatureIndex,
          });
          cleanupDeadCreatures(state, target.playerId, events);
        }
      }
      break;
    }
    case 'heal': {
      const targetPlayer =
        effect.target === 'self_hero' ? player : state.players[getOpponent(playerId)];
      const before = targetPlayer.health;
      targetPlayer.health = Math.min(targetPlayer.maxHealth, targetPlayer.health + effect.amount);
      const healed = targetPlayer.health - before;
      if (healed > 0) {
        events.push({ type: 'heal_applied', playerId: targetPlayer.id, amount: healed });
      }
      break;
    }
  }

  void existingEvents;
  return { events };
}

function resolveTarget(
  state: GameState,
  playerId: PlayerId,
  target: EffectTarget,
  spellTarget?: PlayCardAction['spellTarget'],
) {
  const opponentId = getOpponent(playerId);

  if (target === 'self_hero') {
    return { kind: 'hero' as const, playerId };
  }

  if (target === 'enemy_hero') {
    return { kind: 'hero' as const, playerId: opponentId };
  }

  if (target === 'random_enemy') {
    const opponent = state.players[opponentId];
    const creatureCount = opponent.creatures.length;
    const rng = getRng(state);
    const roll = rng.next();
    if (creatureCount > 0 && roll < creatureCount / (creatureCount + 1)) {
      const index = Math.floor(rng.next() * creatureCount);
      return {
        kind: 'creature' as const,
        playerId: opponentId,
        creatureIndex: index,
      };
    }
    return { kind: 'hero' as const, playerId: opponentId };
  }

  if (target === 'any_enemy' && spellTarget) {
    return spellTarget;
  }

  return null;
}

function triggerArtifactOnCardPlay(
  state: GameState,
  playerId: PlayerId,
  card: CardDefinition,
  existingEvents: GameEvent[],
): { events: GameEvent[] } {
  const events: GameEvent[] = [];
  const player = state.players[playerId];
  const artifact = player.artifact;
  if (!artifact) {
    return { events };
  }

  const definition = getCardDefinition(artifact.cardId);
  const ability = definition.artifactAbility;
  if (!ability) {
    return { events };
  }

  const isFire = card.element === 'fire';
  const isWater = card.element === 'water';
  const shouldTrigger =
    (ability.trigger === 'fire_card_played' && isFire) ||
    (ability.trigger === 'water_card_played' && isWater);

  if (!shouldTrigger) {
    return { events };
  }

  artifact.charges += 1;
  events.push({
    type: 'artifact_charged',
    playerId,
    charges: artifact.charges,
    cardId: artifact.cardId,
  });

  if (artifact.charges >= ability.chargesNeeded) {
    artifact.charges = 0;
    events.push({ type: 'artifact_triggered', playerId, cardId: artifact.cardId });
    const effectResult = resolveEffect(state, playerId, ability.effect, undefined, existingEvents.concat(events));
    events.push(...effectResult.events);
  }

  return { events };
}

function cleanupDeadCreatures(
  state: GameState,
  playerId: PlayerId,
  events: GameEvent[],
): void {
  const player = state.players[playerId];
  for (let i = player.creatures.length - 1; i >= 0; i--) {
    const creature = player.creatures[i];
    if (creature.health <= 0) {
      events.push({
        type: 'creature_died',
        playerId,
        creatureIndex: i,
        cardId: creature.cardId,
      });
      player.discard.push(creature.cardId);
      player.creatures.splice(i, 1);
    }
  }
}

function endTurn(
  state: GameState,
  action: { playerId: PlayerId },
): ActionResult {
  if (state.activePlayer !== action.playerId || state.phase !== 'main') {
    return { state, events: [] };
  }

  let next = cloneState(state);
  const events: GameEvent[] = [{ type: 'turn_ended', playerId: action.playerId }];

  const combatResult = resolveCombat(next, action.playerId, events);
  next = combatResult.state;
  events.push(...combatResult.events);

  if (next.phase === 'game_over') {
    return { state: next, events };
  }

  refillArcaneRow(next.market);

  const nextPlayer = getOpponent(action.playerId);
  return startTurn(next, nextPlayer, events);
}

function resolveCombat(
  state: GameState,
  attackerId: PlayerId,
  priorEvents: GameEvent[],
): ActionResult {
  void priorEvents;
  const events: GameEvent[] = [{ type: 'combat_started', attackerId }];
  const attacker = state.players[attackerId];
  const defenderId = getOpponent(attackerId);
  const defender = state.players[defenderId];

  const livingAttackers = attacker.creatures.filter((c) => c.health > 0);
  let defenderCreatureIndex = 0;

  for (let attackerIndex = 0; attackerIndex < livingAttackers.length; attackerIndex++) {
    const creature = livingAttackers[attackerIndex];
    const actualAttackerIndex = attacker.creatures.indexOf(creature);
    if (actualAttackerIndex === -1 || creature.health <= 0) {
      continue;
    }

    if (defenderCreatureIndex < defender.creatures.length) {
      const target = defender.creatures[defenderCreatureIndex];
      events.push({
        type: 'creature_attacked',
        attackerId,
        attackerIndex: actualAttackerIndex,
        defenderId,
        defenderKind: 'creature',
        defenderIndex: defenderCreatureIndex,
      });

      const damageToDefender = creature.attack;
      const damageToAttacker = target.attack;

      target.health -= damageToDefender;
      creature.health -= damageToAttacker;

      if (target.health <= 0) {
        cleanupDeadCreatures(state, defenderId, events);
        defenderCreatureIndex++;
      }
    } else {
      events.push({
        type: 'creature_attacked',
        attackerId,
        attackerIndex: actualAttackerIndex,
        defenderId,
        defenderKind: 'hero',
      });

      defender.health = Math.max(0, defender.health - creature.attack);
      events.push({
        type: 'damage_dealt',
        target: 'hero',
        playerId: defenderId,
        amount: creature.attack,
      });

      if (defender.health <= 0) {
        events.push({ type: 'player_defeated', playerId: defenderId });
        state.phase = 'game_over';
        state.winner = attackerId;
        events.push({ type: 'game_over', winner: attackerId });
        return { state, events };
      }
    }
  }

  cleanupDeadCreatures(state, attackerId, events);
  cleanupDeadCreatures(state, defenderId, events);

  return { state, events };
}

function startTurn(
  state: GameState,
  playerId: PlayerId,
  priorEvents: GameEvent[],
): ActionResult {
  const next = cloneState(state);
  next.activePlayer = playerId;
  next.turn = playerId === 0 && state.activePlayer === 1 ? state.turn + 1 : state.turn;

  const player = next.players[playerId];
  player.arcane = 0;
  player.maxArcane = 0;

  const events: GameEvent[] = [
    ...priorEvents,
    { type: 'turn_started', playerId, turn: next.turn, arcane: 0 },
  ];

  const drawResult = drawCards(next, playerId, CARDS_PER_TURN);
  events.push(...drawResult.events);

  return { state: drawResult.state, events };
}

export function isGameOver(state: GameState): PlayerId | null {
  return state.winner;
}
