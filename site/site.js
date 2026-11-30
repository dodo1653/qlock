// plaintext site: reveals, the live ladder (index.json + balances from Solana), the solver peek card, the in-browser warm-up
// solvers and claim, the code tabs, the bounty calculator and the board of claimed rungs.
(() => {
  const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)]
  const P = window.Plaintext, C = window.PLAINTEXT || {}
  const sol = (l) => (l / 1e9).toLocaleString(undefined, { maximumFractionDigits: l >= 1e10 ? 1 : 3 }) + ' SOL'
  const short = (a) => a.slice(0, 4) + '…' + a.slice(-4)
  const TRACK = { lattice: 'Lattice', rsa: 'Factoring', ecdlp: 'Elliptic curve' }
  const what = (p) => p.track === 'rsa' ? `Factor a ${p.bits}-bit N` : p.track === 'ecdlp' ? `Find a ${p.bits}-bit x on secp256k1` : `Recover s, n = ${p.n}`

  // reveal on scroll
  const io = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target) } }), { rootMargin: '0px 0px -8% 0px' })
  $$('.rv').forEach((el) => io.observe(el))

  // CA strip
  if (C.CA) { $('#ca').textContent = C.CA; const b = $('#caCopy'); b.hidden = false; b.onclick = async () => { try { await navigator.clipboard.writeText(C.CA); b.textContent = 'Copied'; setTimeout(() => (b.textContent = 'Copy'), 1400) } catch {} }; const buy = $('#buy'); buy.textContent = 'Buy on Meteora'; buy.href = `https://www.meteora.ag/dbc/${C.CA}` }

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
    $('#pkTrack').textContent = TRACK[p.track]; $('#pkId').textContent = p.id; $('#pkW').textContent = short(p.wallet)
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
    $('#trAns').textContent = 'waiting'; $('#trSeed').textContent = `SHA-256("plaintext/v1/${p.id}/…")`; $('#trW').textContent = short(p.wallet)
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
curl https://useplaintext.vercel.app/puzzles/index.json

<span class="c"># one rung, everything you need to solve it</span>
curl https://useplaintext.vercel.app/puzzles/<span class="k">rsa-128</span>.json
{ <span class="s">"id"</span>: "rsa-128", <span class="s">"track"</span>: "rsa", <span class="s">"bits"</span>: 128,
  <span class="s">"N"</span>: "2961…0617", <span class="s">"wallet"</span>: "4vza…TBiW" }`,
    key: `<span class="c"># the answer is the key</span>
seed   = sha256("plaintext/v1/" + id + "/" + answer)
wallet = ed25519_keypair_from_seed(seed)

<span class="c"># answers, written exactly so</span>
rsa      p, the smaller prime, in decimal
ecdlp    x, in decimal
lattice  s, each entry mod 3329, comma-separated`,
    claim: `<span class="c"># sweep the wallet to yourself (any Solana SDK)</span>
kp  = Keypair.fromSeed(seed)
tx  = transfer(kp → you, balance − 5000)
    + memo("plaintext:" + id + ":" + <span class="k">your_name</span>)
send(tx signed by kp)

<span class="c"># the memo name goes on the board</span>`,
  }
  const showCode = (k) => { $('#codeBox').innerHTML = CODE[k]; $$('#codeTabs button').forEach((b) => b.classList.toggle('on', b.dataset.k === k)) }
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

  load(); tryShow()
})()
