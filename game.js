// The rules of Skull King. No networking and no timers in here: see server.js.
//
// A card is a string: "green-7", "pirate-3", "mermaid-1", "escape-2", "tigress", "king".
// A play is { p: player index, card, as } where `as` is "pirate" or "escape" for the tigress.

export const ROUNDS = 10;
export const MAX_PLAYERS = 8;
export const SUITS = ['green', 'yellow', 'purple', 'black'];

export function makeDeck() {
  const deck = ['tigress', 'king'];
  for (const suit of SUITS) for (let v = 1; v <= 14; v++) deck.push(`${suit}-${v}`);
  for (let i = 1; i <= 5; i++) deck.push(`pirate-${i}`, `escape-${i}`);
  for (let i = 1; i <= 2; i++) deck.push(`mermaid-${i}`);
  return deck;
}

export function shuffle(cards, random = Math.random) {
  const a = [...cards];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

const suitOf = card => (SUITS.includes(card.split('-')[0]) ? card.split('-')[0] : null);
const valueOf = card => Number(card.split('-')[1]);
/** "number", "escape", "pirate", "mermaid" or "king": what a play counts as. */
const roleOf = ({ card, as }) => (suitOf(card) ? 'number' : card === 'tigress' ? as : card.split('-')[0]);

/** The suit to follow, or null when there is none (yet). */
export function ledSuit(plays) {
  const first = plays.find(play => roleOf(play) !== 'escape');
  return first ? suitOf(first.card) : null;
}

export function legalCards(hand, plays) {
  const suit = ledSuit(plays);
  if (!suit || !hand.some(card => suitOf(card) === suit)) return [...hand];
  return hand.filter(card => suitOf(card) === suit || !suitOf(card));
}

/** `trump` is a suit, or null in a round without a trump colour. */
export function winningPlay(plays, trump) {
  const first = role => plays.find(play => roleOf(play) === role);
  if (first('king')) return first('mermaid') ?? first('king');
  if (first('pirate')) return first('pirate');
  if (first('mermaid')) return first('mermaid');
  const led = ledSuit(plays);
  if (!led) return plays[0]; // nothing but escapes
  // Black beats every other colour, then comes trump, then the suit that was led.
  const suit = ['black', trump].find(suit => suit && plays.some(play => suitOf(play.card) === suit)) ?? led;
  return plays.filter(play => suitOf(play.card) === suit)
    .reduce((best, play) => (valueOf(play.card) > valueOf(best.card) ? play : best));
}

/** Bonus points in a trick, as [{ points, text }]. They only count if the winner meets their bid. */
export function trickBonuses(plays, trump) {
  const winner = roleOf(winningPlay(plays, trump));
  const count = role => plays.filter(play => roleOf(play) === role).length;
  const bonuses = [];
  for (const { card } of plays) {
    if (suitOf(card) && valueOf(card) === 14) {
      bonuses.push({ points: ['black', trump].includes(suitOf(card)) ? 20 : 10, text: `${suitOf(card)} 14` });
    }
  }
  if (winner === 'mermaid' && count('king')) bonuses.push({ points: 40, text: 'mermaid catches the Skull King' });
  if (winner === 'king') for (let i = count('pirate'); i > 0; i--) bonuses.push({ points: 30, text: 'Skull King catches a pirate' });
  if (winner === 'pirate') for (let i = count('mermaid'); i > 0; i--) bonuses.push({ points: 20, text: 'pirate catches a mermaid' });
  return bonuses;
}

export function roundScore({ bid, won, bonus }, round) {
  if (bid === 0) return won === 0 ? 10 * round : -10 * round;
  return won === bid ? 20 * bid + bonus : -10 * Math.abs(won - bid);
}

/** Sorts a hand: plain colours, trump, black, special cards. */
function byHandOrder(trump) {
  const plain = SUITS.filter(suit => suit !== trump && suit !== 'black');
  const order = [...plain, trump, 'black', 'escape', 'mermaid', 'pirate', 'tigress', 'king'];
  const rank = card => order.indexOf(card.split('-')[0]);
  return (a, b) => rank(a) - rank(b) || valueOf(a) - valueOf(b);
}

export class Game {
  /** phase: "bidding" -> "playing" <-> "trickEnd" -> "roundEnd" -> "bidding" ... -> "gameOver" */
  constructor(playerCount, random = Math.random) {
    this.random = random;
    this.players = Array.from({ length: playerCount }, () => ({ score: 0, hand: [], bid: null, won: 0, bonus: 0 }));
    this.starter = Math.floor(random() * playerCount);
    this.starters = []; // per round: who plays the first card
    this.round = 0;
    this.history = []; // per round: [{ bid, won, points, total }] by player
    this.startRound();
  }

  startRound() {
    this.round++;
    const deck = shuffle(makeDeck(), this.random);
    // One card is turned up and stays out of play. Its colour is trump for this round: it beats the
    // others, except black, which is always the best colour. A special card means no trump colour.
    this.trumpCard = deck.pop();
    this.trump = suitOf(this.trumpCard);
    // With seven or eight players there are not enough cards for the last rounds.
    this.handSize = Math.min(this.round, Math.floor(deck.length / this.players.length));
    for (const player of this.players) {
      Object.assign(player, { hand: deck.splice(0, this.handSize).sort(byHandOrder(this.trump)), bid: null, won: 0, bonus: 0 });
    }
    this.starters.push((this.starter + this.round - 1) % this.players.length);
    this.turn = this.starters.at(-1);
    this.trick = [];
    this.trickNumber = 1;
    this.phase = 'bidding';
  }

  /** Indexes of the players who have to do something now. */
  get actors() {
    if (this.phase === 'bidding') return this.players.flatMap((player, i) => (player.bid === null ? [i] : []));
    return this.phase === 'playing' ? [this.turn] : [];
  }

  bid(p, bid) {
    if (!this.actors.includes(p) || this.phase !== 'bidding') return false;
    if (!Number.isInteger(bid) || bid < 0 || bid > this.handSize) return false;
    this.players[p].bid = bid;
    if (!this.actors.length) this.phase = 'playing';
    return true;
  }

  play(p, card, as) {
    if (this.phase !== 'playing' || p !== this.turn) return false;
    const { hand } = this.players[p];
    if (!legalCards(hand, this.trick).includes(card)) return false;
    if (card === 'tigress' && as !== 'pirate' && as !== 'escape') return false;
    hand.splice(hand.indexOf(card), 1);
    this.trick.push(card === 'tigress' ? { p, card, as } : { p, card });
    if (this.trick.length < this.players.length) {
      this.turn = (this.turn + 1) % this.players.length;
    } else {
      const winner = this.players[winningPlay(this.trick, this.trump).p];
      winner.won++;
      winner.bonus += trickBonuses(this.trick, this.trump).reduce((sum, { points }) => sum + points, 0);
      this.phase = 'trickEnd';
    }
    return true;
  }

  /** Clears the table after a trick, and scores the round after the last one. */
  finishTrick() {
    if (this.phase !== 'trickEnd') return;
    this.turn = winningPlay(this.trick, this.trump).p;
    this.trick = [];
    if (this.trickNumber++ < this.handSize) {
      this.phase = 'playing';
      return;
    }
    this.history.push(this.players.map(player => {
      const points = roundScore(player, this.round);
      player.score += points;
      return { bid: player.bid, won: player.won, points, total: player.score };
    }));
    this.phase = this.round === ROUNDS ? 'gameOver' : 'roundEnd';
  }
}

// ---- Computer players ----

/** Roughly how likely a play is to win a trick, from 0 to 1. */
function strength(card, as, trump) {
  const suit = suitOf(card);
  if (suit === 'black') return 0.35 + valueOf(card) * 0.035;
  if (suit && suit === trump) return 0.2 + valueOf(card) * 0.035;
  if (suit) return Math.max(0.02, (valueOf(card) - 7) * 0.075);
  return { king: 0.95, pirate: 0.8, mermaid: 0.55, escape: 0 }[roleOf({ card, as })];
}

/** Chance that a card in hand wins a trick, fitted to simulated games with n players. */
function chance(card, n, trump) {
  const suit = suitOf(card);
  const height = valueOf(card) / 14;
  if (suit === 'black') return 1.1 / n + 0.35 * height;
  if (suit && suit === trump) return Math.max(0, 1.3 / n - 0.17) + 0.2 * height ** 2;
  if (suit) return (!trump || trump === 'black' ? 1 : 0.75) * Math.max(0.1, 0.75 - 0.08 * n) * height ** (0.9 * (n - 1));
  return {
    king: 1.07 - 0.05 * n, pirate: 1.04 - 0.03 * n, tigress: 1.04 - 0.03 * n, mermaid: 0.3 + 1 / n, escape: 0,
  }[card.split('-')[0]];
}

export function botBid(hand, playerCount, trump) {
  return Math.min(hand.length, Math.round(hand.reduce((sum, card) => sum + chance(card, playerCount, trump), 0)));
}

export function botPlay(game, p) {
  const { hand, bid, won } = game.players[p];
  const options = legalCards(hand, game.trick)
    .flatMap(card => (card === 'tigress' ? [{ p, card, as: 'pirate' }, { p, card, as: 'escape' }] : [{ p, card }]))
    .map(play => ({ ...play, strength: strength(play.card, play.as, game.trump), wins: winningPlay([...game.trick, play], game.trump).p === p }))
    .sort((a, b) => a.strength - b.strength);
  const winning = options.filter(option => option.wins);
  const losing = options.filter(option => !option.wins);
  const isLast = game.trick.length === game.players.length - 1;

  if (won < bid) {
    if (isLast && winning.length) return winning[0];
    const strong = winning.filter(option => option.strength >= 0.5);
    // Must win every trick that is left: throw the strongest card at it.
    if (winning.length && bid - won >= hand.length) return winning.at(-1);
    return strong[0] ?? options[0];
  }
  return losing.at(-1) ?? options[0];
}
