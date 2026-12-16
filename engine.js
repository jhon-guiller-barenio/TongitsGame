const R = require('./public/rules'),
  { randomInt } = require('node:crypto')
function check(ok, msg = 'That move is unavailable.') {
  if (!ok) throw new Error(msg)
}
function deal(g, first = 0) {
  const deck = Array.from({ length: 52 }, (_, i) => i)
  for (let i = 51; i > 0; i--) {
    const j = randomInt(i + 1)
    ;[deck[i], deck[j]] = [deck[j], deck[i]]
  }
  Object.assign(g, {
    counts: g.players.map(() => ({ meld: 0, lay: 0 })),
    phase: 'play',
    round: g.round + 1,
    turn: first,
    stock: deck,
    pile: [],
    melds: [],
    blocked: [],
    result: null,
    ready: [],
    votes: [],
    hands: g.players.map((_, i) => deck.splice(0, 12 + (i === first ? 1 : 0))),
  })
}
function finish(g, reason, win) {
  const scores = g.hands.map((h) => R.best(h).score)
  const eligible = g.players
    .map((_, i) => i)
    .filter((i) => g.melds.some((m) => m.owner === i) && g.votes[i] !== 'fold')
  if (win == null) {
    const order = reason === 'Draw' ? [1, 2, 0] : [0, 2, 1]
    const seats = order
      .map((n) => (g.turn + n) % 3)
      .filter((i) => !eligible.length || eligible.includes(i))
    win = seats.sort((a, b) => scores[a] - scores[b])[0]
  }
  g.phase = 'end'
  g.result = { win, reason, scores }
  g.players[win].wins++
}
function canCall(g, i) {
  return (
    g.phase === 'draw' &&
    g.turn === i &&
    !g.blocked[i] &&
    g.melds.some((m) => m.owner === i)
  )
}
function move(g, i, { type, cards = [], target }) {
  if (type === 'ready') {
    check(g.phase === 'end')
    g.ready[i] = true
    if (g.players.every((p, n) => p.bot || g.ready[n])) deal(g, g.result.win)
    return
  }
  if (g.phase === 'vote') {
    check(g.votes[i] === 'pending' && ['fight', 'fold'].includes(type))
    g.votes[i] = type
    if (!g.votes.includes('pending')) finish(g, 'Draw')
    return
  }
  check(
    i === g.turn && ['draw', 'play'].includes(g.phase),
    'Wait for your turn.',
  )
  const h = g.hands[i]
  check(
    Array.isArray(cards) &&
      cards.length <= 13 &&
      new Set(cards).size === cards.length &&
      cards.every((c) => h.includes(c)),
  )
  if (type === 'call') {
    check(canCall(g, i) && !g.settings?.noCall)
    g.phase = 'vote'
    g.votes = g.players.map((p, n) =>
      n === i
        ? 'call'
        : !g.melds.some((m) => m.owner === n)
          ? 'fold'
          : p.bot
            ? p.level === 'Hard' && R.best(g.hands[n]).score > 18
              ? 'fold'
              : 'fight'
            : 'pending',
    )
    if (!g.votes.includes('pending')) finish(g, 'Draw')
    return
  }
  if (g.phase === 'draw') {
    if (type === 'stock') h.push(g.stock.pop())
    else {
      check(
        type === 'take' && g.pile.length && R.valid([...cards, g.pile.at(-1)]),
        'Select cards that form a meld with the top discard.',
      )
      g.melds.push({ owner: i, cards: [...cards, g.pile.pop()] })
      g.hands[i] = h.filter((c) => !cards.includes(c))
    }
    g.phase = 'play'
    g.blocked[i] = false
  } else {
    if (type === 'discard') {
      check(cards.length === 1)
      g.pile.push(cards[0])
    } else if (type === 'meld') {
      check(R.valid(cards), 'Choose a set or a suited run.')
      g.melds.push({ owner: i, cards })
    } else {
      const m = g.melds[target]
      check(
        type === 'lay' &&
          Number.isInteger(target) &&
          m &&
          cards.length === 1 &&
          R.valid([...m.cards, ...cards]),
      )
      m.cards.push(...cards)
      if (m.owner !== i) g.blocked[m.owner] = true
    }
    g.hands[i] = h.filter((c) => !cards.includes(c))
  }
  if (type === 'meld' || type === 'take') g.counts[i].meld++
  if (type === 'lay') g.counts[i].lay++
  if (!g.hands[i].length || !R.best(g.hands[i]).score)
    return finish(g, 'Tongits', i)
  if (type === 'discard') {
    if (!g.stock.length) return finish(g, 'Stock exhausted')
    g.turn = (i + 1) % 3
    g.phase = 'draw'
  }
}
function bots(g) {
  for (
    let k = 0;
    g.players[g.turn]?.bot && ['draw', 'play'].includes(g.phase);
    k++
  ) {
    check(k < 40)
    move(g, g.turn, R.hint(g.hands[g.turn], g.melds, g.pile.at(-1), g.phase))
  }
}
function view(g, i) {
  const { phase, round, turn, melds, result, ready, votes, version, code } = g
  return {
    settings: g.settings,
    done: g.done,
    due: g.due,
    now: Date.now(),
    feed: g.feed || [],
    counts: g.counts?.[i],
    practice: g.practice,
    code,
    phase,
    round,
    turn,
    melds,
    result,
    ready,
    votes,
    version,
    me: i,
    call: canCall(g, i) && !g.settings?.noCall,
    players: g.players.map(
      ({ name, wins, bot, level, confirmed, avatar, seen }, n) => ({
        name,
        wins,
        bot,
        level,
        confirmed,
        avatar,
        online: !!bot || Date.now() - seen < 22000,
        count: g.hands?.[n].length,
      }),
    ),
    hand: g.hands?.[i],
    stock: g.stock?.length,
    discard: g.pile?.at(-1),
  }
}
module.exports = { deal, move, bots, view, check }
