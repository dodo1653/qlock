// Reference solvers for the warm-up puzzles, small enough to run in a browser tab. They show the puzzles are real and how they
// fall: each level up the ladder is the same problem, bigger, and these methods stop working long before the top.
import { secp256k1 } from '@noble/curves/secp256k1'
import { Q, mod } from './lib.mjs'

// RSA: Pollard's rho (Brent). Takes about sqrt(p) steps, so 64-bit N falls in a moment; 128-bit needs better maths (ECM, then NFS).
export async function rsa(p, tick = () => {}) {
  const N = BigInt(p.N), gcd = (a, b) => { while (b) [a, b] = [b, a % b]; return a }
  for (let c = 1n; ; c++) {
    const f = (x) => (x * x + c) % N
    let y = 2n, r = 1n, q = 1n, g = 1n, x = 2n, ys = 2n, steps = 0
    while (g === 1n) {
      x = y; for (let i = 0n; i < r; i++) y = f(y)
      let k = 0n
      while (k < r && g === 1n) { ys = y; const lim = r - k < 128n ? r - k : 128n; for (let i = 0n; i < lim; i++) { y = f(y); q = (q * (x > y ? x - y : y - x)) % N } g = gcd(q, N); k += 128n; steps += Number(lim); if (steps % 8192 < 128) { tick(steps); await new Promise((o) => setTimeout(o)) } }
      r *= 2n
    }
    if (g === N) { do { ys = f(ys); g = gcd(x > ys ? x - ys : ys - x, N) } while (g === 1n) }
    if (g !== N) return (g < N / g ? g : N / g).toString()
  }
}

// ECDLP in a known range: baby-step giant-step. About 2^(k/2) point additions, so 32-bit x falls in a moment; Bitcoin's own
// puzzle transactions show where this stops (66 bits and up took years of GPUs).
export async function ecdlp(p, tick = () => {}) {
  const G = secp256k1.ProjectivePoint.BASE, lo = BigInt(p.range[0]), hi = BigInt(p.range[1]), span = hi - lo + 1n
  const m = BigInt(Math.ceil(Math.sqrt(Number(span)))), table = new Map()
  const key = (X) => (X.equals(secp256k1.ProjectivePoint.ZERO) ? "0" : X.toHex(true))
  let P = secp256k1.ProjectivePoint.ZERO
  for (let j = 0n; j < m; j++) { table.set(key(P), j); P = P.add(G); if (j % 4096n === 0n) { tick(Number(j)); await new Promise((o) => setTimeout(o)) } }
  const step = G.multiply(m).negate(); let R = secp256k1.ProjectivePoint.fromHex(p.Q).add(G.multiply(lo).negate())
  for (let i = 0n; i <= m; i++) {
    const j = table.get(key(R)); if (j !== undefined) return (lo + i * m + j).toString()
    R = R.add(step); if (i % 4096n === 0n) { tick(Number(m + i)); await new Promise((o) => setTimeout(o)) }
  }
  throw new Error('not found')
}

// LWE with a tiny secret: try every s in {-2..2}^n against the first rows. 5^n tries, so n = 8 is instant and n = 16 is already
// 150 billion. Past that you need lattice reduction (LLL, BKZ), which is exactly the maths Anthropic's papers are about.
export async function lattice(p, tick = () => {}) {
  const n = p.n, rows = Math.min(p.m, n + 4), s = new Array(n).fill(-2), total = 5 ** n
  for (let t = 0; t < total; t++) {
    let ok = true
    for (let i = 0; i < rows && ok; i++) { let v = 0; for (let j = 0; j < n; j++) v += p.A[i][j] * s[j]; let e = mod(p.b[i] - v, Q); if (e > Q / 2) e -= Q; if (Math.abs(e) > 2) ok = false }
    if (ok) return s.map((v) => mod(v, Q)).join(',')
    for (let j = 0; j < n; j++) { if (s[j] < 2) { s[j]++; break } s[j] = -2 }
    if (t % 20000 === 0) { tick(t); await new Promise((o) => setTimeout(o)) }
  }
  throw new Error('not found')
}
