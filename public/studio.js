const escapeText = (t) =>
  String(t)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('"', '&quot;')
const themes = {
  'Classic Emerald': '#10715c',
  'Midnight Blue': '#19436b',
  'Royal Burgundy': '#842842',
  'Carbon Black': '#34383e',
  'Purple Galaxy': '#513785',
  'Traditional Filipino': '#8b5329',
  'Minimalist Light': '#c4ded6',
  Custom: '',
}
const backs = {
  'Filipino sun': 'url(back.svg) center/100% 100%',
  'Classic red': '#912337',
  'Classic blue': '#204b90',
  'Royal gold': '#b38a3e',
  'Black luxury': '#171821',
  Geometric: 'repeating-linear-gradient(45deg,#322259 0 4px,#553978 4px 8px)',
  Minimalist: '#486b67',
  Custom: '',
}
const defaults = {
  theme: 'Classic Emerald',
  felt: '#0b6552',
  back: 'Filipino sun',
  face: 'Traditional',
  ink: '#162532',
  red: '#c33046',
  rankColor: '#191932',
  accent: '#ffd789',
  avatar: 0,
  frame: 'Gold',
  badge: '',
  size: 100,
  spacing: 100,
  curve: 40,
  speed: 1,
  volume: 35,
  music: 0,
  hints: true,
  auto: false,
  confirm: false,
  vibrate: false,
  particles: true,
  reduce: false,
  fan: true,
}
let prefs = { ...defaults, ...JSON.parse(localStorage.club || '{}') }
const reduced = () =>
  prefs.reduce || matchMedia('(prefers-reduced-motion: reduce)').matches
function style(p) {
  const b = document.body,
    s = b.style
  b.dataset.face = p.face
  b.dataset.theme = p.theme
  b.dataset.frame = p.frame
  b.dataset.motion = p.reduce ? 'off' : 'on'
  const back =
    p.back === 'Custom' && p.image
      ? 'url(' + p.image + ') center/cover'
      : backs[p.back] || backs['Filipino sun']
  for (const [k, v] of Object.entries({
    felt: themes[p.theme] || p.felt,
    back,
    ink: p.ink,
    red: p.red,
    rank: p.rankColor,
    accent: p.accent,
    scale: p.size / 100,
    space: p.spacing / 100,
    bend: p.fan ? p.curve / 100 : 0,
  }))
    s.setProperty('--' + k, v)
}
style(prefs)
function tone(freq, duration = 0.105, music = false) {
  if (muted || !window.AudioContext || !ac) return
  const gain = (music ? prefs.music : prefs.volume) / 1200
  if (!gain) return
  const o = ac.createOscillator(),
    v = ac.createGain()
  o.frequency.value = freq
  v.gain.setValueAtTime(gain, ac.currentTime)
  v.gain.exponentialRampToValueAtTime(0.0001, ac.currentTime + duration)
  o.connect(v).connect(ac.destination)
  o.start()
  o.stop(ac.currentTime + duration)
}
let beat = 0
setInterval(() => {
  if (!document.hidden && prefs.music)
    tone([196, 294, 392, 440, 330, 294, 247, 294][beat++ % 8], 1.9, true)
}, 850)
document.addEventListener(
  'pointerdown',
  (e) => {
    if (window.AudioContext) {
      ac ??= new AudioContext()
      if (ac.state === 'suspended') ac.resume()
    }
    if (e.target.closest('button')) tone(320, 0.05)
  },
  { capture: true },
)
const selectBox = (key, label, values, value) =>
  '<label>' +
  label +
  '<select id="' +
  key +
  '">' +
  values
    .map(
      (x) =>
        '<option ' + (x === value ? 'selected' : '') + '>' + x + '</option>',
    )
    .join('') +
  '</select></label>'
function customize(tab = 'Table') {
  let p = { ...prefs }
  const options = {
    Table: {
      theme: ['Table', ...Object.keys(themes)],
      felt: 'Custom felt',
      back: ['Card backs', ...Object.keys(backs)],
      image: 'Upload card back',
      face: [
        'Card faces',
        'Traditional',
        'Modern',
        'Large index',
        'Four-color',
        'High contrast',
        'Custom',
      ],
      ink: 'Black suits',
      red: 'Red suits',
      rankColor: 'Custom ranks',
    },
    Profile: {
      avatar: ['Avatar', 0, 1, 2],
      photo: 'Upload portrait',
      frame: [
        'Frame',
        'Gold',
        'Double',
        'Minimal',
        ...(JSON.parse(localStorage.results || '[]').some((r) => r.win)
          ? ['Champion']
          : []),
      ],
      accent: 'Player accent',
      badge: 'Badge',
    },
    Settings: {
      size: ['Card size', 80, 115, 1],
      spacing: ['Spacing', 65, 110, 1],
      curve: ['Curvature', 0, 100, 1],
      fan: 'Fan hand',
      speed: ['Animation speed', 0.5, 2, 0.25],
      volume: ['Effects', 0, 100, 1],
      music: ['Music', 0, 100, 1],
      hints: 'Show hints',
      auto: 'Group automatically',
      confirm: 'Confirm discard',
      vibrate: 'Vibration',
      particles: 'Celebrations',
      reduce: 'Reduce motion',
    },
  }
  let name = $('name')?.value || localStorage.playerName || ''
  function build() {
    const html = Object.keys(options)
      .map(
        (t) =>
          '<button data-tab="' +
          t +
          '" class="' +
          (tab === t ? 'on' : '') +
          '">' +
          t +
          '</button>',
      )
      .join('')
    const inputs = Object.entries(options[tab])
      .map(([k, label]) => {
        const v = p[k]
        if (Array.isArray(label)) {
          if (['avatar', 'frame', 'theme', 'back', 'face'].includes(k))
            return selectBox('opt' + k, label[0], label.slice(1), v)
          return (
            '<label>' +
            label[0] +
            '<input type=range id=opt' +
            k +
            ' min=' +
            label[1] +
            ' max=' +
            label[2] +
            ' step=' +
            label[3] +
            ' value=' +
            v +
            '></label>'
          )
        }
        const type = ['image', 'photo'].includes(k)
          ? 'file'
          : typeof v === 'boolean'
            ? 'checkbox'
            : k === 'badge'
              ? 'text'
              : 'color'
        return (
          '<label>' +
          label +
          '<input id=opt' +
          k +
          ' type=' +
          type +
          ' ' +
          (type === 'file'
            ? 'accept="image/png,image/jpeg,image/webp"'
            : type === 'checkbox'
              ? v
                ? 'checked'
                : ''
              : 'maxlength=10 value="' + escapeText(v) + '"') +
          '></label>'
        )
      })
      .join('')
    dialog(
      'Your club',
      '<div class=tabs>' +
        html +
        '</div><div class=preview><img class=portrait id=previewPic><div class=back></div>' +
        face(0, 'div') +
        face(23, 'div') +
        '</div><div class=fields>' +
        (tab === 'Profile'
          ? '<label>Name<input id=rename maxlength=14 value="' +
            escapeText(name) +
            '"></label>'
          : '') +
        inputs +
        '</div>' +
        (tab === 'Settings' && document.fullscreenEnabled
          ? '<button id=fullscreen>Toggle fullscreen</button>'
          : '') +
        '<div class=tabs><button id=reset>Reset</button><button id=cancel>Cancel</button><button class=primary id=apply>Apply</button></div>',
      {},
    )
    const preview = () => {
      style(p)
      $('previewPic').src = p.photo || 'avatar' + p.avatar + '.svg'
    }
    preview()
    document.querySelectorAll('[data-tab]').forEach(
      (b) =>
        (b.onclick = () => {
          tab = b.dataset.tab
          build()
        }),
    )
    if ($('fullscreen'))
      $('fullscreen').onclick = async () => {
        try {
          if (document.fullscreenElement) await document.exitFullscreen()
          else await document.documentElement.requestFullscreen()
        } catch {
          alert('Fullscreen is unavailable in this browser.')
        }
      }
    if ($('rename')) $('rename').oninput = (e) => (name = e.target.value)
    for (const k of Object.keys(options[tab]))
      $('opt' + k).oninput = async (e) => {
        const el = e.target
        if (el.type === 'file') {
          if (!el.files.length) return
          try {
            const img = await createImageBitmap(el.files[0])
            const canvas = document.createElement('canvas')
            canvas.width = 200
            canvas.height = k === 'photo' ? 200 : 280
            canvas
              .getContext('2d')
              .drawImage(img, 0, 0, canvas.width, canvas.height)
            img.close()
            p[k] = canvas.toDataURL('image/jpeg', 0.84)
            if (k === 'image') p.back = $('optback').value = 'Custom'
          } catch {
            alert('Choose a readable image.')
          }
        } else {
          p[k] =
            el.type === 'checkbox'
              ? el.checked
              : typeof defaults[k] === 'number'
                ? Number(el.value)
                : el.value
          if (k === 'avatar') delete p.photo
          if (k === 'felt') p.theme = $('opttheme').value = 'Custom'
          if (k === 'rankColor') p.face = $('optface').value = 'Custom'
        }
        preview()
      }
    $('cancel').onclick = () => {
      style(prefs)
      modal.close()
    }
    $('reset').onclick = () => {
      p = { ...defaults }
      build()
    }
    $('apply').onclick = () => {
      localStorage.club = JSON.stringify(p)
      prefs = p
      localStorage.playerName = name.trim()
      if ($('name')) $('name').value = name.trim()
      modal.close()
      if (g) render()
    }
  }
  build()
}
modal.oncancel = () => style(prefs)
$('prefs').onclick = () => customize('Settings')
function logRound() {
  const history = JSON.parse(localStorage.results || '[]')
  const key = g.code + '-' + g.round
  if (history.some((r) => r.key === key)) return
  const win = g.me === g.result.win
  history.unshift({
    key,
    win,
    reason: g.result.reason,
    points: g.result.scores[g.me],
    practice: g.practice,
    levels: g.players.filter((p) => p.bot).map((p) => p.level),
    date: new Date().toLocaleDateString(),
    ...g.counts,
  })
  localStorage.results = JSON.stringify(history)
  tone(win ? 880 : 180, 0.5)
  if (win && prefs.particles && !reduced())
    for (let i = 0; i < 30; i++) {
      const dot = document.createElement('i')
      dot.className = 'spark'
      dot.style.left = Math.random() * 100 + '%'
      document.body.append(dot)
      animate(
        dot,
        [
          { transform: 'translateY(0)' },
          { transform: 'translateY(105vh) rotate(490deg)' },
        ],
        1200 + Math.random() * 1300,
      ).onfinish = () => dot.remove()
    }
}
function statistics(practice = true) {
  const list = JSON.parse(localStorage.results || '[]').filter(
    (r) => !!r.practice === practice,
  )
  const wins = list.filter((r) => r.win),
    n = list.length
  let run = 0,
    best = 0
  for (const r of [...list].reverse()) {
    run = r.win ? run + 1 : 0
    best = Math.max(best, run)
  }
  const row = (k, v) => '<div class=row>' + k + '<b>' + v + '</b></div>'
  dialog(
    practice ? 'Practice' : 'Multiplayer',
    row('Rounds', n) +
      row('Wins / losses', wins.length + ' / ' + (n - wins.length)) +
      row('Win rate', n ? Math.round((100 * wins.length) / n) + '%' : '—') +
      row('Streak / best', run + ' / ' + best) +
      row('Lowest points', n ? Math.min(...list.map((r) => r.points)) : '—') +
      ['Tongits', 'Draw']
        .map((reason) =>
          row(reason + ' wins', wins.filter((r) => r.reason === reason).length),
        )
        .join('') +
      ['meld', 'lay']
        .map((k) =>
          row(
            k === 'meld' ? 'Melds' : 'Sapaw',
            list.reduce((s, r) => s + r[k], 0),
          ),
        )
        .join('') +
      ['Easy', 'Medium', 'Hard']
        .map((l) =>
          row(
            l + ' wins / rounds',
            wins.filter((r) => r.levels.includes(l)).length +
              ' / ' +
              list.filter((r) => r.levels.includes(l)).length,
          ),
        )
        .join('') +
      row(
        'Achievements',
        [
          wins.length ? 'First win' : '',
          best >= 3 ? 'Hot streak' : '',
          wins.some((r) => r.reason === 'Tongits') ? 'Tongits star' : '',
        ]
          .filter(Boolean)
          .join(' · ') || '—',
      ) +
      '<h3>Recent rounds</h3>' +
      list
        .slice(0, 12)
        .map((r) => row(r.date + ' · ' + r.reason, r.win ? 'Won' : 'Lost'))
        .join(''),
    {
      [practice ? 'Multiplayer' : 'Practice']: () => statistics(!practice),
      Close: () => {},
    },
  )
}
