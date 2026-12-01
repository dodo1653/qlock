// qlock site: reveals, the live ladder (index.json + balances from Solana), the solver peek card, the in-browser warm-up
// solvers and claim, the code tabs, the bounty calculator and the board of claimed rungs.
(() => {
  const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)]
  const P = window.Qlock, C = window.QLOCK || {}
  const sol = (l) => (l / 1e9).toLocaleString(undefined, { maximumFractionDigits: l >= 1e10 ? 1 : 3 }) + ' SOL'
  const short = (a) => a.slice(0, 4) + '…' + a.slice(-4)
  const TRACK = { lattice: 'Lattice', rsa: 'Factoring', ecdlp: 'Elliptic curve' }
  const what = (p) => p.track === 'rsa' ? `Factor a ${p.bits}-bit N` : p.track === 'ecdlp' ? `Find a ${p.bits}-bit x on secp256k1` : `Recover s, n = ${p.n}`

  // ---------------------------------------------------------------- motion (Soldify's kit, same timings)
  const RM = matchMedia('(prefers-reduced-motion: reduce)').matches, H = document.documentElement
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
  const EASE = 'cubic-bezier(.16,1,.3,1)', out3 = (t) => 1 - Math.pow(1 - t, 3)
  const tween = (ms, fn, e = out3) => new Promise((res) => { const t0 = performance.now(); const f = (now) => { const t = Math.min(1, (now - t0) / ms); fn(e(t)); t < 1 ? requestAnimationFrame(f) : res() }; requestAnimationFrame(f) })
  const seen = (el, cb, o = { threshold: 0.15 }) => new IntersectionObserver(([e]) => cb(e.isIntersecting), o).observe(el)
  const once = (el, cb, o) => { let d = false; seen(el, (v) => { if (v && !d) { d = true; cb() } }, o) }
  const loop = (el, step) => { if (RM || !el) return; let on = false, busy = false; seen(el, async (v) => { on = v; if (!v || busy) return; busy = true; while (on) await step(); busy = false }) }
  const roll = (el, txt) => { el.textContent = txt; if (!RM) el.animate([{ transform: 'translateY(70%)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 520, easing: EASE }) }
  
  // split the hero headline into words and the giant wordmark into letters
  const splitWords = (root) => { let wi = 0; const walk = (node) => [...node.childNodes].forEach((n) => {
    if (n.nodeType === 3) { const frag = document.createDocumentFragment(); n.textContent.split(/(\s+)/).forEach((part) => { if (!part) return; if (/^\s+$/.test(part)) { frag.appendChild(document.createTextNode(part)); return } const s = document.createElement('span'); s.className = 'w'; s.style.setProperty('--i', wi++); s.textContent = part; frag.appendChild(s) }); n.replaceWith(frag) }
    else if (n.nodeType === 1 && n.tagName !== 'BR') walk(n) }); walk(root) }
  const h1 = document.querySelector('.hero h1'); if (h1) splitWords(h1)
  const gw = document.querySelector('.giant span'); if (gw) gw.innerHTML = [...gw.textContent].map((c, i) => `<i style="--i:${i}">${c}</i>`).join('')
  
  // intro once the fonts are in
  const go = () => requestAnimationFrame(() => requestAnimationFrame(() => H.classList.add('go')))
  RM ? H.classList.add('go') : Promise.race([document.fonts ? document.fonts.ready : 0, sleep(900)]).then(go)
  
  // scroll reveals, staggered 80ms in reading order
  const items = [...document.querySelectorAll('.rv, .giant')]
  if (RM || !('IntersectionObserver' in window)) items.forEach((e) => e.classList.add('in'))
  else {
    const rio = new IntersectionObserver((ents) => {
      ents.filter((e) => e.isIntersecting).sort((a, b) => (a.target.compareDocumentPosition(b.target) & 4 ? -1 : 1)).forEach((e, k) => {
        const el = e.target, d = k * 80; el.style.transitionDelay = d + 'ms'; el.classList.add('in'); rio.unobserve(el); setTimeout(() => (el.style.transitionDelay = ''), d + 1300)
      })
    }, { rootMargin: '0px 0px -8% 0px', threshold: 0.08 })
    items.forEach((e) => rio.observe(e))
  }
  
  // smooth scroll (Lenis, lerp .1), the photo lags, the copy lifts and fades, parallax photos, sticky nav after the hero
  const heroEl = document.querySelector('.hero'), sky = document.querySelector('.sky'), copy = document.querySelector('.hero-copy'), snav = document.querySelector('.snav')
  const pars = [...document.querySelectorAll('.cta .bg')]
  let lenis = null
  if (!RM && window.Lenis && !matchMedia('(pointer: coarse)').matches) lenis = new Lenis({ lerp: 0.1 })
  let lastY = -1
  const frame = () => {
    const y = scrollY; if (y === lastY) return; lastY = y
    const hh = heroEl ? heroEl.offsetHeight : 600
    if (!RM && heroEl && y < hh + 60) {
      const p = Math.min(1, y / hh)
      if (sky) sky.style.transform = `translate3d(0,${(y * 0.14).toFixed(1)}px,0)`
      if (copy) { copy.style.transform = `translate3d(0,${(-y * 0.1).toFixed(1)}px,0)`; copy.style.opacity = Math.max(0, 1 - p * 1.3).toFixed(3) }
    }
    if (!RM) for (const el of pars) { const r = el.parentElement.getBoundingClientRect(); if (r.bottom < -100 || r.top > innerHeight + 100) continue; el.style.transform = `translate3d(0,${((r.top + r.height / 2 - innerHeight / 2) / innerHeight * -70).toFixed(1)}px,0)` }
    if (snav) snav.classList.toggle('on', y > hh - 140)
  }
  const tick = (t) => { if (lenis) lenis.raf(t); frame(); requestAnimationFrame(tick) }
  requestAnimationFrame(tick)
  document.querySelectorAll('a[href^="#"]').forEach((a) => a.addEventListener('click', (e) => {
    const id = a.getAttribute('href'); e.preventDefault()
    const t = id === '#' ? 0 : document.querySelector(id); if (t === null) return
    const y = t === 0 ? 0 : Math.max(0, t.getBoundingClientRect().top + scrollY - 84)
    lenis ? lenis.scrollTo(y, { duration: 1.4, force: true }) : scrollTo({ top: y, behavior: 'smooth' })
  }))
  
  // numbers count up when they come into view
  document.querySelectorAll('.stats b, [data-count]').forEach((el) => {
    const m = el.textContent.trim().match(/^([^\d]*)([\d,.]+)(.*)$/); if (!m || RM) return
    const [, pre, num, suf] = m, to = parseFloat(num.replace(/,/g, '')), fmt = (v) => pre + Math.round(v).toLocaleString('en-US') + suf
    el.textContent = fmt(0); once(el, () => tween(1600, (t) => (el.textContent = fmt(to * t))), { threshold: 0.6 })
  })
  

  // CA strip
  if (C.CA) { $('#ca').textContent = C.CA; const b = $('#caCopy'); b.hidden = false; b.onclick = async () => { try { await navigator.clipboard.writeText(C.CA); b.textContent = 'Copied'; setTimeout(() => (b.textContent = 'Copy'), 1400) } catch {} }; const buy = $('#buy'); buy.textContent = "Buy $QLOCK"; buy.href = `https://jup.ag/swap/SOL-${C.CA}`; buy.target = "_blank" }

  // ---------------------------------------------------------------- the ladder
  let LADDER = [], BAL = {}, SOLVED = {}, filter = 'all', selected = 'rsa-64'
  const status = (p) => SOLVED[p.id] ? ['done', 'Solved'] : (BAL[p.id] || 0) > 5000 ? ['open', 'Open'] : ['empty', 'Funding soon']
  function draw() {
    const list = LADDER.filter((p) => filter === 'all' || p.track === filter)
    $('#rows').innerHTML = list.map((p) => { const [k, t] = status(p); return `<div class="row ${p.id === selected ? 'sel' : ''}" data-id="${p.id}"><span class="lv">R${p.level}</span><span class="nm"><b>${p.id}</b><span>${TRACK[p.track]} · ${what(p)}</span></span><span class="bt">${BAL[p.id] ? sol(BAL[p.id]) : '—'}</span><span class="wl">${short(p.wallet)}</span><span class="st ${k}">${t}</span></div>` }).join('')
    $$('#rows .row').forEach((r) => (r.onclick = () => { selected = r.dataset.id; draw(); peek(selected) }))
    const total = Object.values(BAL).reduce((a, b) => a + b, 0), solved = Object.keys(SOLVED)
    $('#kTotal').textContent = total ? sol(total) : 'Funding soon'; $('#kSolved').textContent = solved.length; $('#cSolved').textContent = solved.length
    const top = LADDER.filter((p) => SOLVED[p.id]).sort((a, b) => b.level - a.level)[0]; $('#kTop').textContent = top ? top.id : 'None yet'
  }
  $$('.side a[data-t]').forEach((a) => (a.onclick = () => { $$('.side a[data-t]').forEach((x) => x.classList.toggle('on', x === a)); filter = a.dataset.t; draw() }))

  async function peek(id) {
    const p = await P.puzzle(id)
    $('#pkTrack').textContent = TRACK[p.track]; $('#pkId').textContent = p.id
    $('#pkAsk').textContent = p.track === 'rsa' ? 'Find p, the smaller prime factor of' : p.track === 'ecdlp' ? `Find x, ${p.bits} bits, so that x · G =` : `Find s (${p.n} numbers mod 3329) so that b − A·s is small. b =`
    $('#pkNum').textContent = p.track === 'rsa' ? p.N : p.track === 'ecdlp' ? p.Q : p.b.join(', ')
    $('#pkIn').value = ''; $('#pkIn').placeholder = p.track === 'rsa' ? 'p =' : p.track === 'ecdlp' ? 'x =' : 's = 12, 3327, 0, …'
    const r = $('#pkRes'); r.className = 'res'; r.innerHTML = `The right answer opens <span class="mono">${short(p.wallet)}</span>`
  }
  $('#pkGo').onclick = async () => {
    const v = $('#pkIn').value.trim(), r = $('#pkRes'); if (!v) return
    const t = await P.test(selected, v); r.className = 'res ' + (t.ok ? 'ok' : 'bad')
    r.innerHTML = t.ok ? `Right. This answer opens <span class="mono">${short(t.address)}</span>. Claim it in Try it below.` : t.why
  }

  async function load() {
    try {
      const idx = await P.ladder(); LADDER = idx.puzzles; $('#cAll').textContent = LADDER.length; draw(); peek(selected)
      BAL = await P.balances(); draw()
      for (const p of LADDER) if (!BAL[p.id]) { const c = await P.claimed(p).catch(() => null); if (c) { SOLVED[p.id] = c; draw(); board() } }
    } catch (e) { console.warn(e) }
  }

  // ---------------------------------------------------------------- try it: solve rung one in this tab
  const HOW = { 'rsa-64': "Pollard's rho: walk a random sequence mod N until two values meet mod p. About √p steps, so 64 bits takes a moment and 128 bits needs better maths.", 'ecdlp-32': 'Baby-step giant-step: a table of small multiples of G, then big jumps back from Q until one lands in it. About 2^16 steps here; Bitcoin\'s own puzzles show it stalls past 60 bits.', 'lattice-8': 'Try every small secret: each entry of s is between −2 and 2, so n = 8 is 390,625 guesses. At n = 16 it is 150 billion, and past that you need lattice reduction.' }
  let tryId = 'rsa-64', found = null
  async function tryShow() {
    const p = await P.puzzle(tryId); $('#tryHow').textContent = HOW[tryId]
    $('#tryNum').textContent = p.track === 'rsa' ? 'N = ' + p.N : p.track === 'ecdlp' ? `Q = ${p.Q}\nx between ${p.range[0]} and ${p.range[1]}` : `n = ${p.n}, m = ${p.m}, q = 3329\nb = ${p.b.join(', ')}`
    $('#trAns').textContent = 'waiting'; $('#trSeed').textContent = `SHA-256("qlock/v1/${p.id}/…")`; $('#trW').textContent = short(p.wallet)
    $('#trBal').textContent = BAL[p.id] ? sol(BAL[p.id]) : 'empty for now'; $('#tryBar').style.width = '0'; $('#tryLog').textContent = 'Ready.'; $('#trClaim').disabled = true; found = null
  }
  $$('#trySeg button').forEach((b) => (b.onclick = () => { $$('#trySeg button').forEach((x) => x.classList.toggle('on', x === b)); tryId = b.dataset.id; tryShow() }))
  $('#tryGo').onclick = async () => {
    const go = $('#tryGo'); go.disabled = true; const t0 = performance.now(), total = { 'rsa-64': 70000, 'ecdlp-32': 92000, 'lattice-8': 390625 }[tryId]
    $('#tryLog').textContent = 'Solving…'
    try {
      const ans = await P.solve(tryId, (n) => { $('#tryBar').style.width = Math.min(96, (n / total) * 100) + '%'; $('#tryLog').textContent = `Solving… ${n.toLocaleString()} steps` })
      const r = await P.test(tryId, ans); found = r.ok ? ans : null
      $('#tryBar').style.width = '100%'; $('#tryLog').textContent = `Solved in ${((performance.now() - t0) / 1000).toFixed(2)} s.\n${r.ok ? 'The answer opens the wallet.' : r.why}`
      $('#trAns').textContent = ans.length > 60 ? ans.slice(0, 60) + '…' : ans; $('#trSeed').textContent = Array.from(r.seed || []).slice(0, 8).map((x) => x.toString(16).padStart(2, '0')).join('') + '…'
      $('#trClaim').disabled = !(r.ok && (BAL[tryId] || 0) > 5000)
      if (r.ok && !((BAL[tryId] || 0) > 5000)) $('#trNote').textContent = 'Right answer. This wallet is not funded yet; it opens the moment it is.'
    } catch (e) { $('#tryLog').textContent = 'Stopped: ' + e.message }
    go.disabled = false
  }
  $('#trClaim').onclick = async () => {
    const to = $('#trTo').value.trim(), b = $('#trClaim'); if (!found) return
    if (!/^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(to)) { $('#trNote').textContent = 'Paste the Solana address the SOL should go to.'; return }
    b.disabled = true; b.textContent = 'Claiming…'
    try { const r = await P.claim(tryId, found, to, 'web'); b.textContent = 'Claimed'; $('#trNote').innerHTML = `Sent ${sol(r.lamports)}. <a href="https://solscan.io/tx/${r.signature}" target="_blank" rel="noopener">View the transaction</a>` }
    catch (e) { b.textContent = 'Claim this wallet'; b.disabled = false; $('#trNote').textContent = e.message }
  }

  // ---------------------------------------------------------------- for AI: code tabs
  const CODE = {
    read: `<span class="c"># every rung, its size and its wallet</span>
curl https://useqlock.vercel.app/puzzles/index.json

<span class="c"># one rung, everything you need to solve it</span>
curl https://useqlock.vercel.app/puzzles/<span class="k">rsa-128</span>.json
{ <span class="s">"id"</span>: "rsa-128", <span class="s">"track"</span>: "rsa", <span class="s">"bits"</span>: 128,
  <span class="s">"N"</span>: "2961…0617", <span class="s">"wallet"</span>: "4vza…TBiW" }`,
    key: `<span class="c"># the answer is the key</span>
seed   = sha256("qlock/v1/" + id + "/" + answer)
wallet = ed25519_keypair_from_seed(seed)

<span class="c"># answers, written exactly so</span>
rsa      p, the smaller prime, in decimal
ecdlp    x, in decimal
lattice  s, each entry mod 3329, comma-separated`,
    claim: `<span class="c"># sweep the wallet to yourself (any Solana SDK)</span>
kp  = Keypair.fromSeed(seed)
tx  = transfer(kp → you, balance − 5000)
    + memo("qlock:" + id + ":" + <span class="k">your_name</span>)
send(tx signed by kp)

<span class="c"># the memo name goes on the board</span>`,
  }
  let showCode = (k) => { $('#codeBox').innerHTML = CODE[k]; $$('#codeTabs button').forEach((b) => b.classList.toggle('on', b.dataset.k === k)) }
  $$('#codeTabs button').forEach((b) => (b.onclick = () => showCode(b.dataset.k))); showCode('read')

  // ---------------------------------------------------------------- bounty calculator
  let solUsd = 200
  const money = (n) => '$' + Math.round(n).toLocaleString()
  function calc() {
    const v = +$('#vol').value, fee = v * 0.01 * 0.8, toLadder = fee * (C.LADDER_SHARE ?? 0.5) * 7
    $('#vOut').textContent = money(v); $('#cfee').textContent = money(fee); $('#cin').textContent = money(toLadder); $('#cinSol').textContent = `a week, about ${(toLadder / solUsd).toFixed(1)} SOL`
  }
  $('#vol').oninput = calc
  $$('#solSeg button').forEach((b) => (b.onclick = () => { $$('#solSeg button').forEach((x) => x.classList.toggle('on', x === b)); solUsd = +b.dataset.p; calc() })); calc()

  // ---------------------------------------------------------------- board
  function board() {
    const list = LADDER.filter((p) => SOLVED[p.id]).sort((a, b) => SOLVED[b.id].at - SOLVED[a.id].at); if (!list.length) return
    $('#boardRows').innerHTML = list.map((p) => { const s = SOLVED[p.id]; return `<div class="brow"><b class="mono">${p.id}</b><span>${s.name || 'no name left'}</span><span class="mono">${s.to ? short(s.to) : ''} · ${s.lamports ? sol(s.lamports) : ''}</span><a class="mono" href="https://solscan.io/tx/${s.signature}" target="_blank" rel="noopener">${new Date(s.at).toLocaleDateString()}</a></div>` }).join('')
  }


  // ---------------------------------------------------------------- the product working on its own
  // hero: a cursor picks a rung, the real answer is solved in this tab and typed in, checked, and a toast says which wallet it opens
  const app = $('#ladder'), cur = $('#cur'), toast = $('#toast')
  const at = (el, dx = 0.5, dy = 0.5) => { const a = app.getBoundingClientRect(), b = el.getBoundingClientRect(); return `${(b.left - a.left + b.width * dx).toFixed(0)}px ${(b.top - a.top + b.height * dy).toFixed(0)}px` }
  let hold = false; app.addEventListener('pointerenter', () => (hold = true)); app.addEventListener('pointerleave', () => (hold = false))
  const DEMO = ['rsa-64', 'lattice-8', 'rsa-64', 'ecdlp-32'], ANS = {}; let pass = 0
  const type = async (el, txt, ms) => { for (let i = 1; i <= txt.length; i++) { el.value = txt.slice(0, i); await sleep(ms) } }
  loop(app, async () => {
    await sleep(1600); if (hold || !LADDER.length) return sleep(1500)
    const id = DEMO[pass++ % DEMO.length]
    if (!ANS[id]) ANS[id] = await P.solve(id)
    const row = $(`#rows .row[data-id="${id}"]`); if (!row) return sleep(1000)
    $('#rows').scrollTo({ top: row.offsetTop - 60, behavior: 'smooth' }); await sleep(500)
    cur.style.opacity = 1; cur.style.translate = at(row, 0.3, 0.55); await sleep(1150); if (hold) return
    row.classList.add('hit'); selected = id; draw(); await peek(id); await sleep(500)
    const inp = $('#pkIn'); cur.style.translate = at(inp, 0.8, 0.6); await sleep(1000); inp.classList.add('focus')
    const show = ANS[id].length > 34 ? ANS[id].slice(0, 34) : ANS[id]; await type(inp, show, ANS[id].length > 20 ? 28 : 60); inp.value = ANS[id]
    await sleep(350); cur.style.translate = at($('#pkGo'), 0.62, 0.5); await sleep(1050); inp.classList.remove('focus')
    $('#pkGo').animate([{ transform: 'scale(1)' }, { transform: 'scale(.96)' }, { transform: 'scale(1)' }], { duration: 260, easing: EASE }); $('#pkGo').click(); await sleep(500)
    const p = await P.puzzle(id); $('#tW').textContent = id; $('#tH').textContent = `Right answer. It opens ${short(p.wallet)}.`
    toast.classList.add('on'); await sleep(2800)
    toast.classList.remove('on'); cur.style.opacity = 0; $$('#rows .row.hit').forEach((r) => r.classList.remove('hit'))
  })

  // the claim slip prints line by line, then the stamp lands
  const slip = $('.slip')
  if (slip) loop(slip, async () => {
    const lines = $$('.sid, .sr', slip), stamp = $('.stamp', slip)
    lines.forEach((l) => l.classList.remove('on')); stamp.classList.remove('on'); await sleep(500)
    for (const l of lines) { l.classList.add('on'); await sleep(230) }
    await sleep(350); stamp.classList.add('on'); await sleep(4200)
  })
  if (RM && slip) $$('.sid, .sr, .stamp', slip).forEach((e) => e.classList.add('on'))

  // code tabs advance on their own (the progress line under the tab is the timer); hovering holds them
  const codeEl = $('.code'), KEYS = ['read', 'key', 'claim']
  if (codeEl) {
    $$('#codeTabs button').forEach((b) => b.addEventListener('animationend', () => { if (b.classList.contains('on')) showCode(KEYS[(KEYS.indexOf(b.dataset.k) + 1) % 3]) }))
    codeEl.addEventListener('pointerenter', () => codeEl.classList.add('hold')); codeEl.addEventListener('pointerleave', () => codeEl.classList.remove('hold'))
    seen(codeEl, (v) => codeEl.classList.toggle('vis', v), { threshold: 0.3 })
    const box = $('#codeBox'), base = showCode
    showCode = (k) => { base(k); if (!RM) box.animate([{ opacity: 0, transform: 'translateY(8px)' }, { opacity: 1, transform: 'none' }], { duration: 600, easing: EASE }) }
  }

  load(); tryShow()
})()
