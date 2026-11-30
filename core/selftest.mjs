// generate one of each with the answer kept (test ids only, never published), check right and wrong answers
import { generate, check } from './lib.mjs'
for (const [t, s] of [['rsa', 64], ['ecdlp', 32], ['lattice', 16], ['rsa', 512], ['lattice', 128]]) {
  const t0 = Date.now(), { puzzle: p, answer } = generate(t, s, { keep: true })
  const good = check(p, answer), bad = check(p, t === 'lattice' ? answer.replace(/^\d+/, (d) => String((+d + 7) % 3329)) : (BigInt(answer) + 2n).toString())
  console.log(p.id, 'gen', Date.now() - t0, 'ms', 'right:', good.ok, 'wrong:', bad.ok, bad.why, 'wallet', p.wallet)
}
