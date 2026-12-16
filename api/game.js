const { check, deal, move, bots, view } = require('../engine')
const { randomInt } = require('node:crypto')
const memory = new Map()
const url = process.env.UPSTASH_REDIS_REST_URL || process.env.KV_REST_API_URL
const token =
  process.env.UPSTASH_REDIS_REST_TOKEN || process.env.KV_REST_API_TOKEN
async function redis(...command) {
  const res = await fetch(url, {
    method: 'POST',
    headers: {
      Authorization: 'Bearer ' + token,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(command),
  })
  const j = await res.json()
  if (!res.ok || j.error)
    throw Error('Room storage unavailable. Check Redis settings.')
  return j.result
}
async function load(key) {
  if (url) return JSON.parse(await redis('GET', key))
  const data = memory.get(key)
  return data && JSON.parse(data)
}
async function save(key, g) {
  const previous = g.version++,
    data = JSON.stringify(g)
  if (url) {
    const script =
      "local x=redis.call('GET',KEYS[1]); if (not x and ARGV[1]=='0') or (x and tostring(cjson.decode(x).version)==ARGV[1]) then redis.call('SET',KEYS[1],ARGV[2],'EX',21600); return 1 end; return 0"
    check(
      await redis('EVAL', script, '1', key, String(previous), data),
      'Room changed. Try again.',
    )
  } else {
    check(
      (JSON.parse(memory.get(key) || '{}').version || 0) === previous,
      'Room changed. Try again.',
    )
    memory.set(key, data)
  }
}
const T = require('../table')
const { scryptSync } = require('node:crypto')
module.exports = async function (req, res) {
  res.setHeader('Content-Type', 'application/json')
  res.setHeader('Cache-Control', 'no-store')
  try {
    check(
      req.method === 'POST' &&
        req.headers['content-type']?.startsWith('application/json'),
    )
    check(
      !process.env.VERCEL || (url && token),
      'Connect Upstash Redis to this Vercel project and redeploy.',
    )
    const b = req.body,
      { type, id } = b
    check(typeof id === 'string' && /^[a-f0-9]{48}$/.test(id))
    const fresh = ['create', 'practice'].includes(type)
    const code = fresh
      ? Array.from(
          { length: 6 },
          () => 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'[randomInt(32)],
        ).join('')
      : b.code
    check(
      typeof code === 'string' && /^[A-Z2-9]{6}$/.test(code),
      'Enter a six-character room code.',
    )
    const key = 'tongits:' + code
    const password = () => {
      check(
        typeof b.password === 'string' && b.password.length <= 64,
        'Enter the room password.',
      )
      return scryptSync(b.password, code, 32).toString('hex')
    }
    const g = fresh
      ? {
          version: 0,
          code,
          players: [],
          round: 0,
          phase: 'wait',
          practice: type === 'practice',
          settings: b.settings ? T.options(b.settings) : null,
          secret: b.password ? password() : null,
        }
      : await load(key)
    check(g, 'Room not found or expired.')
    let i = g.players.findIndex((p) => p.id === id)
    if (fresh || type === 'join') {
      if (i < 0) {
        check(g.phase === 'wait', 'This room is full.')
        check(!g.secret || password() === g.secret, 'Incorrect room password.')
        check(
          typeof b.name === 'string' &&
            /^[\p{L}\p{N} _.-]{1,14}$/u.test(b.name.trim()),
          'Use 1–14 letters, numbers, spaces or . - _',
        )
        i = g.players.length
        g.players.push({
          id,
          name: b.name.trim(),
          wins: 0,
          avatar: [0, 1, 2].includes(b.avatar) ? b.avatar : i,
          seen: Date.now(),
        })
        if (type === 'practice')
          g.players.push(
            T.bot(b.left || 'Medium', 1),
            T.bot(b.right || 'Medium', 2),
          )
        if (g.players.length === 3) {
          if (!g.settings) deal(g)
          else if (g.practice) T.begin(g)
        }
        await save(key, g)
      }
    } else {
      check(i >= 0, 'Seat unavailable.')
      const now = Date.now(),
        ping = !g.practice && now - g.players[i].seen > 8000
      if (ping) g.players[i].seen = now
      if (g.settings && T.advance(g)) {
        g.revision = g.version + 1
        await save(key, g)
      } else if (type !== 'poll') {
        check(
          (Number.isInteger(b.version) &&
            b.version >= (g.revision ?? g.version) &&
            b.version <= g.version) ||
            (g.phase === 'vote' &&
              ['fight', 'fold'].includes(type) &&
              g.round === b.round) ||
            (type === 'ready' && g.round === b.round) ||
            type === 'chat' ||
            (type === 'confirm' && g.phase === 'wait'),
          'Room changed. Try again.',
        )
        if (g.settings) T.command(g, i, b)
        else {
          move(g, i, b)
          bots(g)
        }
        if (type !== 'chat') g.revision = g.version + 1
        else g.revision ??= g.version
        await save(key, g)
      } else if (ping) {
        g.revision ??= g.version
        await save(key, g)
      }
    }
    res.end(JSON.stringify(view(g, i)))
  } catch (e) {
    res.statusCode = 400
    res.end(JSON.stringify({ error: e.message }))
  }
}
