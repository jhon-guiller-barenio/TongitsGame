const assert = require('node:assert/strict'),
  http = require('node:http'),
  { randomBytes } = require('node:crypto')
const R = require('./public/rules'),
  api = require('./api/game'),
  E = require('./engine')
assert(R.valid([0, 1, 2]))
assert(!R.valid([12, 13, 14]))
assert.equal(R.best([0, 1, 2, 13, 26, 39, 10]).score, 10)
const server = http.createServer(async (req, res) => {
  let s = ''
  for await (const part of req) s += part
  req.body = JSON.parse(s)
  await api(req, res)
})
server.listen(0, '127.0.0.1', async () => {
  try {
    const ids = Array.from({ length: 4 }, () => randomBytes(24).toString('hex'))
    let code
    async function call(i, type, extra = {}, bad = false) {
      const res = await fetch(
        'http://127.0.0.1:' + server.address().port + '/api/game',
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            type,
            id: ids[i],
            code,
            name: 'Player ' + i,
            ...extra,
          }),
        },
      )
      const data = await res.json()
      assert.equal(res.ok, !bad, data.error)
      return data
    }
    let g = await call(0, 'create')
    code = g.code
    await call(1, 'join')
    g = await call(2, 'join')
    await call(3, 'join', {}, true)
    assert.equal(g.stock, 15)
    assert.deepEqual(
      g.players.map((p) => p.count),
      [13, 12, 12],
    )
    await call(2, 'discard', { version: g.version, cards: [g.hand[0]] }, true)
    let moves = 0
    while (g.phase !== 'end') {
      assert(++moves < 180)
      const i = g.turn
      g = await call(i, 'poll')
      assert(!g.hands && !JSON.stringify(g).includes(ids[i]))
      assert.equal(g.hand.length, g.players[i].count)
      const h = R.hint(g.hand, g.melds, g.discard, g.phase)
      g = await call(i, h.type, { ...h, version: g.version })
    }
    console.log('Three-player round passed:', moves, 'moves', g.result)
    for (let i = 0; i < 3; i++)
      g = await call(i, 'ready', { version: g.version, round: g.round })
    assert.equal(g.round, 2)
    g = await call(0, 'practice')
    code = g.code
    while (g.phase !== 'end') {
      assert.equal(g.turn, 0)
      const h = R.hint(g.hand, g.melds, g.discard, g.phase)
      g = await call(0, h.type, { ...h, version: g.version })
    }
    console.log('Practice passed')
    const state = { players: [0, 1, 2].map(() => ({ wins: 0 })), round: 0 }
    E.deal(state)
    state.phase = 'draw'
    state.melds = [
      { owner: 0, cards: [1, 2, 3] },
      { owner: 1, cards: [4, 5, 6] },
    ]
    E.move(state, 0, { type: 'call' })
    E.move(state, 1, { type: 'fight' })
    assert.equal(state.phase, 'end')
  } finally {
    server.close()
  }
})
