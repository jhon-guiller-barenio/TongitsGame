const assert = require('node:assert/strict')
const T = require('./table'),
  E = require('./engine')
const R = require('./public/rules')
function room() {
  return {
    code: 'ABCDEF',
    version: 1,
    players: [{ name: 'A', wins: 0 }, T.bot('Easy', 1), T.bot('Hard', 2)],
    round: 0,
    phase: 'wait',
    settings: T.options({ seconds: 15 }),
  }
}
for (let n = 0; n < 12; n++) {
  const g = room()
  T.command(g, 0, { type: 'confirm' })
  for (let k = 0; g.phase !== 'end'; k++) {
    assert(k < 220)
    const i = g.turn
    if (g.phase === 'vote') T.command(g, 0, { type: 'fight' })
    else if (i === 0) {
      const v = E.view(g, 0)
      assert(!v.hands)
      assert.equal(typeof v.stock, 'number')
      v.players[0].level = 'Medium'
      T.command(g, i, T.decide(v, g.pile))
    } else {
      g.due = 1
      assert(T.advance(g))
    }
    const cards = [
      ...g.hands.flat(),
      ...g.stock,
      ...g.pile,
      ...g.melds.flatMap((m) => m.cards),
    ]
    assert.equal(cards.length, 52)
    assert.equal(new Set(cards).size, 52)
    assert(g.melds.every((m) => R.valid(m.cards)))
  }
  T.command(g, 0, { type: 'ready' })
  assert.equal(g.round, 2)
}
const g = room()
T.begin(g)
assert.throws(() =>
  T.command(g, 1, { type: 'discard', cards: [g.hands[1][0]] }),
)
assert.throws(() =>
  T.command(g, 0, { type: 'discard', cards: [g.hands[1][0]] }),
)
g.due = 1
T.advance(g)
assert.equal(g.pile.length, 1)
const f = room()
T.begin(f)
f.hands[0] = [3, 10, 22, 37]
f.melds = [{ owner: 1, cards: [0, 1, 2] }]
T.command(f, 0, { type: 'lay', target: 0, cards: [3] })
assert.equal(f.counts[0].lay, 1)
assert(f.blocked[1])
console.log(
  'Bot rounds, timeouts, Sapaw, card conservation and turn validation passed.',
)
