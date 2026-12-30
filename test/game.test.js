import test from 'node:test';
import assert from 'node:assert/strict';
import { Game, ROUNDS, botBid, botPlay, legalCards, makeDeck, roundScore, trickBonuses, winningPlay } from '../game.js';

/** plays('green-7', 'tigress:pirate') -> plays by players 0, 1, ... */
const plays = (...cards) => cards.map((text, p) => {
  const [card, as] = text.split(':');
  return as ? { p, card, as } : { p, card };
});
// Black is trump unless a test says otherwise.
const winner = (...cards) => winningPlay(plays(...cards), 'black').card;
const bonus = (...cards) => trickBonuses(plays(...cards), 'black').reduce((sum, { points }) => sum + points, 0);

test('the deck has 70 different cards', () => {
  assert.equal(new Set(makeDeck()).size, 70);
  assert.equal(makeDeck().length, 70);
});

test('numbers: highest card of the led suit wins, trump beats it', () => {
  assert.equal(winner('green-7', 'green-9', 'purple-14'), 'green-9');
  assert.equal(winner('green-14', 'black-1', 'black-3'), 'black-3');
  assert.equal(winner('escape-1', 'yellow-2', 'green-13'), 'yellow-2');
});

test('black beats trump, and trump beats the other colours', () => {
  const trick = plays('purple-14', 'green-2', 'green-5', 'yellow-14');
  assert.equal(winningPlay(trick, 'green').card, 'green-5');
  assert.equal(winningPlay(trick, 'yellow').card, 'yellow-14');
  assert.equal(winningPlay(trick, 'black').card, 'purple-14');
  assert.equal(winningPlay(plays('yellow-14', 'black-1', 'green-9'), 'yellow').card, 'black-1');
  assert.equal(winningPlay(plays('green-3', 'yellow-13', 'black-2', 'black-4'), 'yellow').card, 'black-4');
  assert.equal(winningPlay(plays('black-14', 'yellow-14', 'mermaid-1'), 'yellow').card, 'mermaid-1');
  assert.deepEqual(trickBonuses(trick, 'yellow').map(({ points, text }) => [points, text]), [[10, 'purple 14'], [20, 'yellow 14']]);
  assert.deepEqual(trickBonuses(plays('black-14', 'yellow-14', 'green-14'), 'yellow').map(({ points }) => points), [20, 20, 10]);
});

test('without a trump colour the led suit wins, and black still beats it', () => {
  assert.equal(winningPlay(plays('green-3', 'yellow-14', 'purple-14'), null).card, 'green-3');
  assert.equal(winningPlay(plays('escape-1', 'green-3', 'yellow-14'), null).card, 'green-3');
  assert.equal(winningPlay(plays('green-14', 'escape-1', 'black-1'), null).card, 'black-1');
  assert.equal(winningPlay(plays('escape-2', 'escape-1'), null).card, 'escape-2');
  assert.equal(winningPlay(plays('green-14', 'mermaid-1'), null).card, 'mermaid-1');
  assert.deepEqual(trickBonuses(plays('black-14', 'yellow-14'), null).map(({ points }) => points), [20, 10]);
});

test('each round turns up a card that nobody holds, and any card can come', () => {
  for (let players = 2; players <= 8; players++) {
    const seen = new Set();
    for (let n = 0; n < 60; n++) {
      const game = new Game(players);
      for (let round = 1; round <= ROUNDS; round++) {
        const [kind] = game.trumpCard.split('-');
        assert.equal(game.trump, ['green', 'yellow', 'purple', 'black'].includes(kind) ? kind : null);
        const hands = game.players.flatMap(({ hand }) => hand);
        assert.ok(game.players.every(({ hand }) => hand.length === game.handSize));
        assert.equal(new Set([...hands, game.trumpCard]).size, hands.length + 1);
        seen.add(kind);
        if (round < ROUNDS) game.startRound();
      }
    }
    assert.equal(seen.size, 9, 'four colours and five kinds of special cards');
  }
});

test('the first card of the round moves on by one player each round', () => {
  const game = new Game(3);
  for (let round = 1; round <= ROUNDS; round++) {
    assert.equal(game.starters.length, round);
    assert.equal(game.turn, game.starters.at(-1));
    if (round > 1) assert.equal(game.turn, (game.starters.at(-2) + 1) % 3);
    if (round < ROUNDS) game.startRound();
  }
});

test('special cards beat numbers and each other in a circle', () => {
  assert.equal(winner('black-14', 'mermaid-1'), 'mermaid-1');
  assert.equal(winner('mermaid-1', 'pirate-2', 'pirate-1'), 'pirate-2');
  assert.equal(winner('pirate-1', 'king', 'black-14'), 'king');
  assert.equal(winner('king', 'mermaid-2'), 'mermaid-2');
  assert.equal(winner('pirate-1', 'king', 'mermaid-2'), 'mermaid-2');
  assert.equal(winner('mermaid-2', 'mermaid-1'), 'mermaid-2');
});

test('the tigress is a pirate or an escape', () => {
  assert.equal(winner('green-5', 'tigress:pirate', 'pirate-1'), 'tigress');
  assert.equal(winner('green-5', 'tigress:escape'), 'green-5');
});

test('if everybody escapes, the first card wins', () => {
  assert.equal(winner('escape-3', 'tigress:escape', 'escape-1'), 'escape-3');
});

test('following suit', () => {
  const hand = ['green-2', 'purple-9', 'escape-1', 'king'];
  assert.deepEqual(legalCards(hand, plays('green-7')), ['green-2', 'escape-1', 'king']);
  assert.deepEqual(legalCards(hand, plays('yellow-7')), hand);
  assert.deepEqual(legalCards(hand, plays('escape-2', 'purple-3')), ['purple-9', 'escape-1', 'king']);
  assert.deepEqual(legalCards(hand, plays('pirate-1', 'green-3')), hand, 'no suit after a leading special card');
  assert.deepEqual(legalCards(hand, []), hand);
});

test('bonuses', () => {
  assert.equal(bonus('green-14', 'black-14'), 30);
  assert.equal(bonus('pirate-1', 'king', 'tigress:pirate'), 60);
  assert.equal(bonus('mermaid-1', 'pirate-1', 'mermaid-2'), 40);
  assert.equal(bonus('pirate-1', 'king', 'mermaid-1'), 40);
  assert.equal(bonus('pirate-1', 'green-3'), 0);
});

test('scoring', () => {
  assert.equal(roundScore({ bid: 3, won: 3, bonus: 30 }, 5), 90);
  assert.equal(roundScore({ bid: 3, won: 1, bonus: 30 }, 5), -20);
  assert.equal(roundScore({ bid: 0, won: 0, bonus: 0 }, 7), 70);
  assert.equal(roundScore({ bid: 0, won: 2, bonus: 0 }, 7), -70);
});

test('rejects moves that are not allowed', () => {
  const game = new Game(2);
  assert.equal(game.play(game.turn, game.players[game.turn].hand[0]), false, 'bids come first');
  for (const bid of [-1, 2, 0.5, '1', null, undefined]) assert.equal(game.bid(0, bid), false);
  assert.equal(game.bid(0, 1), true);
  assert.equal(game.bid(0, 0), false, 'no second bid');
  game.bid(1, 0);
  assert.equal(game.play(1 - game.turn, game.players[1 - game.turn].hand[0], 'pirate'), false, 'not your turn');
  assert.equal(game.play(game.turn, 'nonsense'), false);
  game.players[game.turn].hand = ['tigress'];
  assert.equal(game.play(game.turn, 'tigress'), false, 'the tigress needs a choice');
  assert.equal(game.play(game.turn, 'tigress', 'escape'), true);
});

for (let players = 2; players <= 8; players++) {
  test(`computer players finish 40 legal games with ${players} players`, () => {
    let met = 0, bids = 0;
    for (let n = 0; n < 40; n++) {
      const game = new Game(players);
      while (game.phase !== 'gameOver') {
        if (game.phase === 'bidding') for (const p of game.actors) assert.ok(game.bid(p, botBid(game.players[p].hand, players, game.trump)));
        else if (game.phase === 'playing') {
          const { p, card, as } = botPlay(game, game.turn);
          assert.ok(game.play(p, card, as));
        } else if (game.phase === 'trickEnd') game.finishTrick();
        else {
          assert.equal(game.players.reduce((sum, { won }) => sum + won, 0), game.handSize);
          game.startRound();
        }
      }
      assert.equal(game.history.length, ROUNDS);
      for (const row of game.history) for (const { bid, won } of row) { bids++; met += bid === won; }
      game.players.forEach((player, i) => assert.equal(player.score, game.history.reduce((sum, row) => sum + row[i].points, 0)));
    }
    assert.ok(met / bids > 0.28, `bots met only ${Math.round((100 * met) / bids)}% of their bids`);
  });
}
