const levels = ['Easy', 'Medium', 'Hard']
let nextPoll = 0,
  offset = 0,
  online = true,
  polling = false
function home() {
  document.body.className = 'home'
  $('lobby').innerHTML =
    '<div class=hero>' +
    [9, 23, 11, 51, 0]
      .map((c, i) => face(c, 'div', 'style="--j:' + (i - 2) + '"'))
      .join('') +
    '</div><h2>Tongits <em>Club</em></h2><p>Three seats · One Filipino classic</p><input id=name maxlength=14 placeholder="Display name" aria-label="Display name" autocomplete=nickname><button class=primary id=solo>Play with bots <span>→</span></button><div class=split><button id=private>Create room</button><button id=enter>Join room</button></div><div class=quick><button id=design>Customize</button><button id=profile>Profile</button><button id=records>Statistics</button></div>'
  $('name').value = localStorage.playerName || ''
  $('design').onclick = () => customize()
  $('profile').onclick = () => customize('Profile')
  $('records').onclick = () => statistics()
  $('solo').onclick = () => setup('practice')
  $('private').onclick = () => setup('create')
  $('enter').onclick = () => setup('join')
}
function setup(type, code = '') {
  const solo = type === 'practice',
    join = type === 'join'
  const select = (key, label, values, value) =>
    selectBox(key, label, values, value)
  const choice = (k, t, checked) =>
    '<label>' +
    t +
    '<input type=checkbox id=' +
    k +
    (checked ? ' checked' : '') +
    '></label>'
  const inputs = join
    ? '<label>Room code<input id=code maxlength=6></label>'
    : solo
      ? select('left', 'Luna · left', levels, 'Easy') +
        select('right', 'Rico · right', levels, 'Medium')
      : '<label>Room name<input id=title maxlength=28 placeholder="Private table"></label>'
  const settings =
    select('speed', 'Bot pace', ['Relaxed', 'Normal', 'Fast'], 'Normal') +
    select('seconds', 'Turn time (s)', ['Off', 15, 30, 60, 90]) +
    select('rounds', 'Rounds', ['Unlimited', 1, 3, 5, 10]) +
    select('target', 'Wins to finish', ['Off', 1, 2, 3, 5]) +
    choice('hints', 'Hints', true) +
    choice('noCall', 'Disable draw calls', false) +
    choice('auto', 'Auto rematch', false) +
    (!solo ? choice('chat', 'Quick chat', true) : '')
  dialog(
    join ? 'Join a room' : solo ? 'Practice table' : 'Private table',
    '<div class=fields><label>Display name<input id=player maxlength=14></label>' +
      inputs +
      (!solo
        ? '<label>Password<input type=password id=password placeholder="Optional" maxlength=64></label>'
        : '') +
      (!join ? settings : '') +
      '</div><p id=problem role=alert></p><button class=primary id=' +
      type +
      '>' +
      (join ? 'Join room' : solo ? 'Deal cards' : 'Create room') +
      '</button><button id=back>Back</button>',
    {},
  )
  $('player').value = $('name').value.trim() || 'Player'
  if (join) $('code').value = code
  $('back').onclick = () => modal.close()
  $(type).onclick = () => {
    const name = $('player').value.trim() || 'Player'
    localStorage.playerName = name
    const val = (k) => $(k)?.value
    const settings = join
      ? undefined
      : {
          title: val('title'),
          speed: { Relaxed: 1500, Normal: 850, Fast: 350 }[val('speed')],
          seconds: +val('seconds') || 0,
          rounds: +val('rounds') || 0,
          target: +val('target') || 0,
          hints: $('hints').checked,
          chat: $('chat')?.checked,
          noCall: $('noCall').checked,
          auto: $('auto').checked,
        }
    send(type, {
      name,
      avatar: prefs.avatar,
      password: val('password'),
      left: val('left'),
      right: val('right'),
      settings,
      code: val('code')?.trim().toUpperCase(),
    })
  }
}
function waiting() {
  const o = g.settings,
    p = g.players,
    host = g.me === 0,
    level = $('difficulty')?.value || 'Medium'
  $('lobby').innerHTML =
    '<h2>' +
    o.title +
    '</h2><div class=roomcode>' +
    g.code +
    '</div><div class=split><button id=copy>Copy code</button><button id=invite>Invite / QR</button></div><p class=rules>' +
    [
      o.seconds ? o.seconds + 's turns' : 'Untimed',
      o.rounds ? o.rounds + ' rounds' : 'Unlimited rounds',
      o.target ? 'First to ' + o.target : 'No win limit',
      o.noCall ? 'No calls' : 'Standard rules',
      'Hints ' + (o.hints ? 'on' : 'off'),
      'Chat ' + (o.chat ? 'on' : 'off'),
      o.auto ? 'Auto rematch' : 'Vote to replay',
      'Bot pace ' + o.speed + ' ms',
    ].join(' · ') +
    '</p>' +
    [0, 1, 2]
      .map(
        (i) =>
          '<div class=row>' +
          (p[i]?.name || 'Empty seat') +
          (i === g.me ? ' (you)' : '') +
          '<small>' +
          (p[i]?.bot
            ? p[i].level +
              (host ? ' <button data-remove="' + i + '">Remove</button>' : '')
            : !p[i]
              ? 'Open'
              : !p[i].online
                ? 'Offline'
                : p[i].confirmed
                  ? 'Ready'
                  : 'Choosing') +
          '</small></div>',
      )
      .join('') +
    (host && p.length < 3
      ? '<div class=split>' +
        selectBox('difficulty', 'Bot', levels, level) +
        '<button id=add>Add bot</button></div>'
      : '') +
    '<button id=ready class=primary>' +
    (p[g.me].confirmed ? 'Cancel ready' : 'Ready to play') +
    '</button><button id=exit>Leave room</button>'
  $('exit').onclick = leave
  $('ready').onclick = () => send('confirm')
  if ($('add'))
    $('add').onclick = () => send('addBot', { level: $('difficulty').value })
  document
    .querySelectorAll('[data-remove]')
    .forEach(
      (b) => (b.onclick = () => send('removeBot', { seat: +b.dataset.remove })),
    )
  $('copy').onclick = () => copy(g.code)
  $('invite').onclick = () => {
    const url = location.origin + '/?room=' + g.code
    const qr = qrcode(0, 'M')
    qr.addData(url)
    qr.make()
    dialog(
      'Invite friends',
      '<div class=qr>' +
        qr.createSvgTag(4, 12) +
        '</div><p>' +
        escapeText(url) +
        '</p><small>Use a LAN address or a public site for other devices.</small>',
      { 'Copy link': () => copy(url), Close: () => {} },
    )
  }
}
async function copy(text) {
  try {
    await navigator.clipboard.writeText(text)
    toast('Copied')
  } catch {
    prompt('Copy this invitation', text)
  }
}
$('talk').onclick = () => {
  const chat = [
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
  dialog(
    'Table activity',
    g.feed
      .slice(-8)
      .map((e) => '<p>' + g.players[e.i].name + ' · ' + e.text + '</p>')
      .join('') +
      (g.settings.chat
        ? '<div class=quick>' +
          chat.map((t) => '<button>' + t + '</button>').join('') +
          '</div>'
        : '<p>Chat disabled</p>'),
  )
  document.querySelectorAll('#content .quick button').forEach(
    (b) =>
      (b.onclick = () => {
        modal.close()
        send('chat', { text: b.textContent })
      }),
  )
}
function report(text) {
  if (modal.open && $('problem')) $('problem').textContent = text
  else toast(text)
  tone(150)
}
async function send(type, extra = {}) {
  const poll = type === 'poll'
  if (busy || (poll && polling)) return
  if (type === 'discard' && prefs.confirm && !extra.ok)
    return dialog(
      'Discard ' + rank(extra.cards[0]) + sym(extra.cards[0]) + '?',
      'This ends your turn.',
      { Discard: () => send(type, { ...extra, ok: true }), Cancel: () => {} },
    )
  const start = epoch
  if (poll) polling = true
  else busy = true
  try {
    const res = await fetch('/api/game', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        type,
        id,
        version: g?.version,
        round: g?.round,
        code: g?.code || sessionStorage.room,
        ...extra,
      }),
      signal: AbortSignal.timeout(9000),
    })
    const data = await res.json()
    if (start !== epoch) return
    if (data.error) {
      if (poll && /expired|Seat unavailable/.test(data.error)) leave()
      if (!poll || !data.error.includes('changed')) report(data.error)
      return
    }
    online = true
    offset = data.now - Date.now()
    if (poll && (drag || busy)) return
    if (g && g.code === data.code && g.version >= data.version) return
    const prev = g,
      round = !g || data.round !== g.round,
      ev = data.feed.at(-1)
    if (!g || round || (data.phase === 'end' && g.phase !== 'end')) {
      style(prefs)
      modal.close()
    }
    let from
    if (prev && ev && !round && ev.seq > prev.version) {
      const own = ev.i === prev.me
      const origin =
        ev.type === 'stock'
          ? $('stock')
          : ev.type === 'take'
            ? $('take')
            : own
              ? document.querySelector(
                  '#hand [data-c="' + extra.cards?.[0] + '"]',
                )
              : $('bots').children[ev.i === (prev.me + 1) % 3 ? 0 : 1]
      if (origin) from = rect(origin)
    }
    if (!poll) cancelDrag()
    sessionStorage.room = data.code
    g = data
    if (!g.settings) g.settings = { hints: true, chat: false }
    selected =
      round || (!poll && type !== 'chat')
        ? []
        : selected.filter((c) => g.hand?.includes(c))
    if (ev && ev.seq > (prev?.version || 0) && ev.type === 'chat')
      toast(g.players[ev.i].name + ' · ' + ev.text)
    if (
      prev &&
      !round &&
      g.phase !== 'wait' &&
      prev.phase === g.phase &&
      prev.turn === g.turn &&
      prev.feed.at(-1)?.seq === ev?.seq &&
      g.phase !== 'vote' &&
      g.phase !== 'end' &&
      prev.players.every((p, i) => p.online === g.players[i].online)
    )
      return
    if (g.phase === 'end' && prev?.phase !== 'end') logRound()
    render()
    if (g.phase === 'wait') return
    if (round) {
      for (let i = 0; i < 10; i++)
        setTimeout(() => tone(230 + i * 22, 0.07), 65 * i)
    }
    if (ev && ev.seq > (prev?.version || 0) && ev.type !== 'chat') {
      tone(
        { lay: 720, meld: 800, take: 540, stock: 410, discard: 300 }[ev.type] ||
          500,
      )
      const dest =
        ev.type === 'discard'
          ? $('take')
          : ev.type === 'stock'
            ? ev.i === g.me
              ? null
              : $('bots').children[ev.i === (g.me + 1) % 3 ? 0 : 1]
            : document.querySelector(
                '[data-target="' +
                  (ev.type === 'lay'
                    ? (extra.target ??
                      g.melds.findIndex(
                        (m, i) =>
                          m.cards.length !== prev?.melds[i]?.cards.length,
                      ))
                    : g.melds.length - 1) +
                  '"]',
              )
      if (
        from &&
        dest &&
        ['discard', 'take', 'stock', 'lay', 'meld'].includes(ev.type) &&
        !reduced()
      ) {
        const end = rect(dest),
          fly = document.createElement('div')
        fly.className = 'back flying'
        fly.style.left = from.x + from.width / 2 + 'px'
        fly.style.top = from.y + from.height / 2 + 'px'
        document.body.append(fly)
        animate(
          fly,
          [
            { transform: 'translate(-50%,-50%) rotate(-10deg)' },
            {
              transform:
                'translate(' +
                (end.x + end.width / 2 - from.x - from.width / 2 - 24) +
                'px,' +
                (end.y + end.height / 2 - from.y - from.height / 2 - 34) +
                'px) rotateY(90deg)',
            },
          ],
          230,
        ).onfinish = () => fly.remove()
      }
      if (prefs.vibrate && ev.i === g.me) navigator.vibrate?.(18)
      animate(dest, [
        { transform: 'translateY(-22px) rotateY(65deg)' },
        { transform: 'none' },
      ])
      if (ev.i !== g.me)
        animate($('bots').children[ev.i === (g.me + 1) % 3 ? 0 : 1], [
          { translate: '0 6px' },
          { translate: '0 0' },
        ])
    }
    if (g.turn === g.me && prev?.turn !== g.turn) {
      ding()
      if (prefs.vibrate) navigator.vibrate?.(45)
    }
  } catch (e) {
    online = false
    report('Connection interrupted. Retrying…')
    console.warn(e)
  } finally {
    if (poll) polling = false
    else if (start === epoch) busy = false
  }
}
home()
const inviteCode = new URLSearchParams(location.search).get('room')
if (inviteCode && inviteCode !== sessionStorage.room) {
  setup('join', inviteCode)
  history.replaceState({}, '', '/')
} else if (sessionStorage.room) send('poll')
setInterval(() => {
  if (!g || document.hidden) return
  const ms = g.due - Date.now() - offset
  $('linkstate').textContent =
    (!online ? 'Reconnecting' : g.practice ? 'Practice' : '● Online') +
    (g.due && !g.players[g.turn]?.bot
      ? ' · ' + Math.max(0, Math.ceil(ms / 1000)) + 's'
      : '')
  if (busy || drag || polling || Date.now() < nextPoll) return
  if (g.practice && online && (!g.due || ms > 0)) return
  nextPoll = Date.now() + (online ? (g.due && ms <= 0 ? 220 : 1100) : 2400)
  send('poll')
}, 120)
window.addEventListener('online', () => {
  if (g) send('poll')
})
