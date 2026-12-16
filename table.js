const R = require('./public/rules')
const { deal, move, check, view } = require('./engine')
const { randomInt } = require('node:crypto')
const levels = ['Easy', 'Medium', 'Hard']
const phrases = [
  'Good luck!',
  'Nice move!',
  'Well played!',
  'One moment',
  'Rematch?',
  '👏',
  '😄',
  '🔥',
  '❤️',
  '😮',
]
const verbs = {
  meld: 'showed a meld',
  lay: 'played Sapaw',
  discard: 'discarded',
  take: 'took the discard',
  stock: 'drew a card',
  call: 'called a draw',
  fight: 'chose Fight',
  fold: 'folded',
  ready: 'is ready',
}
function options(o = {}) {
  const pick = (v, a) => (a.includes(v) ? v : a[0])
  return {
    title:
      typeof o.title === 'string' && /^[\p{L}\p{N} ._-]{1,28}$/u.test(o.title)
        ? o.title
        : 'Private table',
    seconds: pick(o.seconds, [0, 15, 30, 60, 90]),
    rounds: pick(o.rounds, [0, 1, 3, 5, 10]),
    target: pick(o.target, [0, 1, 2, 3, 5]),
    hints: o.hints !== false,
    chat: o.chat !== false,
    auto: !!o.auto,
    noCall: !!o.noCall,
    speed: pick(o.speed, [850, 350, 1500]),
  }
}
function bot(level, n) {
  check(levels.includes(level))
  return { name: ['Luna', 'Rico'][n - 1], bot: true, level, wins: 0, avatar: n }
}
function event(g, i, text, type) {
  g.feed = [...(g.feed || []), { i, text, type, seq: g.version + 1 }].slice(-12)
}
function clock(g) {
  const now = Date.now()
  g.due = 0
  if (g.phase === 'end') {
    const { rounds, target } = g.settings
    g.done = !!(
      (rounds && g.round >= rounds) ||
      (target && g.players.some((p) => p.wins >= target))
    )
    if (!g.done && g.settings.auto) g.due = now + 8000
  } else if (g.players[g.turn]?.bot && g.phase !== 'vote')
    g.due = now + Math.round(g.settings.speed * (0.8 + Math.random() * 0.4))
  else if (g.settings.seconds) g.due = now + 1000 * g.settings.seconds
}
function begin(g) {
  deal(g)
  clock(g)
}
function action(g, i, b) {
  check(!g.done, 'Match complete.')
  const turn = g.turn,
    phase = g.phase,
    round = g.round
  move(g, i, b)
  event(g, i, verbs[b.type], b.type)
  if (
    g.round !== round ||
    (phase === 'vote' && g.phase === 'end') ||
    (phase !== 'vote' && g.phase === 'vote') ||
    turn !== g.turn ||
    (phase !== 'end' && g.phase === 'end') ||
    (g.players[g.turn].bot && g.phase !== 'end')
  )
    clock(g)
}
// Deliberately accept only a seat's public view and visible discards.
function decide(v, pile) {
  const { hand: h, melds, discard, phase, me, players } = v
  const level = players[me].level,
    hard = level === 'Hard'
  const advice = R.hint(h, melds, discard, phase)
  const pick = (a) => a[randomInt(a.length)]
  const lose = (c) => ({ type: 'discard', cards: [c] })
  if (level === 'Easy')
    return phase === 'draw'
      ? Math.random() < 0.45
        ? { type: 'stock' }
        : advice
      : Math.random() < 0.55
        ? lose(pick(h))
        : advice
  const remaining = (a) => h.filter((c) => !a.includes(c))
  if (phase === 'draw') {
    if (hard && v.call && R.best(h).score <= (v.stock < 6 ? 10 : 5))
      return { type: 'call' }
    if (hard && advice.type === 'take') {
      const takes = R.combos([...h, discard]).filter((a) => a.includes(discard))
      const cost = (a) => R.best(remaining(a)).score
      return {
        type: 'take',
        cards: takes
          .sort((a, b) => cost(a) - cost(b))[0]
          .filter((c) => c !== discard),
      }
    }
    return advice
  }
  if (advice.type !== 'discard') return advice
  const related = (a, b) =>
    R.rank(a) === R.rank(b) || (R.suit(a) === R.suit(b) && Math.abs(a - b) <= 2)
  const seen = new Set([...pile, ...h, ...melds.flatMap((m) => m.cards)])
  const unknown = Array.from({ length: 52 }, (_, i) => i).filter(
    (c) => !seen.has(c),
  )
  const risk = (c) =>
    melds.some((m) => m.owner !== me && R.valid([...m.cards, c])) ? 10 : 0
  function cost(c) {
    const rest = remaining([c])
    let score =
      R.best(rest).score + rest.filter((x) => related(x, c)).length * 3
    if (hard) {
      // Average best next-turn deadwood after an unseen draw and discard.
      let total = 0
      for (const x of unknown) {
        const next = R.best([...rest, x])
        total += next.score - Math.max(0, ...next.loose.map(R.points))
      }
      score +=
        total / Math.max(1, unknown.length) +
        risk(c) +
        unknown.filter((x) => related(x, c)).length *
          (players[(me + 1) % 3].count < 5 ? 2 : 0.6)
    }
    return score
  }
  return lose(h.map((c) => [c, cost(c)]).sort((a, b) => a[1] - b[1])[0][0])
}
function advance(g) {
  if (!g.due || g.due > Date.now()) return false
  if (g.phase === 'end') {
    deal(g, g.result.win)
    clock(g)
  } else if (g.phase === 'vote') {
    g.votes.forEach((v, i) => {
      if (v === 'pending') action(g, i, { type: 'fold' })
    })
  } else if (g.players[g.turn].bot)
    action(g, g.turn, decide(view(g, g.turn), g.pile))
  else {
    const i = g.turn
    if (g.phase === 'draw') action(g, i, { type: 'stock' })
    if (g.phase === 'play')
      action(g, i, { type: 'discard', cards: [g.hands[i].at(-1)] })
  }
  return true
}
function command(g, i, b) {
  if (b.type === 'chat') {
    check(g.settings.chat && phrases.includes(b.text))
    check(
      Date.now() - (g.players[i].chatAt || 0) > 1200,
      'Please wait a moment.',
    )
    g.players[i].chatAt = Date.now()
    event(g, i, b.text, 'chat')
    return
  }
  if (g.phase === 'wait') {
    if (b.type === 'addBot') {
      check(i === 0 && g.players.length < 3)
      g.players.push(bot(b.level, g.players.length))
    } else if (b.type === 'removeBot') {
      check(i === 0 && g.players[b.seat]?.bot)
      g.players.splice(b.seat, 1)
    } else {
      check(b.type === 'confirm')
      g.players[i].confirmed = !g.players[i].confirmed
    }
    if (g.players.length === 3 && g.players.every((p) => p.bot || p.confirmed))
      begin(g)
  } else action(g, i, b)
}
module.exports = { options, bot, begin, advance, command, decide }
