import cardsData from '../data/cards.json';
import type { CardDefinition, DeckType } from './types.js';

const CARD_MAP = new Map<string, CardDefinition>();

for (const card of cardsData as CardDefinition[]) {
  CARD_MAP.set(card.id, card);
}

export function getCardDefinition(cardId: string): CardDefinition {
  const card = CARD_MAP.get(cardId);
  if (!card) {
    throw new Error(`Unknown card: ${cardId}`);
  }
  return card;
}

export function getAllCards(): CardDefinition[] {
  return [...CARD_MAP.values()];
}

export function getDeckCards(deck: DeckType): CardDefinition[] {
  return getAllCards().filter((card) => card.deck === deck);
}

export function getEssenceCards(): CardDefinition[] {
  return getDeckCards('essence');
}

export function getStartingDeck(): string[] {
  return [
    ...Array(7).fill('arcane_spark'),
    ...Array(3).fill('apprentice'),
  ];
}

export function expandDeckCards(deck: DeckType): string[] {
  const result: string[] = [];
  for (const card of getDeckCards(deck)) {
    const copies = card.copies ?? 1;
    for (let i = 0; i < copies; i++) {
      result.push(card.id);
    }
  }
  return result;
}

export { CARD_MAP };
