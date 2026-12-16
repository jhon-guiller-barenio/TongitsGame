const $ = (id) => document.getElementById(id),
  modal = document.querySelector('dialog')
const icon = (d) =>
  '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="' +
  d +
  '"/></svg>'
const paths = {
  help: 'M2 12a10 10 0 1 0 20 0 10 10 0 1 0-20 0 M9 9a3 3 0 1 1 4 3q-1 0-1 2 M12 17h.1',
  stats:
    'M7 3h10v6a5 5 0 0 1-10 0z M7 5H3q0 7 5 6M17 5h4q0 7-5 6M12 14v6M7 21h10',
  sound: 'M3 9h4l5-5v16l-5-5H3z M16 8q4 4 0 8 M19 5q7 7 0 14',
  restart: 'M10 4H4v16h6 M9 12h12 M16 7l5 5-5 5',
  sort: 'M3 6h18M3 12h13M3 18h8',
  hint: 'M9 18h6M10 21h4M9 15c0-3-4-3-4-7a7 7 0 0 1 14 0c0 4-4 4-4 7',
}
for (const k in paths)
  $(k).innerHTML =
    icon(paths[k]) +
    ({ help: '<span>How to play</span>', sort: 'Sort', hint: 'Hint' }[k] || '')
$('restart').ariaLabel = 'Leave room'
let g,
  selected = [],
  muted = false,
  busy = false,
  timer,
  ac,
  epoch = 0
let id = sessionStorage.tid
if (!id)
  id = sessionStorage.tid = Array.from(
    crypto.getRandomValues(new Uint8Array(24)),
    (n) => n.toString(16).padStart(2, '0'),
  ).join('')
function ding() {
  tone(640)
}
$('sound').onclick = () => {
  muted = !muted
  $('sound').innerHTML = icon(
    muted ? paths.sound.split(' M16')[0] + ' M16 9l6 6M16 15l6-6' : paths.sound,
  )
  ding()
}
function toast(t) {
  clearTimeout(timer)
  $('toast').textContent = t
  timer = setTimeout(() => ($('toast').textContent = ''), 3500)
}
function dialog(title, body, opts = { Close: () => {} }) {
  $('content').innerHTML = '<h2>' + title + '</h2>' + body
  for (const [label, fn] of Object.entries(opts)) {
    const b = document.createElement('button')
    b.textContent = label
    b.onclick = () => {
      modal.close()
      fn()
    }
    $('content').append(b)
  }
  modal.showModal()
  modal.scrollTop = 0
  document.querySelectorAll('[data-score]').forEach((el) => {
    if (reduced()) return
    const start = performance.now()
    function tick(t) {
      const f = Math.min(1, (t - start) / 450)
      el.textContent = Math.max(0, Math.round(f * Number(el.dataset.score)))
      if (f < 1) requestAnimationFrame(tick)
    }
    requestAnimationFrame(tick)
  })
}
$('help').onclick = () =>
  dialog(
    'How to play',
    '<p>Drag to reorder your hand, or focus a card and use the left and right arrows. Select a group to drag together. Drop onto Discard, Meld here or a highlighted meld. Use Sort to restore a layout.</p><b>Three players</b><p>Create a room and share the code with two friends. The dealer gets 13 cards and starts by discarding. Everyone else gets 12.</p><b>Draw and meld</b><p>Tap the stock, or select cards that complete a meld with the discard and tap the discard. Meld three or four of a kind, or at least three consecutive cards in one suit. Aces are low.</p><b>Sapaw</b><p>Select one card and tap a highlighted meld to extend it. End your turn by discarding one card.</p><b>Winning</b><p>Empty your hand or match every card to win Tongits. Before drawing, you can call a draw if you have an exposed meld and nobody added to yours since your last turn. Other exposed players can fight or fold.</p><p>Lowest unmatched total wins a showdown. Aces count 1, face cards 10. Players without exposed melds sit out unless nobody has one. Challengers win tied draws. When the stock runs out, ties favor the last player to act, then the previous player.</p>',
  )
function leave() {
  cancelDrag()
  busy = false
  epoch++
  sessionStorage.removeItem('room')
  g = null
  selected = []
  modal.close()
  home()
}
$('restart').onclick = () =>
  dialog(
    'Leave room?',
    'Your seat stays reserved. You can rejoin in this tab using code <b>' +
      g.code +
      '</b>.',
    { 'Leave room': leave, Cancel: () => {} },
  )
const sym = (c) => '♠♥♣♦'[R.suit(c)],
  rank = (c) => 'A 2 3 4 5 6 7 8 9 10 J Q K'.split(' ')[R.rank(c)],
  red = (c) => (R.suit(c) % 2 ? 'red' : '')
function face(c, tag = 'button', attr = '') {
  const corner = '<b>' + rank(c) + '<span>' + sym(c) + '</span></b>'
  return (
    '<' +
    tag +
    ' class="card suit' +
    R.suit(c) +
    ' ' +
    red(c) +
    (selected.includes(c) ? ' chosen' : '') +
    '" ' +
    attr +
    ' aria-label="' +
    rank(c) +
    sym(c) +
    '">' +
    corner +
    '<strong>' +
    sym(c) +
    '</strong>' +
    corner +
    '</' +
    tag +
    '>'
  )
}
function person(i) {
  const p = g.players[i],
    self = i === g.me
  const image =
    self && prefs.photo
      ? prefs.photo
      : 'avatar' + (self ? prefs.avatar : (p.avatar ?? i)) + '.svg'
  const label = self
    ? 'You' + (prefs.badge ? ' · ' + escapeText(prefs.badge) : '')
    : p.name
  const sub = self
    ? R.best(g.hand).score + ' pts · ' + selected.length + ' selected'
    : p.count + ' cards · ' + p.wins + ' W'
  return (
    '<div class="person ' +
    (g.turn === i ? 'active' : '') +
    '"><img class=portrait src="' +
    image +
    '" alt=""><div>' +
    label +
    '<small>' +
    sub +
    '</small>' +
    (self
      ? ''
      : '<small>' + (p.level || (!p.online ? 'Offline' : '')) + '</small>') +
    '</div></div>'
  )
}
function score() {
  return g.players
    .map(
      (p, i) =>
        '<div class=row><b>' +
        p.name +
        (i === g.me ? ' (you)' : '') +
        '</b><span>' +
        (g.result
          ? '<span data-score="' +
            g.result.scores[i] +
            '">' +
            g.result.scores[i] +
            '</span> pts · '
          : '') +
        p.wins +
        ' wins</span></div>',
    )
    .join('')
}
$('stats').onclick = () =>
  dialog('Scoreboard', score() + '<p>Room ' + g.code + '</p>')
function render() {
  if (!g) return
  document.body.className = g.phase === 'wait' ? 'home' : ''
  if (g.phase === 'wait') {
    waiting()
    return
  }
  $('lobby').innerHTML = ''
  const { me, players, phase, turn, hand, discard, stock, melds } = g
  const mine = me === turn,
    draw = mine && phase === 'draw',
    play = mine && phase === 'play',
    one = selected.length === 1
  const others = [(me + 1) % 3, (me + 2) % 3]
  $('round').textContent = 'Round ' + g.round
  $('talk').hidden = g.practice
  $('drop').hidden = !play
  $('drop').onclick = () =>
    R.valid(selected)
      ? send('meld', { cards: selected })
      : toast('Select a set or run first.')
  $('bots').innerHTML = others
    .map(
      (i) =>
        '<div class=seat>' +
        person(i) +
        '<div class=fan>' +
        Array.from(
          { length: players[i].count },
          (_, n) =>
            '<div class=back style="--i:' +
            (n - (players[i].count - 1) / 2) +
            '"></div>',
        ).join('') +
        '</div></div>',
    )
    .join('')
  $('me').innerHTML = person(me)
  $('piles').innerHTML =
    '<div><button aria-label="Draw from stock" class=back id=stock></button>Stock · ' +
    stock +
    '</div><div>' +
    (discard == null
      ? '<button disabled style="border:2px dashed #ffffff60;background:none" id=take></button>'
      : face(discard, 'button', 'id=take')) +
    'Discard</div>'
  $('stock').disabled = !draw
  $('stock').onclick = () => send('stock')
  $('take').disabled = !draw || discard == null
  $('take').onclick = () => {
    if (R.valid([...selected, discard]))
      return send('take', { cards: selected })
    const sets = R.combos([...hand, discard]).filter((a) => a.includes(discard))
    if (!sets.length) return toast('No matching meld. Draw from the stock.')
    selected = sets[0].filter((c) => c !== discard)
    render()
    toast('Tap the discard again to take it with these cards.')
  }
  document.querySelectorAll('.melds').forEach((el) => el.remove())
  let canLay = false
  for (const [n, i] of [...others, me].entries()) {
    const box = document.createElement('div')
    box.className = 'melds ' + ['', 'right', 'mine'][n]
    melds.forEach(({ owner, cards }, target) => {
      if (owner !== i) return
      const b = document.createElement('button')
      b.innerHTML = cards
        .slice()
        .sort((a, b) => a - b)
        .map(
          (c) => '<span class="' + red(c) + '">' + rank(c) + sym(c) + '</span>',
        )
        .join('')
      b.dataset.target = target
      b.disabled = !(play && one && R.valid([...cards, ...selected]))
      if (!b.disabled) canLay = true
      b.onclick = () => send('lay', { cards: selected, target })
      box.append(b)
    })
    document.querySelector('main').append(box)
  }
  $('message').innerHTML =
    phase === 'end'
      ? 'Round over'
      : phase === 'vote'
        ? 'Draw called by ' + players[turn].name
        : !mine
          ? players[turn].name +
            (players[turn].bot ? ' is thinking…' : '’s turn')
          : '<b>Your turn</b> ' +
            (draw
              ? 'Draw a card'
              : canLay
                ? 'Tap a meld to add your card'
                : one
                  ? 'Discard selected card'
                  : R.valid(selected)
                    ? 'Lay down your meld'
                    : 'Meld or discard a card')
  paintHand()
  $('hint').hidden = !prefs.hints || !g.settings.hints
  $('hint').disabled = !draw && !play
  $('actions').innerHTML = ''
  function act(label, enabled, fn, primary = false) {
    const b = document.createElement('button')
    b.textContent = label
    b.disabled = !enabled
    b.onclick = fn
    if (primary) b.className = 'primary'
    $('actions').append(b)
  }
  if (phase === 'end') {
    const { reason, win } = g.result
    if (g.done) {
      const best = Math.max(...players.map((p) => p.wins)),
        leaders = players.filter((p) => p.wins === best)
      act('Match results', true, () =>
        dialog(
          'Match complete',
          '<p>' +
            leaders.map((p) => p.name).join(' & ') +
            (leaders.length === 1 ? ' wins' : ' tied') +
            ' · ' +
            best +
            ' round wins</p>' +
            score(),
          { Home: leave, Close: () => {} },
        ),
      )
      act('Home', true, leave, true)
      if (!modal.open && sessionStorage.shown !== g.code + g.round) {
        sessionStorage.shown = g.code + g.round
        $('actions').firstChild.click()
      }
      return
    }
    const show = () =>
      dialog(
        (win === me ? 'You win' : players[win].name + ' wins') + '!',
        '<p>' + reason + '</p>' + score(),
        g.ready[me]
          ? { 'View table': () => {} }
          : { 'Next round': () => send('ready'), 'View table': () => {} },
      )
    act('Results', true, show)
    act(
      g.ready[me] ? 'Waiting…' : 'Next round',
      !g.ready[me],
      () => send('ready'),
      true,
    )
    if (
      !g.ready[me] &&
      !modal.open &&
      sessionStorage.shown !== g.code + g.round
    ) {
      sessionStorage.shown = g.code + g.round
      show()
    }
  } else if (phase === 'vote') {
    if (g.votes[me] === 'pending') {
      act('Fold', true, () => send('fold'))
      act('Fight', true, () => send('fight'), true)
    } else $('actions').textContent = 'Waiting for responses…'
  } else {
    if (g.call)
      act('Call draw', g.call, () =>
        dialog(
          'Call a draw?',
          'End the round and compare unmatched points with challengers?',
          { 'Call draw': () => send('call'), Cancel: () => {} },
        ),
      )
    if (play)
      act('Meld', play && R.valid(selected), () =>
        send('meld', { cards: selected }),
      )
    if (canLay)
      act('Sapaw', canLay, () => {
        const b = document.querySelectorAll('.melds button:enabled')
        if (b.length === 1) b[0].click()
        else toast('Tap the meld you want to extend.')
      })
    if (draw && discard != null) act('Take', true, () => $('take').click())
    if (draw || play)
      act(
        draw ? 'Draw' : 'Discard',
        draw || (play && one),
        () => (draw ? send('stock') : send('discard', { cards: selected })),
        true,
      )
  }
}
$('hint').onclick = () => {
  const h = R.hint(g.hand, g.melds, g.discard, g.phase)
  selected = h.cards || []
  render()
  toast(
    {
      stock: 'Draw from the stock.',
      take: 'Tap the discard to complete a meld.',
      meld: 'Tap Meld to play these cards.',
      lay: 'Tap Sapaw to extend a meld.',
      discard: 'Discard this card.',
    }[h.type],
  )
}
