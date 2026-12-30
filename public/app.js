import { SPRITE, cardName, cardSvg } from './cards.js';

const $ = id => document.getElementById(id);
const el = (tag, props = {}, ...children) => {
  const node = Object.assign(document.createElement(tag), props);
  node.append(...children.filter(child => child !== null && child !== undefined));
  return node;
};
const svg = markup => el('template', { innerHTML: markup }).content.firstElementChild;
const list = names => (names.length < 2 ? names.join('') : `${names.slice(0, -1).join(', ')} and ${names.at(-1)}`);
const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;
const calm = matchMedia('(prefers-reduced-motion: reduce)');

let state = null;
let previous = null;
let turnEnds = 0;

// ---- Connection ----

let socket;
const store = localStorage;

function connect() {
  socket = new WebSocket(`${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}`);
  let skip = false; // the first state arrives before the server knows who we are
  socket.onopen = () => {
    $('offline').hidden = true;
    const token = store.getItem('skullking-token');
    if (token) { skip = true; send('hello', { token }); }
  };
  socket.onmessage = ({ data }) => {
    const message = JSON.parse(data);
    if (message.token) store.setItem('skullking-token', message.token);
    if (message.error) $('error').textContent = message.error;
    if (!message.state) return;
    if (skip) { skip = false; return; }
    previous = state;
    state = message.state;
    turnEnds = Date.now() + (state.msLeft ?? 0);
    render();
  };
  socket.onclose = () => {
    $('offline').hidden = false;
    setTimeout(connect, 1000);
  };
}
const send = (action, data) => socket.readyState === WebSocket.OPEN && socket.send(JSON.stringify({ do: action, ...data }));

// ---- Rendering ----

function render() {
  const inGame = state.phase !== 'lobby';
  const atTable = inGame && (state.you !== null || state.queued);
  $('lobby').hidden = atTable;
  $('table').hidden = !atTable;
  if (!previous || previous.phase !== state.phase || previous.you !== state.you) $('error').textContent = '';
  if (atTable) renderTable();
  else {
    renderLobby(inGame);
    for (const id of ['scores', 'tigress']) $(id).close();
    $('trick').replaceChildren();
    $('hand').replaceChildren();
  }
}

function renderLobby(inGame) {
  const joined = state.you !== null || state.queued;
  $('join').hidden = joined;
  $('crew').hidden = !joined;
  $('leave-lobby').hidden = !joined;
  const names = state.players.map(({ name }) => name);
  $('pitch').textContent = joined ? 'Everyone who opens this page and enters a name joins your crew.'
    : inGame ? `A game is on, in round ${state.round} of ${state.rounds}. Come aboard to watch, and you are in the next one.`
    : names.length ? `${list(names)} ${names.length > 1 ? 'are' : 'is'} on board and waiting for you.`
    : 'Say how many tricks you will win. Then win exactly that many, whatever the mermaids, pirates and the Skull King do about it.';
  $('crew-list').replaceChildren(...state.players.map((player, i) =>
    el('li', { className: player.bot ? 'bot' : '' }, i === state.you ? `${player.name} (you)` : player.bot ? `${player.name} (computer)` : player.name)));
  $('add-bot').disabled = state.players.length >= state.maxPlayers;
  $('remove-bot').disabled = !state.players.some(({ bot }) => bot);
  $('start').disabled = state.you === null;
  $('start').textContent = state.players.length < 2 ? 'Play against three computers' : `Start the game with ${state.players.length} players`;
}

/** Marks whoever plays the first card of a round. */
const flag = () => svg('<svg class="flag" viewBox="0 0 20 20" role="img" aria-label="starts the round"><path d="M4 2V19" /><path class="cloth" d="M4 3L18 7.5L4 12Z"/></svg>');

function seatTag(i) {
  const player = state.players[i];
  const bidText = state.phase === 'bidding'
    ? (player.hasBid ? (player.bid === null ? ['has bid'] : ['bid ', el('b', {}, String(player.bid))]) : ['thinking'])
    : [el('span', { className: 'verb' }, 'won '), el('b', {}, String(player.won)), ' of ', el('b', {}, String(player.bid))];
  const starts = state.starters.at(-1) === i;
  const tag = el('div', { className: 'seat', title: player.away ? `The computer is playing for ${player.name}` : player.bot ? 'Computer player' : '' },
    el('span', { className: 'who' }, starts ? flag() : null, i === state.you ? 'You' : player.name),
    el('span', { className: 'score' }, plain(player.score)),
    el('span', { className: 'bid' }, ...bidText));
  tag.dataset.seat = i;
  tag.classList.toggle('turn', state.turn === i);
  tag.classList.toggle('away', player.away);
  return tag;
}

/** Everyone else, in playing order from your left. */
function opponents() {
  const n = state.players.length;
  if (state.you === null) return state.players.map((_, i) => i);
  return Array.from({ length: n - 1 }, (_, i) => (state.you + 1 + i) % n);
}

function renderTable() {
  $('round').replaceChildren(`Round ${state.round} of ${state.rounds}`,
    el('span', { className: 'trick-no' }, state.handSize > 1 && ['playing', 'trickEnd'].includes(state.phase) ? `, trick ${state.trickNumber} of ${state.handSize}` : ''));
  $('table').classList.toggle('results', ['roundEnd', 'gameOver'].includes(state.phase));
  collectTrick(); // needs the old seats
  $('seats').replaceChildren(...opponents().map(seatTag));
  $('my-seat').replaceChildren(...(state.you === null ? [] : [seatTag(state.you)]));
  renderTrump();
  renderPanel();
  renderHand();
  renderTrick();
  renderStatus();
  turnCompass();
  renderScoreSheet();
  if (state.turn !== state.you) $('tigress').close();
}

/** "Yellow", or null when a special card was turned up. */
const trumpColour = () => {
  const [suit] = state.trumpCard.split('-');
  return ['green', 'yellow', 'purple', 'black'].includes(suit) ? suit[0].toUpperCase() + suit.slice(1) : null;
};

/** The card that was turned up: its colour, if it has one, is trump in this round. */
function renderTrump() {
  const box = $('trump');
  const key = `${state.round}/${state.trumpCard}`;
  if (box.dataset.key === key) return;
  box.dataset.key = key;
  const colour = trumpColour();
  box.title = !colour ? `${cardName(state.trumpCard)} was turned up: no trump colour in this round`
    : colour === 'Black' ? 'Black beats the other colours' : `${colour} beats the other colours in this round, except black`;
  box.replaceChildren(svg(cardSvg(state.trumpCard)), el('p', {}, el('span', {}, 'Trump'), el('b', {}, colour ?? 'None')));
  if (!calm.matches) box.firstChild.animate([{ transform: 'rotateY(90deg)' }, {}], { duration: 350, delay: 250, easing: 'ease-out', fill: 'backwards' });
}

function renderStatus() {
  const { phase, players, turn, you } = state;
  const me = players[you];
  const seconds = Math.ceil((turnEnds - Date.now()) / 1000);
  let text = '';
  let yours = false;
  if (you === null) text = 'You are watching. You are in the next game.';
  else if (me.away) text = 'The computer is playing for you. Click anywhere to take over.';
  else if (phase === 'bidding') text = me.hasBid ? '' : 'Look at your cards and place your bid.';
  else if (phase === 'playing' && turn === you) {
    yours = true;
    text = document.querySelector('.card.lifted') ? 'Tap again to play it.'
      : state.legal.length < state.hand.length ? 'Your turn. Follow the colour or play a special card.' : 'Your turn. Play any card.';
  } else if (phase === 'playing') text = `${players[turn].name} is choosing a card.`;
  if (phase === 'trickEnd') {
    const bonus = state.bonuses.map(({ points, text }) => `+${points} for ${/^mermaid|^pirate|^Skull/.test(text) ? text : `the ${text}`}`);
    text = `${state.winner === you ? 'You win' : `${players[state.winner].name} wins`} the trick. ${bonus.join(', ')}`;
  }
  if (you !== null && !me.away && (yours || (phase === 'bidding' && !me.hasBid)) && seconds <= 15) text += ` ${Math.max(0, seconds)} s left.`;
  if ($('status').textContent !== text) $('status').textContent = text;
  $('status').classList.toggle('yours', yours);
}

// ---- The panel in the middle: bids and results ----

let panelKey = '';
function renderPanel() {
  const { phase, round, players, you } = state;
  const me = players[you];
  const missing = players.filter(({ hasBid }) => !hasBid).map(({ name }) => name);
  const key = JSON.stringify([phase, round, me?.hasBid, me?.ready, phase === 'bidding' && me?.hasBid !== false && missing, you]);
  if (key === panelKey) return; // keeps the keyboard focus
  panelKey = key;

  const content = {
    bidding: () => (me && !me.hasBid ? [
      el('h2', {}, state.handSize === 1 ? 'Will you win this trick?' : `How many of the ${state.handSize} tricks will you win?`),
      el('p', {}, trumpColour() ? `${trumpColour()} is trump. ` : 'No trump colour this round. ', flag(), ` ${state.starters.at(-1) === you ? 'You play' : `${players[state.starters.at(-1)].name} plays`} the first card.`),
      el('div', { className: 'bids' }, ...Array.from({ length: state.handSize + 1 }, (_, n) =>
        el('button', { ariaLabel: `Bid ${n}`, onclick: () => send('bid', { bid: n }) }, String(n)))),
    ] : [
      el('h2', {}, me ? `You bid ${me.bid}.` : `Round ${round}`),
      el('p', {}, `Waiting for ${list(missing)}.`),
    ]),
    roundEnd: () => [
      el('h2', {}, `Round ${round} is over`),
      resultTable(state.history.at(-1)),
      me && (me.ready ? el('p', {}, 'Waiting for the others.')
        : el('button', { className: 'primary', onclick: () => send('next') }, `Deal round ${round + 1}`)),
    ],
    gameOver: () => {
      const best = Math.max(...players.map(({ score }) => score));
      const winners = players.flatMap(({ name, score }, i) => (score === best ? [i === you ? 'You' : name] : []));
      const verb = winners.length > 1 || winners[0] === 'You' ? 'win' : 'wins';
      return [
        el('h2', {}, `${list(winners)} ${verb} the game with ${best} points!`),
        resultTable(state.history.at(-1)),
        el('button', { className: 'primary', onclick: () => send('again') }, 'Play again'),
      ];
    },
  }[phase];
  $('panel').hidden = !content;
  $('panel').replaceChildren(...(content ? content().filter(Boolean) : []));
}

const signed = n => (n > 0 ? `+${n}` : String(n).replace('-', '−'));
const plain = n => String(n).replace('-', '−');

function resultTable(row) {
  const order = row.map((_, i) => i).sort((a, b) => row[b].total - row[a].total);
  return el('table', { className: 'sheet' },
    el('thead', {}, el('tr', {}, ...['Player', 'Bid', 'Won', 'Points', 'Total'].map(text => el('th', {}, text)))),
    el('tbody', {}, ...order.map(i => {
      const { bid, won, points, total } = row[i];
      return el('tr', { className: i === state.you ? 'mine' : '' },
        el('th', {}, state.players[i].name), el('td', {}, String(bid)), el('td', {}, String(won)),
        el('td', { className: bid === won ? 'good' : 'bad' }, signed(points)), el('td', {}, plain(total)));
    })));
}

function renderScoreSheet() {
  const { players, history, you } = state;
  const mine = i => (i === you ? 'mine' : '');
  $('score-sheet').replaceChildren(history.length ? el('table', { className: 'sheet' },
    el('thead', {}, el('tr', {}, el('th', {}, 'Round'), ...players.map(({ name }, i) => el('th', { className: mine(i) }, name)))),
    el('tbody', {}, ...history.map((row, r) => el('tr', {}, el('th', {}, String(r + 1)),
      ...row.map(({ bid, won, points }, i) => el('td', { className: mine(i) }, state.starters[r] === i ? flag() : null,
        el('small', {}, `${won} of ${bid} `), el('span', { className: bid === won ? 'good' : 'bad' }, signed(points))))))),
    el('tfoot', {}, el('tr', {}, el('th', {}, 'Total'), ...players.map(({ score }, i) => el('td', { className: mine(i) }, plain(score))))),
  ) : el('p', {}, 'Nothing to count yet. The first scores come after round one.'));
}

// ---- Hand ----

let touch = false;
addEventListener('pointerdown', event => {
  touch = event.pointerType === 'touch';
  if (!event.target.closest?.('.card')) lift(null);
  if (state?.players[state.you]?.away) send('back');
}, true);

function lift(button) {
  for (const card of document.querySelectorAll('.card.lifted')) card.classList.remove('lifted');
  button?.classList.add('lifted');
  if (state?.phase === 'playing') renderStatus();
}

let playedFrom = null; // where our own card starts its flight
async function onCard(button) {
  // On a touch screen the cards overlap a lot: the first tap lifts one, the second plays it.
  if (touch && !button.classList.contains('lifted')) return lift(button);
  const { card } = button.dataset;
  let as;
  if (card === 'tigress') {
    as = await askTigress();
    if (!as) return lift(null);
  }
  playedFrom = button.getBoundingClientRect();
  send('play', { card, as });
}

function askTigress() {
  const dialog = $('tigress');
  dialog.returnValue = '';
  dialog.showModal();
  return new Promise(resolve => dialog.addEventListener('close', () => resolve(dialog.returnValue), { once: true }));
}

function renderHand() {
  const cards = state.hand ?? [];
  const box = $('hand');
  const yourTurn = state.turn === state.you && state.you !== null;
  box.classList.toggle('your-turn', yourTurn);
  const old = new Map([...box.children].map(node => [node.dataset.card, node]));
  const isDeal = cards.length > 0 && !cards.some(card => old.has(card));
  const nodes = cards.map(card => {
    let node = old.get(card);
    if (!node) {
      node = el('button', { className: 'card', ariaLabel: cardName(card), onclick: () => onCard(node) }, svg(cardSvg(card)));
      node.dataset.card = card;
    }
    node.disabled = !yourTurn || !state.legal.includes(card);
    if (node.disabled) node.classList.remove('lifted');
    old.delete(card);
    return node;
  });
  for (const node of old.values()) node.remove();
  nodes.forEach((node, i) => { if (box.children[i] !== node) box.insertBefore(node, box.children[i] ?? null); });
  layOutHand();
  if (isDeal && !calm.matches) {
    const from = $('board').getBoundingClientRect();
    nodes.forEach((node, i) => {
      const to = node.getBoundingClientRect();
      node.animate([{ translate: `${from.x + from.width / 2 - to.x - to.width / 2}px ${from.y + from.height / 2 - to.y - to.height / 2}px`, rotate: '-90deg', scale: .4, opacity: 0 }, {}],
        { duration: 380, delay: i * 55, easing: 'cubic-bezier(.2,.8,.3,1)', fill: 'backwards' });
    });
  }
}

function layOutHand() {
  const nodes = [...$('hand').children];
  if (!nodes.length) return;
  const width = nodes[0].offsetWidth;
  const room = $('hand').clientWidth - width - 24;
  const step = Math.min(width * .86, room / Math.max(1, nodes.length - 1));
  const middle = (nodes.length - 1) / 2;
  nodes.forEach((node, i) => {
    const off = i - middle;
    const turn = off * Math.min(3, 18 / nodes.length);
    node.style.setProperty('--x', `${12 + room / 2 + off * step}px`);
    node.style.setProperty('--y', `${Math.abs(off * turn) * .7}px`);
    node.style.setProperty('--r', `${turn}deg`);
  });
}

// ---- Trick ----

const seatOf = p => document.querySelector(`[data-seat="${p}"]`)?.getBoundingClientRect();

function flight(from, to) {
  const x = from.x + from.width / 2 - to.x - to.width / 2;
  const y = from.y + from.height / 2 - to.y - to.height / 2;
  return `${x}px ${y}px`;
}

function renderTrick() {
  const box = $('trick');
  const trickKey = `${state.round}/${state.trickNumber}`;
  if (box.dataset.key !== trickKey) { box.replaceChildren(); box.dataset.key = trickKey; }
  for (const { p, card, as } of (state.trick ?? []).slice(box.children.length)) {
    const name = p === state.you ? 'You' : state.players[p].name;
    const node = el('figure', { className: 'played', title: cardName(card) }, svg(cardSvg(card)),
      el('figcaption', {}, as ? `${name}: ${as}` : name));
    node.firstChild.setAttribute('role', 'img');
    node.firstChild.setAttribute('aria-label', cardName(card));
    node.firstChild.removeAttribute('aria-hidden');
    node.dataset.p = p;
    box.append(node);
    const from = p === state.you && playedFrom ? playedFrom : seatOf(p);
    playedFrom = null;
    if (from && !calm.matches) {
      node.animate([{ translate: flight(from, node.getBoundingClientRect()), scale: p === state.you ? 1.2 : .3, rotate: '-12deg' }, {}],
        { duration: 340, easing: 'cubic-bezier(.2,.8,.3,1)' });
    }
  }
  box.classList.toggle('decided', state.phase === 'trickEnd');
  for (const node of box.children) node.classList.toggle('winner', state.phase === 'trickEnd' && Number(node.dataset.p) === state.winner);
}

/** Sends the finished trick to whoever won it. */
function collectTrick() {
  if (previous?.phase !== 'trickEnd' || state.phase === 'trickEnd' || calm.matches) return;
  const to = seatOf(previous.winner);
  if (!to) return;
  for (const node of $('trick').children) {
    const at = node.getBoundingClientRect();
    const ghost = node.firstChild.cloneNode(true);
    Object.assign(ghost.style, { position: 'fixed', left: `${at.x}px`, top: `${at.y}px`, width: `${at.width}px`, zIndex: 5, pointerEvents: 'none' });
    document.body.append(ghost);
    ghost.animate([{}, { translate: flight(to, at), scale: .15, opacity: .4 }], { duration: 380, easing: 'ease-in' }).finished.finally(() => ghost.remove());
  }
}

// ---- Compass: the needle points at whoever has to play ----

function drawCompass() {
  const point = (angle, length, width, dark) => `<g transform="rotate(${angle})">
    <path class="rose" d="M0 ${-length}L${width} ${-width}L0 0Z"/><path class="rose dark" d="M0 ${-length}L${-width} ${-width}L0 0Z"/></g>`;
  const ticks = Array.from({ length: 48 }, (_, i) => `<path d="M0 -94V${i % 4 ? -90 : -86}" transform="rotate(${i * 7.5})" stroke="#0d4f59" stroke-width="${i % 4 ? 1 : 2}"/>`).join('');
  $('compass').innerHTML = `<circle class="ring" r="98"/><circle class="ring" r="82" style="fill:none"/>${ticks}
    ${[45, 135, 225, 315].map(a => point(a, 56, 11)).join('')}${[0, 90, 180, 270].map(a => point(a, 80, 14)).join('')}
    <g id="needle"><path d="M0 -112L13 -86L0 -92L-13 -86Z"/></g>`;
}

let needleAngle = 0;
function turnCompass() {
  const target = state.phase === 'trickEnd' ? state.winner : state.turn;
  const seat = target === null || target === undefined ? null : seatOf(target);
  const needle = $('needle');
  needle.style.opacity = seat ? 1 : 0;
  if (!seat) return;
  const c = $('compass').getBoundingClientRect();
  const x = seat.x + seat.width / 2 - c.x - c.width / 2;
  const y = target === state.you ? 1 : seat.y + seat.height / 2 - c.y - c.height / 2;
  const angle = target === state.you ? 180 : (Math.atan2(x, -y) * 180) / Math.PI;
  needleAngle += ((((angle - needleAngle) % 360) + 540) % 360) - 180; // the short way round
  needle.style.transform = `rotate(${needleAngle}deg)`;
}

// ---- Start ----

$('sprite').innerHTML = SPRITE;
drawCompass();
$('hero-cards').append(...['mermaid-1', 'pirate-4', 'king', 'tigress', 'pirate-5'].map((card, i) => {
  const node = svg(cardSvg(card));
  node.style.setProperty('--i', i - 2);
  node.style.zIndex = 2 - Math.abs(i - 2);
  return node;
}));
$('specials').append(...[
  ['escape-1', 'Escape loses the trick. If everyone escapes, the first card wins.'],
  ['pirate-1', 'Pirates beat all numbers and mermaids. If there are several, the first one wins.'],
  ['tigress', 'The Tigress is a pirate or an escape. You decide when you play her.'],
  ['mermaid-1', 'Mermaids beat all numbers and catch the Skull King, even with pirates around.'],
  ['king', 'The Skull King beats everything except mermaids.'],
].map(([card, text]) => el('li', {}, svg(cardSvg(card)), text)));

$('ranking').append(...[
  [['king'], 'Skull King', 'Only a mermaid beats him.'],
  [['pirate-1', 'tigress'], 'Pirates', 'Also the Tigress, if you play her as a pirate.'],
  [['mermaid-1'], 'Mermaids', 'They beat every number. If the Skull King is in the trick, the mermaid wins.'],
  [['black-14'], 'Black', 'Always the best colour.'],
  [['yellow-14'], 'Trump colour', 'Green, yellow or purple, whichever is turned up. If black or a special card is turned up, there is none.'],
  [['green-14'], 'The colour that was led', 'The colour of the first numbered card.'],
  [['purple-14'], 'All other colours', 'They cannot win the trick, not even with a 14.'],
  [['escape-1'], 'Escape', 'Always loses, unless everyone escapes.'],
].map(([cards, name, text]) => el('li', {}, el('span', { className: 'cards' }, ...cards.map(card => svg(cardSvg(card)))), el('p', {}, el('b', {}, name), text))));

$('name').value = store.getItem('skullking-name') ?? '';
$('join').onsubmit = event => {
  event.preventDefault();
  $('error').textContent = '';
  store.setItem('skullking-name', $('name').value.trim());
  send('join', { name: $('name').value });
};
$('add-bot').onclick = () => send('addBot');
$('remove-bot').onclick = () => send('removeBot');
$('start').onclick = () => send('start');
const leave = () => { store.removeItem('skullking-token'); send('leave'); };
$('leave-lobby').onclick = leave;
$('leave').onclick = leave;
for (const button of document.querySelectorAll('[data-open]')) button.onclick = () => $(button.dataset.open).showModal();
for (const button of $('tigress').querySelectorAll('button')) button.onclick = () => $('tigress').close(button.value);
for (const dialog of document.querySelectorAll('dialog')) dialog.addEventListener('click', event => event.target === dialog && dialog.close());

addEventListener('resize', () => { if (state && !$('table').hidden) { layOutHand(); turnCompass(); } });
setInterval(() => { if (state && !$('table').hidden) renderStatus(); }, 1000);
connect();
