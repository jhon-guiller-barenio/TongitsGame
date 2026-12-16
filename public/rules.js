const R = (() => {
  const rank = (c) => c % 13,
    suit = (c) => Math.floor(c / 13),
    points = (c) => Math.min(rank(c) + 1, 10)
  function valid(a) {
    if (a.length < 3 || new Set(a).size !== a.length) return false
    const b = [...a].sort((x, y) => x - y)
    return (
      b.every((x) => rank(x) === rank(b[0])) ||
      b.every((x, i) => suit(x) === suit(b[0]) && x === b[0] + i)
    )
  }
  function combos(a) {
    const out = []
    for (const c of a) {
      const set = a.filter((x) => rank(x) === rank(c))
      if (set[0] === c && set.length >= 3) {
        out.push(set)
        if (set.length === 4)
          for (const y of set) out.push(set.filter((x) => x !== y))
      }
      const run = [c]
      for (let x = c + 1; suit(x) === suit(c) && a.includes(x); x++) {
        run.push(x)
        if (run.length >= 3) out.push([...run])
      }
    }
    return out
  }
  function best(a) {
    const memo = new Map(),
      groups = combos(a)
    function solve(h) {
      const key = h.join()
      if (memo.has(key)) return memo.get(key)
      let res = {
        score: h.reduce((n, c) => n + points(c), 0),
        loose: h,
        groups: [],
      }
      for (const g of groups)
        if (g.every((c) => h.includes(c))) {
          const s = solve(h.filter((c) => !g.includes(c)))
          if (s.score < res.score) res = { ...s, groups: [g, ...s.groups] }
        }
      memo.set(key, res)
      return res
    }
    return solve(a)
  }
  function hint(h, m, d, phase) {
    if (phase === 'draw') {
      const take = d != null && combos([...h, d]).find((g) => g.includes(d))
      return take
        ? { type: 'take', cards: take.filter((c) => c !== d) }
        : { type: 'stock' }
    }
    const s = best(h)
    if (s.groups.length) return { type: 'meld', cards: s.groups[0] }
    for (const c of h) {
      const target = m.findIndex((g) => valid([...g.cards, c]))
      if (target >= 0) return { type: 'lay', cards: [c], target }
    }
    return {
      type: 'discard',
      cards: [h.slice().sort((x, y) => points(y) - points(x))[0]],
    }
  }
  return { rank, suit, points, valid, best, hint, combos }
})()
if (typeof module !== 'undefined') module.exports = R
