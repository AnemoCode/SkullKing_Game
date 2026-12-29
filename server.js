// Serves the page and runs the one and only table over WebSockets.
import { createServer } from 'node:http';
import { randomUUID } from 'node:crypto';
import { readFileSync, readdirSync } from 'node:fs';
import { extname, join } from 'node:path';
import { WebSocketServer } from 'ws';
import { Game, MAX_PLAYERS, ROUNDS, botBid, botPlay, legalCards, trickBonuses, winningPlay } from './game.js';

const PORT = Number(process.env.PORT ?? 8080);
const SPEED = Number(process.env.SPEED ?? 1); // tests run the table faster
const ms = seconds => (seconds * 1000) / SPEED;

const TIME = {
  bot: ms(1.1), //        a computer player "thinks"
  turn: ms(60), //        then the computer takes over for you
  trickEnd: ms(2.6), //   the finished trick stays on the table
  roundEnd: ms(30), //    the scores stay up, unless everyone continues sooner
  gameOver: ms(120), //   the final scores stay up
  gone: ms(10), //        a lost connection is forgiven, e.g. a page reload
  abandoned: ms(30), //   a game without any human ends
};
const BOT_NAMES = ['Salty Sue', 'Barnacle Bill', 'Peg-Leg Pete', 'Mad Molly', 'Rusty Rick', 'Dread Dora', 'Old Tobias'];

// ---- The table ----

/** Humans: { token, name, sockets, away }. Computer players: { name, bot: true }. */
let seats = [];
let queue = []; // came while a game was running, play in the next one
let game = null; // null: in the lobby
let ready = new Set(); // who wants to continue after a round
let deadline = 0;
let timer;
let abandonTimer;

const isHuman = person => !person.bot;
const isAuto = person => person.bot || person.away;
const find = token => token && [...seats, ...queue].find(person => person.token === token);

function backToLobby() {
  clearTimeout(timer);
  game = null;
  const humans = [...seats.filter(person => isHuman(person) && person.sockets.size), ...queue];
  for (const person of humans) person.away = false;
  seats = [...humans.slice(0, MAX_PLAYERS), ...seats.filter(person => person.bot && !person.left)].slice(0, MAX_PLAYERS);
  queue = humans.slice(MAX_PLAYERS);
}

function addBot() {
  const name = BOT_NAMES.find(name => !seats.some(person => person.name === name));
  if (seats.length < MAX_PLAYERS && name) seats.push({ name, bot: true });
}

/** Restarts the clock. Call it whenever it is somebody else's turn. */
function newDeadline() {
  const seconds = { bidding: TIME.turn, playing: TIME.turn, trickEnd: TIME.trickEnd, roundEnd: TIME.roundEnd, gameOver: TIME.gameOver };
  deadline = Date.now() + seconds[game.phase];
}

function autoPlay(p) {
  if (game.phase === 'bidding') return game.bid(p, botBid(game.players[p].hand, seats.length, game.trump));
  const { card, as } = botPlay(game, p);
  return game.play(p, card, as);
}

/** Changes the game and restarts the clock if that moved it on. */
function advance(change) {
  const { phase, turn } = game;
  change();
  if (!game) return;
  if (game.phase !== phase) ready.clear();
  if (game.phase !== phase || game.turn !== turn) newDeadline();
}

function onTimer() {
  const late = Date.now() >= deadline;
  if (game.phase === 'trickEnd') advance(() => game.finishTrick());
  else if (game.phase === 'roundEnd') advance(() => game.startRound());
  else if (game.phase === 'gameOver') backToLobby();
  else {
    if (late) for (const p of game.actors) seats[p].away = true;
    const p = game.actors.find(p => isAuto(seats[p]));
    if (p !== undefined) advance(() => autoPlay(p));
  }
  update();
}

/** Sets the next timer and shows everyone the new state. */
function update() {
  clearTimeout(timer);
  if (game?.phase === 'roundEnd') {
    const waitingFor = seats.filter(person => !isAuto(person) && !ready.has(person));
    if (!waitingFor.length && seats.some(person => !isAuto(person))) advance(() => game.startRound());
  }
  if (game) {
    const botIsNext = game.actors.some(p => isAuto(seats[p]));
    timer = setTimeout(onTimer, botIsNext ? TIME.bot : Math.max(0, deadline - Date.now()));
  }

  if (game && !seats.some(person => !isAuto(person))) {
    abandonTimer ??= setTimeout(() => {
      abandonTimer = undefined;
      if (!game || seats.some(person => !isAuto(person))) return;
      backToLobby();
      // Someone whose tab is still open keeps their seat; computer players leave with the last human.
      if (!seats.some(isHuman)) seats = [];
      update();
    }, TIME.abandoned);
  } else {
    clearTimeout(abandonTimer);
    abandonTimer = undefined;
  }
  for (const socket of wss.clients) sendState(socket);
}

function viewFor(person) {
  const you = seats.indexOf(person);
  const view = {
    phase: game?.phase ?? 'lobby',
    you: you < 0 ? null : you,
    queued: queue.includes(person),
    queue: queue.map(({ name }) => name),
    maxPlayers: MAX_PLAYERS,
    rounds: ROUNDS,
    players: seats.map(({ name, bot, away }) => ({ name, bot: !!bot, away: !!away })),
  };
  if (!game) return view;

  game.players.forEach((player, i) => {
    Object.assign(view.players[i], {
      score: player.score,
      won: player.won,
      hasBid: player.bid !== null,
      bid: game.phase === 'bidding' && i !== you ? null : player.bid, // bids are secret until all are in
      cards: player.hand.length,
      ready: ready.has(seats[i]),
    });
  });
  Object.assign(view, {
    round: game.round,
    handSize: game.handSize,
    trumpCard: game.trumpCard,
    starters: game.starters,
    trickNumber: game.trickNumber,
    turn: game.phase === 'playing' ? game.turn : null,
    trick: game.trick,
    history: game.history,
    msLeft: Math.max(0, deadline - Date.now()),
  });
  if (game.phase === 'trickEnd') Object.assign(view, { winner: winningPlay(game.trick, game.trump).p, bonuses: trickBonuses(game.trick, game.trump) });
  if (you >= 0) {
    view.hand = game.players[you].hand;
    view.legal = view.turn === you ? legalCards(view.hand, game.trick) : [];
  }
  return view;
}

// ---- What people can do ----

const actions = {
  hello(socket, { token }) {
    const person = find(token);
    if (!person) return;
    socket.person = person;
    person.sockets.add(socket);
    person.away = false;
  },

  join(socket, { name }) {
    if (socket.person) return;
    name = String(name ?? '').replace(/\s+/g, ' ').trim().slice(0, 14);
    if (!name) return 'Enter a name to play.';
    if ([...seats, ...queue].some(person => person.name.toLowerCase() === name.toLowerCase())) {
      return `${name} is already on board. Pick another name.`;
    }
    const person = { token: randomUUID(), name, sockets: new Set([socket]), away: false };
    if (!game && seats.length >= MAX_PLAYERS) {
      const bot = seats.findLastIndex(person => person.bot);
      if (bot >= 0) seats.splice(bot, 1); // humans before computers
    }
    (game || seats.length >= MAX_PLAYERS ? queue : seats).push(person);
    socket.person = person;
    socket.send(JSON.stringify({ token: person.token }));
  },

  leave({ person }) {
    if (!person) return;
    for (const socket of person.sockets) socket.person = null;
    person.sockets.clear();
    remove(person);
  },

  addBot({ person }) {
    if (!game && seats.includes(person)) addBot();
  },

  removeBot({ person }) {
    const bot = seats.findLastIndex(person => person.bot);
    if (!game && seats.includes(person) && bot >= 0) seats.splice(bot, 1);
  },

  start({ person }) {
    if (game || !seats.includes(person)) return;
    if (seats.length < 2) for (let i = 0; i < 3; i++) addBot(); // alone on board
    game = new Game(seats.length);
    ready.clear();
    newDeadline();
  },

  bid({ person }, { bid }) {
    if (game && seats.includes(person)) advance(() => game.bid(seats.indexOf(person), bid));
  },

  play({ person }, { card, as }) {
    if (game && seats.includes(person)) advance(() => game.play(seats.indexOf(person), card, as));
  },

  next({ person }) {
    if (game?.phase === 'roundEnd' && seats.includes(person)) ready.add(person);
  },

  again({ person }) {
    if (game?.phase === 'gameOver' && person) backToLobby();
  },

  back() {}, // any action ends "away"
};

function remove(person) {
  queue = queue.filter(other => other !== person);
  const p = seats.indexOf(person);
  if (p < 0) return;
  if (game) seats[p] = { name: person.name, bot: true, left: true }; // the computer plays on
  else seats.splice(p, 1);
  if (game && !seats.some(isHuman)) {
    backToLobby();
  }
  if (!game && !seats.some(isHuman)) seats = [];
}

function onDisconnect(socket) {
  const { person } = socket;
  if (!person) return;
  person.sockets.delete(socket);
  if (person.sockets.size) return;
  setTimeout(() => {
    if (person.sockets.size || !find(person.token)) return;
    if (game && seats.includes(person)) person.away = true; // may still come back
    else remove(person);
    update();
  }, TIME.gone);
}

// ---- Network ----

const TYPES = {
  '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
  '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.txt': 'text/plain; charset=utf-8',
};
const root = join(import.meta.dirname, 'public');
const files = new Map(readdirSync(root, { recursive: true, withFileTypes: true })
  .filter(entry => entry.isFile() && TYPES[extname(entry.name)])
  .map(entry => join(entry.parentPath, entry.name))
  .map(path => [path.slice(root.length), { type: TYPES[extname(path)], body: readFileSync(path) }]));

const server = createServer((req, res) => {
  const path = req.url.split('?')[0];
  const file = files.get(path === '/' ? '/index.html' : path);
  if (!file) return res.writeHead(404).end('Not found');
  res.writeHead(200, {
    'Content-Type': file.type,
    'Cache-Control': file.type === 'font/woff2' ? 'public, max-age=31536000' : 'no-cache',
    'Content-Security-Policy': "default-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; frame-ancestors 'none'",
    'X-Content-Type-Options': 'nosniff',
  }).end(file.body);
});

const wss = new WebSocketServer({ server, maxPayload: 1024 });

function sendState(socket) {
  if (socket.readyState === socket.OPEN) socket.send(JSON.stringify({ state: viewFor(socket.person) }));
}

wss.on('connection', socket => {
  if (wss.clients.size > 200) return socket.close(1013);
  socket.person = null;
  socket.alive = true;
  sendState(socket);
  socket.on('pong', () => (socket.alive = true));
  socket.on('error', () => socket.terminate());
  socket.on('close', () => onDisconnect(socket));
  socket.on('message', data => {
    let message;
    try { message = JSON.parse(data); } catch { return; }
    if (!message || !Object.hasOwn(actions, message.do)) return;
    if (socket.person) socket.person.away = false;
    const error = actions[message.do](socket, message);
    if (error) return socket.send(JSON.stringify({ error }));
    update();
  });
});

// Finds dead connections, and keeps quiet ones open through the reverse proxy.
setInterval(() => {
  for (const socket of wss.clients) {
    if (!socket.alive) { socket.terminate(); continue; }
    socket.alive = false;
    socket.ping();
  }
}, 25_000).unref();

server.listen(PORT, () => console.log(`Skull King on http://localhost:${PORT}`));
for (const signal of ['SIGTERM', 'SIGINT']) process.on(signal, () => process.exit(0));
