import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import WebSocket from 'ws';

const servers = [];
after(() => servers.forEach(server => server.kill()));

async function serve(port, speed) {
  const server = spawn(process.execPath, ['server.js'], { env: { ...process.env, PORT: port, SPEED: speed }, stdio: ['ignore', 'pipe', 'inherit'] });
  servers.push(server);
  await once(server.stdout, 'data');
}

class Client {
  static async open(port, token) {
    const client = new Client();
    client.socket = new WebSocket(`ws://localhost:${port}`);
    client.socket.on('message', data => {
      const message = JSON.parse(data);
      Object.assign(client, message);
      if (message.state && client.auto) client.act();
    });
    await once(client.socket, 'open');
    if (token) client.send('hello', { token });
    await client.until(state => state);
    return client;
  }
  send(action, data) { this.socket.send(JSON.stringify({ do: action, ...data })); }
  async join(name) { this.send('join', { name }); await this.until(state => state.you !== null || state.queued); }
  /** Makes the simplest legal move. */
  act() {
    const { state } = this;
    const me = state.players[state.you];
    if (state.phase === 'bidding' && !me.hasBid) this.send('bid', { bid: 0 });
    if (state.phase === 'playing' && state.turn === state.you) this.send('play', { card: state.legal[0], as: 'escape' });
    if (state.phase === 'roundEnd' && !me.ready) this.send('next');
  }
  async until(check, what = check) {
    for (const end = Date.now() + 15_000; Date.now() < end; await new Promise(resolve => setTimeout(resolve, 5))) {
      if (this.state !== undefined && check(this.state)) return this.state;
    }
    assert.fail(`Timed out waiting for ${what}. Last state: ${JSON.stringify(this.state)}`);
  }
}

test('two humans and a computer play a whole game, then return to the lobby', async () => {
  await serve(18201, 200);
  const ann = await Client.open(18201), ben = await Client.open(18201);
  await ann.join('Ann');
  await ben.join('  Ben   the very long name ');
  assert.equal(ben.state.players[1].name, 'Ben the very l');
  ann.send('addBot');
  await ben.until(state => state.players.length === 3);
  ann.auto = ben.auto = true;
  ben.send('start');
  await ann.until(state => state.phase === 'gameOver');
  assert.equal(ann.state.history.length, 10);
  assert.deepEqual(ann.state.players.map(p => p.away), [false, false, false]);
  ann.send('again');
  await ben.until(state => state.phase === 'lobby');
  assert.equal(ben.state.players.length, 3);
});

test('secrets, late guests, reloads, leaving and starting alone', async () => {
  await serve(18202, 20);
  const ann = await Client.open(18202), ben = await Client.open(18202);
  await ann.join('Ann');
  ben.send('join', { name: 'ANN' });
  await ben.until(() => ben.error);
  assert.match(ben.error, /already on board/);
  await ben.join('Ben');
  ben.send('start');
  await ann.until(state => state.phase === 'bidding');

  ann.send('bid', { bid: 1 });
  await ben.until(state => state.players[0].hasBid);
  assert.equal(ben.state.players[0].bid, null, 'bids are secret until everyone has bid');
  assert.equal(ben.state.players[0].hand, undefined, 'nobody sees other hands');

  const cat = await Client.open(18202);
  assert.equal(cat.state.hand, undefined);
  await cat.join('Cat');
  assert.equal(cat.state.queued, true, 'plays in the next game');
  cat.send('bid', { bid: 1 });
  cat.send('start');

  const { hand } = ann.state;
  ann.socket.close();
  const again = await Client.open(18202, ann.token);
  await again.until(state => state.you === 0);
  assert.deepEqual(again.state.hand, hand, 'a reload keeps seat and cards');

  ben.send('leave');
  await again.until(state => state.players[1].bot, 'the computer to take over from Ben');
  again.send('leave');
  await cat.until(state => state.phase === 'lobby' && state.you === 0, 'the guest to get a seat when nobody is left');
  assert.equal(cat.state.players.length, 1);
  cat.send('start');
  await cat.until(state => state.phase === 'bidding' && state.players.length === 4, 'three computers to join');
});

test('the computer plays for idle people, and an abandoned table is cleared', async () => {
  await serve(18203, 100);
  const ann = await Client.open(18203);
  await ann.join('Ann');
  ann.send('start');
  await ann.until(state => state.players[0].away, 'Ann to be idle');
  ann.send('back');
  await ann.until(state => !state.players[0].away);
  ann.socket.close();
  const eve = await Client.open(18203);
  await eve.until(state => state.phase === 'lobby' && state.players.length === 0, 'the table to be cleared');
});

test('survives nonsense', async () => {
  await serve(18204, 1);
  const eve = await Client.open(18204);
  for (const text of ['', '{', 'null', '[]', '"x"', '{"do":"constructor"}', '{"do":"hello"}', '{"do":"bid","bid":1}', '{"do":"join"}', '{"do":"join","name":{}}']) eve.socket.send(text);
  await eve.until(state => state.you === 0);
  assert.equal((await fetch('http://localhost:18204/../server.js')).status, 404);
  assert.equal((await fetch('http://localhost:18204/%2e%2e/server.js')).status, 404);
  assert.equal((await fetch('http://localhost:18204/')).status, 200);
});
