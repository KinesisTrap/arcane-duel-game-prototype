import { describe, expect, it } from 'vitest';
import { applyAction, createGame, getValidActions } from './game.js';
import { getCardDefinition } from './cards.js';

describe('Arcane Duel core', () => {
  it('creates a game with starting decks and hands', () => {
    const state = createGame({ rngSeed: 42, playerNames: ['Human', 'AI'] });
    expect(state.players[0].health).toBe(20);
    expect(state.players[1].health).toBe(20);
    expect(state.players[0].hand.length).toBe(5);
    expect(state.players[0].arcane).toBe(0);
    expect(state.players[0].fireEssence).toBe(0);
    expect(state.players[0].waterEssence).toBe(0);
    expect(state.activePlayer).toBe(0);
  });

  it('plays cards for free and Arcane Spark grants Arcane', () => {
    let state = createGame({ rngSeed: 100 });
    state.players[0].hand = ['arcane_spark', 'apprentice'];
    state.players[0].arcane = 3;

    const playSpark = applyAction(state, { type: 'play_card', playerId: 0, handIndex: 0 });
    expect(playSpark.events.some((e) => e.type === 'arcane_gained')).toBe(true);
    state = playSpark.state;
    expect(state.players[0].arcane).toBe(4);

    const playApprentice = applyAction(state, { type: 'play_card', playerId: 0, handIndex: 0 });
    state = playApprentice.state;
    expect(state.players[0].creatures).toHaveLength(1);
    expect(state.players[0].arcane).toBe(4);
  });

  it('banks essences when bought with arcane', () => {
    let state = createGame({ rngSeed: 100 });
    state.players[0].arcane = 4;

    const buy = applyAction(state, { type: 'buy_card', playerId: 0, cardId: 'fire_essence' });
    state = buy.state;
    expect(state.players[0].fireEssence).toBe(1);
    expect(state.players[0].arcane).toBe(2);
    expect(state.players[0].deck).not.toContain('fire_essence');
  });

  it('only allows buying the top card of an elemental deck', () => {
    let state = createGame({ rngSeed: 101 });
    state.players[0].fireEssence = 5;
    state.market.fireDeck = ['fire_elemental', 'fire_bolt', 'fire_wand'];

    const buyHidden = applyAction(state, { type: 'buy_card', playerId: 0, cardId: 'fire_bolt' });
    expect(buyHidden.state.players[0].discard).not.toContain('fire_bolt');

    const buyTop = applyAction(state, { type: 'buy_card', playerId: 0, cardId: 'fire_elemental' });
    state = buyTop.state;
    expect(state.players[0].discard).toContain('fire_elemental');
    expect(state.players[0].fireEssence).toBe(5 - getCardDefinition('fire_elemental').cost);
    expect(state.market.fireDeck[0]).toBe('fire_bolt');
  });

  it('equips artifacts directly instead of adding to deck', () => {
    let state = createGame({ rngSeed: 102 });
    state.players[0].fireEssence = 5;
    state.market.fireDeck = ['fire_wand', 'fire_bolt'];

    const buy = applyAction(state, { type: 'buy_card', playerId: 0, cardId: 'fire_wand' });
    state = buy.state;

    expect(state.players[0].artifact?.cardId).toBe('fire_wand');
    expect(state.players[0].deck).not.toContain('fire_wand');
    expect(state.players[0].discard).not.toContain('fire_wand');
    expect(state.market.fireDeck[0]).toBe('fire_bolt');
  });

  it('keeps the arcane trade row at five cards after refill', () => {
    const state = createGame({ rngSeed: 103 });
    state.players[0].arcane = 9;
    expect(state.market.arcaneRow.length).toBe(5);

    let next = applyAction(state, { type: 'buy_card', playerId: 0, cardId: state.market.arcaneRow[0] }).state;
    expect(next.market.arcaneRow.length).toBe(4);
    next = applyAction(next, { type: 'end_turn', playerId: 0 }).state;
    expect(next.market.arcaneRow.length).toBe(5);
  });

  it('ends turn and resolves combat', () => {
    let state = createGame({ rngSeed: 200 });
    state.players[0].creatures = [
      { instanceId: 'c1', cardId: 'apprentice', attack: 3, health: 2, maxHealth: 2 },
    ];
    state.players[1].creatures = [
      { instanceId: 'c2', cardId: 'apprentice', attack: 1, health: 4, maxHealth: 4 },
    ];

    const result = applyAction(state, { type: 'end_turn', playerId: 0 });
    expect(result.events.some((e) => e.type === 'combat_started')).toBe(true);
    expect(result.state.activePlayer).toBe(1);
  });

  it('loads all cards including the new Arcane Sentinel', () => {
    const ids = [
      'fire_essence',
      'fire_elemental',
      'fire_bolt',
      'fire_wand',
      'water_essence',
      'water_spirit',
      'healing_stream',
      'water_crystal',
      'apprentice',
      'arcane_spark',
      'guardian',
      'arcane_sentinel',
      'arcane_golem',
    ];
    for (const id of ids) {
      expect(getCardDefinition(id).id).toBe(id);
      expect(getCardDefinition(id).description.length).toBeGreaterThan(0);
    }
  });

  it('starts with no Arcane so no buys are possible yet', () => {
    const state = createGame({ rngSeed: 300 });
    const actions = getValidActions(state, 0);
    expect(actions.some((a) => a.type === 'end_turn')).toBe(true);
    expect(actions.some((a) => a.type === 'buy_card')).toBe(false);
  });

  it('exposes buy actions once the player has resources', () => {
    const state = createGame({ rngSeed: 300 });
    state.players[0].arcane = 9;
    const actions = getValidActions(state, 0);
    expect(actions.some((a) => a.type === 'buy_card')).toBe(true);
  });
});
