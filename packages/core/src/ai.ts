import { applyAction, getValidActions } from './game.js';
import { getCardDefinition } from './cards.js';
import { getOpponent } from './utils.js';
import type {
  ActionResult,
  BuyCardAction,
  BuyCurrency,
  CardDefinition,
  GameAction,
  GameState,
  PlayCardAction,
  PlayerId,
  PlayerState,
} from './types.js';

function cardValue(card: CardDefinition): number {
  let score = 4;
  if (card.type === 'creature') {
    score += (card.attack ?? 0) * 2 + (card.health ?? 0);
  }
  if (card.type === 'spell') {
    const power = card.effects?.reduce((sum, effect) => sum + effect.amount, 0) ?? 0;
    score += power * 2;
  }
  if (card.type === 'artifact') {
    score += 8;
  }
  return score;
}

function essenceFor(element: 'fire' | 'water'): BuyCurrency {
  return element === 'fire' ? 'fire_essence' : 'water_essence';
}

function essenceBalance(player: PlayerState, currency: BuyCurrency): number {
  if (currency === 'fire_essence') {
    return player.fireEssence;
  }
  if (currency === 'water_essence') {
    return player.waterEssence;
  }
  return player.arcane;
}

function elementTop(state: GameState, element: 'fire' | 'water'): CardDefinition | null {
  const id = element === 'fire' ? state.market.fireDeck[0] : state.market.waterDeck[0];
  return id ? getCardDefinition(id) : null;
}

/**
 * Marginal value of banking one essence. The AI saves toward the currently
 * revealed top card of the matching elemental stack. Returns 0 when banking is
 * pointless (stack sold out, top is an artifact while the slot is occupied, or
 * the AI already holds enough essence to buy the top card directly).
 */
function essenceBuyScore(state: GameState, player: PlayerState, essenceCard: CardDefinition): number {
  const element = essenceCard.element === 'fire' ? 'fire' : 'water';
  const top = elementTop(state, element);
  if (!top) {
    return 0;
  }
  if (top.type === 'artifact' && player.artifact) {
    return 0;
  }
  const required = top.cost;
  const have = essenceBalance(player, essenceFor(element));
  if (have >= required) {
    return 0;
  }
  return cardValue(top) / Math.max(1, required);
}

function buyActionScore(state: GameState, player: PlayerState, cardId: string): number {
  const card = getCardDefinition(cardId);
  if (card.deck === 'essence') {
    return essenceBuyScore(state, player, card);
  }
  return cardValue(card);
}

function playScore(state: GameState, action: PlayCardAction): number {
  const player = state.players[action.playerId];
  const cardId = player.hand[action.handIndex];
  const card = getCardDefinition(cardId);
  let score = 5;

  if (card.type === 'creature') {
    score += (card.attack ?? 0) * 3 + (card.health ?? 0) * 2;
  }

  if (card.type === 'resource') {
    score += 1;
  }

  if (card.type === 'spell') {
    const damage = card.effects?.find((e) => e.type === 'damage')?.amount ?? 0;
    const heal = card.effects?.find((e) => e.type === 'heal')?.amount ?? 0;

    if (damage > 0 && action.spellTarget) {
      const opponent = state.players[getOpponent(action.playerId)];
      if (action.spellTarget.kind === 'creature') {
        const target = opponent.creatures[action.spellTarget.creatureIndex ?? -1];
        if (target) {
          const lethal = damage >= target.health;
          score += lethal ? 12 + target.attack * 2 : 4 + Math.min(damage, target.health);
        }
      } else {
        score += 8 + damage;
      }
    } else if (heal > 0) {
      const missing = player.maxHealth - player.health;
      score += 6 + Math.min(heal, missing);
    } else {
      score += 10;
    }
  }

  return score;
}

function pickPlay(actions: GameAction[], state: GameState): PlayCardAction | null {
  const playActions = actions.filter((a): a is PlayCardAction => a.type === 'play_card');
  if (playActions.length === 0) {
    return null;
  }
  return playActions.reduce((best, current) =>
    playScore(state, current) > playScore(state, best) ? current : best,
  );
}

function pickBuy(actions: GameAction[], state: GameState, playerId: PlayerId): BuyCardAction | null {
  const player = state.players[playerId];
  const buyActions = actions.filter((a): a is BuyCardAction => a.type === 'buy_card');

  let best: BuyCardAction | null = null;
  let bestScore = 0;
  for (const action of buyActions) {
    const score = buyActionScore(state, player, action.cardId);
    if (score > bestScore) {
      best = action;
      bestScore = score;
    }
  }

  return best;
}

export function runAiTurn(state: GameState, playerId: PlayerId = 1): ActionResult {
  let current = state;
  const allEvents: ActionResult['events'] = [];
  let guard = 0;

  while (current.phase !== 'game_over' && current.activePlayer === playerId && guard < 100) {
    guard += 1;
    const actions = getValidActions(current, playerId);
    if (actions.length === 0) {
      break;
    }

    const play = pickPlay(actions, current);
    const action: GameAction =
      play ?? pickBuy(actions, current, playerId) ?? { type: 'end_turn', playerId };

    const result = applyAction(current, action);
    current = result.state;
    allEvents.push(...result.events);

    if (action.type === 'end_turn') {
      break;
    }
  }

  return { state: current, events: allEvents };
}

export function chooseAiAction(state: GameState, playerId: PlayerId = 1): GameAction | null {
  const actions = getValidActions(state, playerId);
  if (actions.length === 0) {
    return null;
  }
  return (
    pickPlay(actions, state) ??
    pickBuy(actions, state, playerId) ??
    { type: 'end_turn', playerId }
  );
}
