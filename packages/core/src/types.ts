export type Element = 'fire' | 'water' | 'neutral';
export type PlayerId = 0 | 1;
export type DeckType = 'starter' | 'essence' | 'arcane' | 'fire' | 'water';
export type BuyCurrency = 'arcane' | 'fire_essence' | 'water_essence';
export type CardType = 'resource' | 'essence' | 'creature' | 'spell' | 'artifact';
export type Phase = 'main' | 'game_over';
export type EffectTarget =
  | 'self_hero'
  | 'enemy_hero'
  | 'any_enemy'
  | 'random_enemy';

export interface Effect {
  type: 'gain_arcane' | 'damage' | 'heal';
  amount: number;
  target?: EffectTarget;
}

export interface ArtifactAbility {
  trigger: 'fire_card_played' | 'water_card_played';
  chargesNeeded: number;
  effect: Effect;
}

export interface CardDefinition {
  id: string;
  name: string;
  cost: number;
  type: CardType;
  element: Element;
  deck: DeckType;
  description: string;
  buyCurrency?: BuyCurrency;
  copies?: number;
  attack?: number;
  health?: number;
  effects?: Effect[];
  artifactAbility?: ArtifactAbility;
}

export interface BoardCreature {
  instanceId: string;
  cardId: string;
  attack: number;
  health: number;
  maxHealth: number;
}

export interface BoardArtifact {
  instanceId: string;
  cardId: string;
  charges: number;
}

export interface PlayerState {
  id: PlayerId;
  name: string;
  health: number;
  maxHealth: number;
  deck: string[];
  hand: string[];
  discard: string[];
  creatures: BoardCreature[];
  artifact: BoardArtifact | null;
  arcane: number;
  maxArcane: number;
  fireEssence: number;
  waterEssence: number;
}

export interface MarketState {
  arcaneDraw: string[];
  arcaneRow: string[];
  fireDeck: string[];
  waterDeck: string[];
}

export interface GameState {
  players: [PlayerState, PlayerState];
  activePlayer: PlayerId;
  turn: number;
  phase: Phase;
  winner: PlayerId | null;
  instanceCounter: number;
  rngSeed: number;
  rngState: number;
  market: MarketState;
}

export type PlayCardAction = {
  type: 'play_card';
  playerId: PlayerId;
  handIndex: number;
  spellTarget?: {
    kind: 'hero' | 'creature';
    playerId: PlayerId;
    creatureIndex?: number;
  };
};

export type BuyCardAction = {
  type: 'buy_card';
  playerId: PlayerId;
  cardId: string;
};

export type EndTurnAction = {
  type: 'end_turn';
  playerId: PlayerId;
};

export type GameAction = PlayCardAction | BuyCardAction | EndTurnAction;

export type GameEvent =
  | { type: 'game_started' }
  | { type: 'turn_started'; playerId: PlayerId; turn: number; arcane: number }
  | { type: 'cards_drawn'; playerId: PlayerId; count: number; cardIds: string[] }
  | { type: 'card_played'; playerId: PlayerId; cardId: string; handIndex: number }
  | { type: 'card_bought'; playerId: PlayerId; cardId: string }
  | { type: 'essence_gained'; playerId: PlayerId; element: 'fire' | 'water'; amount: number }
  | { type: 'essence_spent'; playerId: PlayerId; element: 'fire' | 'water'; amount: number }
  | { type: 'arcane_gained'; playerId: PlayerId; amount: number }
  | { type: 'creature_summoned'; playerId: PlayerId; creature: BoardCreature }
  | { type: 'artifact_equipped'; playerId: PlayerId; artifact: BoardArtifact }
  | { type: 'damage_dealt'; target: 'hero' | 'creature'; playerId: PlayerId; amount: number; creatureIndex?: number }
  | { type: 'heal_applied'; playerId: PlayerId; amount: number }
  | { type: 'artifact_charged'; playerId: PlayerId; charges: number; cardId: string }
  | { type: 'artifact_triggered'; playerId: PlayerId; cardId: string }
  | { type: 'creature_died'; playerId: PlayerId; creatureIndex: number; cardId: string }
  | { type: 'combat_started'; attackerId: PlayerId }
  | { type: 'creature_attacked'; attackerId: PlayerId; attackerIndex: number; defenderId: PlayerId; defenderKind: 'creature' | 'hero'; defenderIndex?: number }
  | { type: 'turn_ended'; playerId: PlayerId }
  | { type: 'player_defeated'; playerId: PlayerId }
  | { type: 'game_over'; winner: PlayerId };

export interface ActionResult {
  state: GameState;
  events: GameEvent[];
}

export interface GameConfig {
  playerNames?: [string, string];
  rngSeed?: number;
  startingHealth?: number;
}

export const MAX_CREATURES = 3;
export const STARTING_HAND_SIZE = 5;
export const CARDS_PER_TURN = 5;
export const MAX_ARCANE = 10;
export const ARCANE_ROW_SIZE = 5;
