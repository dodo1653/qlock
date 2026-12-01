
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

