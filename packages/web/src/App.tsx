import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import {
  applyAction,
  createGame,
  getCardDefinition,
  getDeckCards,
  getValidActions,
  runAiTurn,
  type BoardCreature,
  type CardDefinition,
  type GameAction,
  type GameEvent,
  type GameState,
  type PlayCardAction,
  type PlayerId,
} from '@arcane-duel/core';

const asset = (p: string): string => `${import.meta.env.BASE_URL}${p.replace(/^\//, '')}`;

const CARD_ART: Record<string, string> = {
  arcane_spark: asset('assets/arcane_spark.png'),
  apprentice: asset('assets/apprentice.png'),
  fire_essence: asset('assets/fire_essence.png'),
  water_essence: asset('assets/water_essence.png'),
  fire_elemental: asset('assets/fire_elemental.png'),
  fire_bolt: asset('assets/fire_bolt.png'),
  fire_wand: asset('assets/fire_wand.png'),
  water_spirit: asset('assets/water_spirit.png'),
  healing_stream: asset('assets/healing_stream.png'),
  water_crystal: asset('assets/water_crystal.png'),
  guardian: asset('assets/guardian.png'),
  arcane_sentinel: asset('assets/arcane_sentinel.png'),
  arcane_golem: asset('assets/arcane_golem.png'),
};

const CARD_BACK = asset('assets/card-back.png');
const HERO_ART: Record<PlayerId, string> = {
  0: asset('assets/hero_water.png'),
  1: asset('assets/hero_fire.png'),
};

const TYPE_LABEL: Record<string, string> = {
  resource: 'Resource',
  essence: 'Essence',
  creature: 'Creature',
  spell: 'Spell',
  artifact: 'Artifact',
};

function currencyIcon(card: CardDefinition): string {
  if (card.deck === 'essence' || card.buyCurrency === 'arcane') {
    return '✦';
  }
  if (card.buyCurrency === 'fire_essence') {
    return '🔥';
  }
  if (card.buyCurrency === 'water_essence') {
    return '💧';
  }
  return '✦';
}

function formatEvent(event: GameEvent): string {
  switch (event.type) {
    case 'game_started':
      return 'Game started';
    case 'turn_started':
      return `Turn ${event.turn}: ${event.playerId === 0 ? 'You' : 'AI'} gain ${event.arcane} Arcane`;
    case 'cards_drawn':
      return `Drew ${event.count} card(s)`;
    case 'card_played':
      return `Played: ${getCardDefinition(event.cardId).name}`;
    case 'card_bought':
      return `Bought: ${getCardDefinition(event.cardId).name}`;
    case 'arcane_gained':
      return `+${event.amount} Arcane`;
    case 'essence_gained':
      return `+${event.amount} ${event.element === 'fire' ? 'Fire' : 'Water'} Essence`;
    case 'essence_spent':
      return `-${event.amount} ${event.element === 'fire' ? 'Fire' : 'Water'} Essence`;
    case 'creature_summoned':
      return `Summoned: ${getCardDefinition(event.creature.cardId).name}`;
    case 'artifact_equipped':
      return `Equipped: ${getCardDefinition(event.artifact.cardId).name}`;
    case 'damage_dealt':
      return `Dealt ${event.amount} damage (${event.target === 'hero' ? 'hero' : 'creature'})`;
    case 'heal_applied':
      return `Healed +${event.amount}`;
    case 'artifact_charged':
      return `Artifact charge: ${event.charges}/3`;
    case 'artifact_triggered':
      return `Artifact triggered: ${getCardDefinition(event.cardId).name}`;
    case 'creature_died':
      return `Creature died: ${getCardDefinition(event.cardId).name}`;
    case 'combat_started':
      return 'Combat phase';
    case 'creature_attacked':
      return 'Creature attacks';
    case 'turn_ended':
      return 'Turn ended';
    case 'player_defeated':
      return `${event.playerId === 0 ? 'You were' : 'AI was'} defeated`;
    case 'game_over':
      return `Winner: ${event.winner === 0 ? 'You' : 'AI'}`;
    default:
      return '';
  }
}

type HoverHandlers = {
  onEnter: (cardId: string) => void;
  onLeave: () => void;
};

function GameCard({
  cardId,
  onClick,
  disabled,
  size = 'normal',
  showBuyCost,
  hover,
}: {
  cardId: string;
  onClick?: () => void;
  disabled?: boolean;
  size?: 'normal' | 'small';
  showBuyCost?: boolean;
  hover?: HoverHandlers;
}) {
  const card = getCardDefinition(cardId);
  const interactive = Boolean(onClick) && !disabled;

  return (
    <div
      className={`game-card ${card.element} ${size} ${interactive ? 'clickable' : ''} ${
        disabled ? 'disabled' : ''
      }`}
      onClick={interactive ? onClick : undefined}
      onMouseEnter={hover ? () => hover.onEnter(cardId) : undefined}
      onMouseLeave={hover ? hover.onLeave : undefined}
      role={onClick ? 'button' : undefined}
      tabIndex={interactive ? 0 : undefined}
    >
      <div className="card-art" style={{ backgroundImage: `url(${CARD_ART[cardId] ?? ''})` }} />
      <div className="card-frame" />
      {showBuyCost ? (
        <div className={`card-cost-badge ${card.buyCurrency ?? 'arcane'}`}>
          {currencyIcon(card)} {card.cost}
        </div>
      ) : (
        <div className="card-cost-badge arcane">{card.cost}</div>
      )}
      <div className="card-banner">
        <span className="card-name">{card.name}</span>
      </div>
      <div className="card-typeline">
        <span>{TYPE_LABEL[card.type] ?? card.type}</span>
      </div>
      {card.type === 'creature' && (
        <>
          <div className="stat-badge attack">{card.attack ?? 0}</div>
          <div className="stat-badge health">{card.health ?? 0}</div>
        </>
      )}
    </div>
  );
}

function BoardCreatureCard({
  creature,
  index,
  hover,
}: {
  creature: BoardCreature;
  index: number;
  hover: HoverHandlers;
}) {
  const card = getCardDefinition(creature.cardId);
  const damaged = creature.health < creature.maxHealth;
  return (
    <div
      className={`game-card ${card.element} board`}
      title={`${card.name} (#${index + 1})`}
      onMouseEnter={() => hover.onEnter(creature.cardId)}
      onMouseLeave={hover.onLeave}
    >
      <div className="card-art" style={{ backgroundImage: `url(${CARD_ART[creature.cardId] ?? ''})` }} />
      <div className="card-frame" />
      <div className="card-banner">
        <span className="card-name">{card.name}</span>
      </div>
      <div className="stat-badge attack">{creature.attack}</div>
      <div className={`stat-badge health ${damaged ? 'hurt' : ''}`}>{creature.health}</div>
    </div>
  );
}

function ArtifactCard({
  cardId,
  charges,
  hover,
}: {
  cardId: string;
  charges: number;
  hover: HoverHandlers;
}) {
  const card = getCardDefinition(cardId);
  return (
    <div
      className={`game-card ${card.element} board artifact`}
      title={card.name}
      onMouseEnter={() => hover.onEnter(cardId)}
      onMouseLeave={hover.onLeave}
    >
      <div className="card-art" style={{ backgroundImage: `url(${CARD_ART[cardId] ?? ''})` }} />
      <div className="card-frame" />
      <div className="card-banner">
        <span className="card-name">{card.name}</span>
      </div>
      <div className="charge-badge">{charges}/3</div>
    </div>
  );
}

function HeroSide({
  state,
  playerId,
  active,
  align,
}: {
  state: GameState;
  playerId: PlayerId;
  active: boolean;
  align: 'top' | 'bottom';
}) {
  const player = state.players[playerId];
  const hpPercent = Math.max(0, Math.min(100, (player.health / player.maxHealth) * 100));

  return (
    <div className={`hero-side ${align} ${active ? 'active' : ''}`}>
      <div className="hero-portrait" style={{ backgroundImage: `url(${HERO_ART[playerId]})` }}>
        {active && <div className="turn-flag">turn</div>}
      </div>
      <div className="hero-info">
        <div className="hero-name">{player.name}</div>
        <div className="hp-bar">
          <div className="hp-fill" style={{ width: `${hpPercent}%` }} />
          <span className="hp-text">{player.health} / {player.maxHealth}</span>
        </div>
        <div className="resources">
          <span className="resource arcane" title="Arcane Power (refreshes each turn)">
            ✦ {player.arcane}
          </span>
          <span className="resource fire" title="Fire Essence (banked)">
            🔥 {player.fireEssence}
          </span>
          <span className="resource water" title="Water Essence (banked)">
            💧 {player.waterEssence}
          </span>
        </div>
        <div className="piles">
          <span title="Deck">Deck {player.deck.length}</span>
          <span title="Discard">Discard {player.discard.length}</span>
        </div>
      </div>
    </div>
  );
}

function Battlefield({
  state,
  playerId,
  hover,
}: {
  state: GameState;
  playerId: PlayerId;
  hover: HoverHandlers;
}) {
  const player = state.players[playerId];
  return (
    <div className="battlefield">
      <div className="creature-row">
        {player.creatures.map((creature, index) => (
          <BoardCreatureCard key={creature.instanceId} creature={creature} index={index} hover={hover} />
        ))}
        {player.creatures.length === 0 && <div className="empty-hint">no creatures</div>}
      </div>
      <div className="artifact-zone">
        {player.artifact ? (
          <ArtifactCard cardId={player.artifact.cardId} charges={player.artifact.charges} hover={hover} />
        ) : (
          <div className="artifact-empty">artifact slot</div>
        )}
      </div>
    </div>
  );
}

function OpponentHand({ count }: { count: number }) {
  return (
    <div className="opponent-hand">
      {Array.from({ length: count }).map((_, index) => (
        <div
          key={index}
          className="card-back"
          style={{
            backgroundImage: `url(${CARD_BACK})`,
            transform: `translateX(${index * -26}px) rotate(${(index - (count - 1) / 2) * 2}deg)`,
          }}
        />
      ))}
    </div>
  );
}

function DeckPile({ count, label }: { count: number; label: string }) {
  return (
    <div className={`deck-pile ${count <= 0 ? 'empty' : ''}`} style={{ backgroundImage: `url(${CARD_BACK})` }}>
      <span className="deck-pile-count">{count}</span>
      <span className="deck-pile-label">{label}</span>
    </div>
  );
}

function MarketColumn({
  title,
  subtitle,
  className,
  children,
}: {
  title: string;
  subtitle: string;
  className?: string;
  children: ReactNode;
}) {
  return (
    <div className={`market-deck ${className ?? ''}`}>
      <div className="market-deck-head">
        <h2>{title}</h2>
        <span className="market-sub">{subtitle}</span>
      </div>
      <div className="market-row">{children}</div>
    </div>
  );
}

function CardInspector({ cardId }: { cardId: string | null }) {
  if (!cardId) {
    return (
      <div className="inspector empty">
        <div className="inspector-hint">Hover a card to inspect</div>
      </div>
    );
  }
  const card = getCardDefinition(cardId);
  return (
    <div className="inspector">
      <div className="inspector-art" style={{ backgroundImage: `url(${CARD_ART[cardId] ?? ''})` }} />
      <div className="inspector-body">
        <div className="inspector-title">{card.name}</div>
        <div className="inspector-meta">
          <span className={`tag ${card.element}`}>{card.element}</span>
          <span className="tag">{TYPE_LABEL[card.type] ?? card.type}</span>
          {card.type === 'creature' && (
            <span className="tag stats">{card.attack ?? 0}/{card.health ?? 0}</span>
          )}
        </div>
        <div className="inspector-cost">
          Cost: {currencyIcon(card)} {card.cost}
          {card.copies ? ` · copies: ${card.copies}` : ''}
        </div>
        <p className="inspector-desc">{card.description}</p>
      </div>
    </div>
  );
}

export function App() {
  const [gameState, setGameState] = useState<GameState>(() =>
    createGame({ playerNames: ['Water Archmage', 'Fire Archmage'], rngSeed: 12345 }),
  );
  const [log, setLog] = useState<string[]>(['Welcome to Arcane Duel']);
  const [pendingSpell, setPendingSpell] = useState<PlayCardAction | null>(null);
  const [aiThinking, setAiThinking] = useState(false);
  const [inspected, setInspected] = useState<string | null>(null);
  const gameStateRef = useRef(gameState);
  gameStateRef.current = gameState;

  const hover: HoverHandlers = useMemo(
    () => ({
      onEnter: (cardId: string) => setInspected(cardId),
      onLeave: () => undefined,
    }),
    [],
  );

  const human = gameState.players[0];
  const isHumanTurn = gameState.activePlayer === 0 && gameState.phase !== 'game_over';
  const validActions = useMemo(
    () => (isHumanTurn ? getValidActions(gameState, 0) : []),
    [gameState, isHumanTurn],
  );

  const appendLog = useCallback((events: GameEvent[]) => {
    const lines = events.map(formatEvent).filter(Boolean);
    if (lines.length > 0) {
      setLog((prev) => [...lines, ...prev].slice(0, 50));
    }
  }, []);

  const dispatch = useCallback(
    (action: GameAction) => {
      const result = applyAction(gameStateRef.current, action);
      setGameState(result.state);
      appendLog(result.events);
      return result.state;
    },
    [appendLog],
  );

  const resetMatch = useCallback(() => {
    const state = createGame({ playerNames: ['Water Archmage', 'Fire Archmage'], rngSeed: Date.now() });
    setGameState(state);
    setLog(['New game']);
    setPendingSpell(null);
  }, []);

  const playCard = (handIndex: number) => {
    const cardId = human.hand[handIndex];
    const card = getCardDefinition(cardId);
    const needsTarget = card.effects?.some((effect) => effect.target === 'any_enemy');
    if (needsTarget) {
      setPendingSpell({ type: 'play_card', playerId: 0, handIndex });
      return;
    }
    dispatch({ type: 'play_card', playerId: 0, handIndex });
  };

  const confirmSpellTarget = (target: PlayCardAction['spellTarget']) => {
    if (!pendingSpell) {
      return;
    }
    dispatch({ ...pendingSpell, spellTarget: target });
    setPendingSpell(null);
  };

  const canPlayCard = (handIndex: number): boolean =>
    validActions.some((action) => action.type === 'play_card' && action.handIndex === handIndex);

  const canBuy = (cardId: string): boolean =>
    validActions.some((action) => action.type === 'buy_card' && action.cardId === cardId);

  useEffect(() => {
    if (gameState.phase === 'game_over' || gameState.activePlayer !== 1) {
      return;
    }
    setAiThinking(true);
    const timer = window.setTimeout(() => {
      const result = runAiTurn(gameStateRef.current, 1);
      setGameState(result.state);
      appendLog(result.events);
      setAiThinking(false);
    }, 650);
    return () => window.clearTimeout(timer);
  }, [appendLog, gameState.activePlayer, gameState.phase, gameState.turn]);

  const essenceCards = getDeckCards('essence');
  const market = gameState.market;
  const fireTop = market.fireDeck[0];
  const waterTop = market.waterDeck[0];

  return (
    <div className="app">
      <header className="topbar">
        <div className="brand">Arcane Duel</div>
        <div className="status">
          <span className="pill">Turn {gameState.turn}</span>
          <span className="pill">{gameState.activePlayer === 0 ? 'Your turn' : 'AI turn'}</span>
          {aiThinking && <span className="pill thinking">AI thinking…</span>}
        </div>
        <button className="btn" onClick={resetMatch}>
          New game
        </button>
      </header>

      <div className="layout">
        <main className="table">
          <section className="table-side enemy">
            <HeroSide state={gameState} playerId={1} active={gameState.activePlayer === 1} align="top" />
            <div className="side-center">
              <OpponentHand count={gameState.players[1].hand.length} />
              <Battlefield state={gameState} playerId={1} hover={hover} />
            </div>
          </section>

          <section className="markets">
            <MarketColumn title="Essences" subtitle="buy with ✦ Arcane · unlimited">
              {essenceCards.map((card) => (
                <GameCard
                  key={card.id}
                  cardId={card.id}
                  size="small"
                  showBuyCost
                  hover={hover}
                  onClick={() => dispatch({ type: 'buy_card', playerId: 0, cardId: card.id })}
                  disabled={!canBuy(card.id)}
                />
              ))}
            </MarketColumn>

            <MarketColumn
              title="Arcane Trade Row"
              subtitle="buy with ✦ Arcane · refills to 5"
              className="arcane-trade"
            >
              <DeckPile count={market.arcaneDraw.length} label="deck" />
              {market.arcaneRow.map((cardId, index) => (
                <GameCard
                  key={`${cardId}-${index}`}
                  cardId={cardId}
                  size="small"
                  showBuyCost
                  hover={hover}
                  onClick={() => dispatch({ type: 'buy_card', playerId: 0, cardId })}
                  disabled={!canBuy(cardId)}
                />
              ))}
              {market.arcaneRow.length === 0 && <div className="empty-hint">empty</div>}
            </MarketColumn>

            <MarketColumn title="Fire Deck" subtitle="buy with 🔥 Fire Essence · top card only">
              {fireTop ? (
                <GameCard
                  cardId={fireTop}
                  size="small"
                  showBuyCost
                  hover={hover}
                  onClick={() => dispatch({ type: 'buy_card', playerId: 0, cardId: fireTop })}
                  disabled={!canBuy(fireTop)}
                />
              ) : (
                <div className="empty-hint">sold out</div>
              )}
              <DeckPile count={Math.max(0, market.fireDeck.length - 1)} label="face down" />
            </MarketColumn>

            <MarketColumn title="Water Deck" subtitle="buy with 💧 Water Essence · top card only">
              {waterTop ? (
                <GameCard
                  cardId={waterTop}
                  size="small"
                  showBuyCost
                  hover={hover}
                  onClick={() => dispatch({ type: 'buy_card', playerId: 0, cardId: waterTop })}
                  disabled={!canBuy(waterTop)}
                />
              ) : (
                <div className="empty-hint">sold out</div>
              )}
              <DeckPile count={Math.max(0, market.waterDeck.length - 1)} label="face down" />
            </MarketColumn>
          </section>

          <section className="table-side player">
            <div className="side-center">
              <Battlefield state={gameState} playerId={0} hover={hover} />
            </div>
            <HeroSide state={gameState} playerId={0} active={gameState.activePlayer === 0} align="bottom" />
          </section>
        </main>

        <aside className="sidebar">
          <CardInspector cardId={inspected} />
          <div className="log-box">
            <h2>Log</h2>
            <div className="log">
              {log.map((entry, index) => (
                <div className="log-entry" key={`${entry}-${index}`}>
                  {entry}
                </div>
              ))}
            </div>
          </div>
        </aside>
      </div>

      <footer className="hand-bar">
        <div className="hand">
          {human.hand.map((cardId, index) => {
            const total = human.hand.length;
            const offset = index - (total - 1) / 2;
            return (
              <div
                key={`${cardId}-${index}`}
                className="hand-slot"
                style={{
                  transform: `translateY(${Math.abs(offset) * 8}px) rotate(${offset * 3}deg)`,
                  zIndex: 10 + index,
                }}
              >
                <GameCard
                  cardId={cardId}
                  hover={hover}
                  onClick={() => playCard(index)}
                  disabled={!canPlayCard(index)}
                />
              </div>
            );
          })}
          {human.hand.length === 0 && <div className="empty-hint">hand is empty</div>}
        </div>
        <button
          className="btn primary end-turn"
          disabled={!isHumanTurn}
          onClick={() => dispatch({ type: 'end_turn', playerId: 0 })}
        >
          End turn
        </button>
      </footer>

      {pendingSpell && (
        <div className="overlay">
          <div className="modal">
            <h3>Choose a target</h3>
            <div className="target-picker">
              <button className="btn danger" onClick={() => confirmSpellTarget({ kind: 'hero', playerId: 1 })}>
                AI Hero ({gameState.players[1].health} HP)
              </button>
              {gameState.players[1].creatures.map((creature, index) => (
                <button
                  key={creature.instanceId}
                  className="btn"
                  onClick={() =>
                    confirmSpellTarget({ kind: 'creature', playerId: 1, creatureIndex: index })
                  }
                >
                  {getCardDefinition(creature.cardId).name} ({creature.attack}/{creature.health})
                </button>
              ))}
              <button className="btn ghost" onClick={() => setPendingSpell(null)}>
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}

      {gameState.phase === 'game_over' && (
        <div className="overlay">
          <div className="modal result">
            <h2>{gameState.winner === 0 ? 'Victory' : 'Defeat'}</h2>
            <p>
              {gameState.winner === 0
                ? 'You won the ritual duel.'
                : 'The AI won the duel. Try again.'}
            </p>
            <button className="btn primary" onClick={resetMatch}>
              Play again
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
