import { generate, check } from './lib.mjs'
import * as S from './solvers.mjs'
import { Keypair } from '@solana/web3.js'
for (const [t, s] of [['rsa', 64], ['ecdlp', 32], ['lattice', 8]]) {
  const { puzzle: p, answer } = generate(t, s, { keep: true }), t0 = Date.now()
  const got = await S[t](p), r = check(p, got)
  console.log(p.id, 'solved in', Date.now() - t0, 'ms:', r.ok, '| same as answer:', r.answer === answer, '| web3 keypair matches:', Keypair.fromSeed(r.seed).publicKey.toBase58() === p.wallet)
}
