// Local presentation order never replaces the server hand.
const tray = $('hand'),
  rect = (e) => e.getBoundingClientRect()
let drag = null,
  layout = {},
  ignoreClick = 0
const cardNodes = () => Array.from(tray.children)
function animate(el, frames, ms = 250, delay = 0) {
  if (el && !reduced())
    return el.animate(frames, {
      duration: ms / prefs.speed,
      delay: delay / prefs.speed,
      easing: 'cubic-bezier(.2,.85,.3,1.08)',
      fill: 'backwards',
    })
}
function arranged(hand, mode) {
  const a = hand.slice()
  if (mode === 'Groups') {
    const s = R.best(a)
    return [...s.groups.flat(), ...s.loose]
  }
  return a.sort((x, y) =>
    mode === 'Rank' ? R.rank(x) - R.rank(y) || x - y : x - y,
  )
}
function reconcile(order) {
  return [
    ...order.filter((c) => g.hand.includes(c)),
    ...g.hand.filter((c) => !order.includes(c)),
  ]
}
function paintHand() {
  const key = 'hand:' + g.code + ':' + g.round + ':' + g.me
  const fresh = layout.key !== key
  if (fresh) {
    tray.replaceChildren()
    layout = JSON.parse(sessionStorage[key] || 'null') || {
      key,
      mode: prefs.auto ? 'Groups' : 'Manual',
      order: arranged(g.hand, 'Suit'),
    }
  }
  const a = (layout.order =
    layout.mode === 'Manual'
      ? reconcile(layout.order)
      : arranged(g.hand, layout.mode))
  sessionStorage[key] = JSON.stringify(layout)
  const nodes = new Map(cardNodes().map((b) => [+b.dataset.c, b]))
  const old = new Map(cardNodes().map((b) => [b, rect(b)]))
  for (const [c, b] of nodes) if (!a.includes(c)) b.remove()
  tray.style.setProperty('--gap', Math.max(1, a.length - 1))
  a.forEach((c, i) => {
    let b = nodes.get(c)
    if (!b) {
      tray.insertAdjacentHTML(
        'beforeend',
        face(c, 'button', 'data-c="' + c + '"'),
      )
      b = tray.lastChild
    }
    if (tray.children[i] !== b) tray.insertBefore(b, tray.children[i])
    b.style.setProperty('--pos', i - (a.length - 1) / 2)
    b.classList.toggle('chosen', selected.includes(c))
    b.setAttribute('aria-pressed', selected.includes(c))
  })
  const pile = rect($('stock'))
  cardNodes().forEach((b, i) => {
    const p = old.get(b) || pile,
      n = rect(b)
    if (Math.abs(p.x - n.x) > 2 || Math.abs(p.y - n.y) > 2)
      animate(
        b,
        [
          {
            transform:
              'translate3d(' +
              (p.x - n.x) +
              'px,' +
              (p.y - n.y) +
              'px,0) rotateY(' +
              (old.has(b) ? 0 : 85) +
              'deg)',
          },
          { transform: 'none' },
        ],
        280,
        fresh ? 65 * i : 0,
      )
  })
  if (fresh)
    animate(
      $('stock'),
      [
        { transform: 'rotate(-10deg)' },
        { transform: 'rotate(8deg)' },
        { transform: 'none' },
      ],
      320,
    )
}
function changeOrder(order, mode = 'Manual') {
  layout.previous = layout.order.slice()
  layout.order = order
  layout.mode = mode
  paintHand()
  tone(400)
}
$('sort').onclick = () =>
  dialog(
    'Arrange hand',
    '<p>Current order · ' + layout.mode + '</p>',
    Object.fromEntries(
      ['Rank', 'Suit', 'Groups', 'Manual', 'Restore previous', 'Cancel'].map(
        (m) => [
          m,
          () => {
            if (m === 'Cancel') return
            if (m === 'Restore previous')
              return layout.previous
                ? changeOrder(reconcile(layout.previous))
                : toast('No previous order yet.')
            changeOrder(layout.order, m)
          },
        ],
      ),
    ),
  )
tray.onclick = (e) => {
  const b = e.target.closest('[data-c]')
  if (!b || (e.detail && performance.now() < ignoreClick)) return
  const c = +b.dataset.c
  selected = selected.includes(c)
    ? selected.filter((x) => x !== c)
    : [...selected, c]
  tone(470 + selected.length * 32)
  render()
}
tray.onkeydown = (e) => {
  if (!['ArrowLeft', 'ArrowRight'].includes(e.key)) return
  e.preventDefault()
  const a = layout.order.slice(),
    i = a.indexOf(+e.target.dataset.c),
    j = i + (e.key === 'ArrowLeft' ? -1 : 1)
  if (i < 0 || j < 0 || j >= a.length) return
  ;[a[i], a[j]] = [a[j], a[i]]
  changeOrder(a)
  e.target.focus()
}
tray.onpointerdown = (e) => {
  const b = e.target.closest('[data-c]')
  if (!b || drag || e.button !== 0 || !e.isPrimary) return
  const c = +b.dataset.c
  drag = {
    b,
    id: e.pointerId,
    x: e.clientX,
    y: e.clientY,
    cards: selected.includes(c)
      ? layout.order.filter((x) => selected.includes(x))
      : [c],
  }
  b.setPointerCapture(e.pointerId)
}
function lift(d) {
  const start = rect(d.b)
  d.ghost = document.createElement('div')
  d.ghost.className = 'ghost'
  d.dx = start.x - d.x
  d.dy = start.y - d.y
  d.boxes = cardNodes().map((b) => ({ b, c: +b.dataset.c, r: rect(b) }))
  for (const { b, c, r } of d.boxes)
    if (d.cards.includes(c)) {
      const clone = b.cloneNode(true)
      clone.style.cssText =
        'width:' +
        r.width +
        'px;height:' +
        r.height +
        'px;left:' +
        d.ghost.children.length * 19 +
        'px'
      d.ghost.append(clone)
      b.classList.add('lift')
    }
  document.body.append(d.ghost)
  if (g.phase === 'play' && g.turn === g.me) {
    if (d.cards.length === 1) {
      $('take').classList.add('valid')
      document.querySelectorAll('[data-target]').forEach((el) => {
        if (R.valid([...g.melds[el.dataset.target].cards, ...d.cards]))
          el.classList.add('valid')
      })
    }
    if (R.valid(d.cards)) $('drop').classList.add('valid')
  }
}
function track(d, x, y) {
  const angle = Math.max(-9, Math.min(9, (x - (d.last ?? d.x)) * 0.45))
  d.last = x
  d.ghost.style.transform =
    'translate3d(' +
    (x + d.dx) +
    'px,' +
    (y + d.dy) +
    'px,0) rotate(' +
    angle +
    'deg)'
  const el = document.elementFromPoint(x, y)
  d.zone = el?.closest('.valid')
  document.querySelector('.aim')?.classList.remove('aim')
  d.zone?.classList.add('aim')
  d.index = null
  if (el?.closest('#hand')) {
    const available = d.boxes.filter((o) => !d.cards.includes(o.c))
    let nearest = Infinity
    available.forEach(({ r }, i) => {
      const dist = Math.hypot(x - r.x - r.width * 0.35, y - r.y - r.height / 2)
      if (dist < nearest) {
        nearest = dist
        d.index = i + Number(x > r.x + r.width * 0.35)
      }
    })
  }
  let n = 0
  for (const { b, c } of d.boxes)
    if (!d.cards.includes(c))
      b.style.transform =
        d.index == null ? '' : 'translateX(' + (n++ < d.index ? -7 : 7) + 'px)'
}
tray.onpointermove = (e) => {
  const d = drag
  if (!d || d.id !== e.pointerId) return
  if (!d.ghost && Math.hypot(e.clientX - d.x, e.clientY - d.y) < 7) return
  if (!d.ghost) lift(d)
  cancelAnimationFrame(d.frame)
  d.frame = requestAnimationFrame(() => track(d, e.clientX, e.clientY))
}
function cancelDrag(back = false) {
  const d = drag
  drag = null
  if (!d?.ghost) return
  cancelAnimationFrame(d.frame)
  ignoreClick = performance.now() + 240
  if (back && !reduced()) {
    const r = rect(d.b),
      p = rect(d.ghost)
    animate(
      d.ghost,
      [
        { translate: '0 0' },
        { translate: r.x - p.x + 'px ' + (r.y - p.y) + 'px', opacity: 0.2 },
      ],
      190,
    ).onfinish = () => d.ghost.remove()
  } else d.ghost.remove()
  cardNodes().forEach((b) => {
    b.classList.remove('lift')
    b.style.transform = ''
  })
  document
    .querySelectorAll('.valid')
    .forEach((b) => b.classList.remove('valid', 'aim'))
}
tray.onpointerup = (e) => {
  const d = drag
  if (!d || d.id !== e.pointerId) return
  if (!d.ghost) return cancelDrag()
  track(d, e.clientX, e.clientY)
  const { cards, zone, index } = d
  cancelDrag(!zone && index == null)
  if (zone)
    return send(
      zone.id === 'take' ? 'discard' : zone.id === 'drop' ? 'meld' : 'lay',
      { cards, target: Number(zone.dataset.target) },
    )
  if (index != null) {
    const order = layout.order.filter((c) => !cards.includes(c))
    order.splice(index, 0, ...cards)
    changeOrder(order)
  } else tone(160)
}
tray.onpointercancel = tray.onlostpointercapture = () => cancelDrag(true)
window.addEventListener('resize', () => cancelDrag())
