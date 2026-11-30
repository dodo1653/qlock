// plaintext: wallets locked by published puzzles. A wallet's key is derived from the puzzle's answer, so whoever solves the
// puzzle (a person, a cluster, an AI) can sign for the wallet and take what is in it. Nobody judges a solve: the chain does.
//
//   seed    = SHA-256( "plaintext/v1/" + id + "/" + answer )     answer written exactly as `canon` below
//   wallet  = the Solana (ed25519) keypair from that 32-byte seed
//
// Three tracks:
//   lattice  Learning With Errors over Z_q, q = 3329 (ML-KEM's modulus). Public: A (m x n), b = A s + e mod q, with s and e
//            drawn from the centred binomial distribution, eta = 2 (values -2..2). Answer: s, each entry mod q in [0, q),
//            comma-separated.
//   rsa      N = p q with p < q primes of equal size. Answer: p, in decimal.
//   ecdlp    secp256k1. Public: Q = x G with 2^(k-1) <= x < 2^k (like Bitcoin's puzzle transactions). Answer: x, in decimal.
import { sha256 } from '@noble/hashes/sha256'
import { ed25519 } from '@noble/curves/ed25519'
import { secp256k1 } from '@noble/curves/secp256k1'
import bs58 from 'bs58'

export const Q = 3329
const enc = (s) => new TextEncoder().encode(s)
export const mod = (a, m) => ((a % m) + m) % m

export function canon(p, answer) {
  const t = String(answer).trim()
  if (p.track === 'lattice') return t.split(/[\s,]+/).filter(Boolean).map((v) => mod(parseInt(v, 10), Q)).join(',')
  return BigInt(t.replace(/[\s_,]/g, '')).toString()
}
export const seedOf = (id, answer) => sha256(enc(`plaintext/v1/${id}/${answer}`))
export const addressOf = (seed) => bs58.encode(ed25519.getPublicKey(seed))

// is this answer right? Checks the maths first, then that it opens this puzzle's wallet.
export function check(p, raw) {
  let a; try { a = canon(p, raw) } catch { return { ok: false, why: 'That is not a number.' } }
  if (p.track === 'rsa') {
    const x = BigInt(a), N = BigInt(p.N)
    if (x <= 1n || x >= N || N % x) return { ok: false, why: 'That does not divide N.' }
    const small = x < N / x ? x : N / x; a = small.toString()
  } else if (p.track === 'ecdlp') {
    const x = BigInt(a); if (x <= 0n || x >= secp256k1.CURVE.n) return { ok: false, why: 'Out of range.' }
    if (secp256k1.ProjectivePoint.BASE.multiply(x).toHex(true) !== p.Q) return { ok: false, why: 'x G is not Q.' }
  } else if (p.track === 'lattice') {
    const s = a.split(',').map(Number); if (s.length !== p.n) return { ok: false, why: `Give all ${p.n} entries of s.` }
    for (let i = 0; i < p.m; i++) {
      let v = 0; for (let j = 0; j < p.n; j++) v = (v + p.A[i][j] * s[j]) % Q
      const e = mod(p.b[i] - v, Q), c = e > Q / 2 ? e - Q : e
      if (Math.abs(c) > 2) return { ok: false, why: `Row ${i + 1} leaves an error of ${c}; errors are at most 2.` }
    }
  }
  const seed = seedOf(p.id, a), address = addressOf(seed)
  return address === p.wallet ? { ok: true, answer: a, seed, address } : { ok: false, why: 'The maths checks out but it does not open this wallet.' }
}

// ---- generation (Node only): the answer is used to derive the wallet, then dropped. It is never written anywhere.
const rnd = (bytes) => crypto.getRandomValues(new Uint8Array(bytes))
const big = (u8) => u8.reduce((n, b) => (n << 8n) | BigInt(b), 0n)
function powmod(b, e, m) { let r = 1n; b %= m; while (e > 0n) { if (e & 1n) r = (r * b) % m; b = (b * b) % m; e >>= 1n } return r }
function isPrime(n) {
  if (n < 2n) return false
  for (const p of [2n, 3n, 5n, 7n, 11n, 13n, 17n, 19n, 23n, 29n, 31n, 37n]) { if (n === p) return true; if (n % p === 0n) return false }
  let d = n - 1n, r = 0; while (!(d & 1n)) { d >>= 1n; r++ }
  for (let i = 0; i < 40; i++) {
    const a = 2n + (big(rnd(64)) % (n - 4n)); let x = powmod(a, d, n); if (x === 1n || x === n - 1n) continue
    let ok = false; for (let j = 1; j < r; j++) { x = (x * x) % n; if (x === n - 1n) { ok = true; break } } if (!ok) return false
  }
  return true
}
function prime(bits) { for (;;) { let c = big(rnd(Math.ceil(bits / 8))) & ((1n << BigInt(bits)) - 1n); c |= (1n << BigInt(bits - 1)) | (1n << BigInt(bits - 2)) | 1n; if (isPrime(c)) return c } }
const cbd = () => { const u = rnd(1)[0]; const bit = (k) => (u >> k) & 1; return bit(0) + bit(1) - bit(2) - bit(3) }

export function generate(track, size, { keep = false } = {}) {
  const id = `${track}-${size}`, p = { id, track }
  let answer
  if (track === 'rsa') {
    let P, Qp; do { P = prime(size / 2); Qp = prime(size / 2) } while (P === Qp || ((P * Qp) >> BigInt(size - 1)) !== 1n)
    if (P > Qp) [P, Qp] = [Qp, P]
    Object.assign(p, { bits: size, N: (P * Qp).toString() }); answer = P.toString()
  } else if (track === 'ecdlp') {
    const k = BigInt(size), x = (1n << (k - 1n)) | (big(rnd(Math.ceil(size / 8))) & ((1n << (k - 1n)) - 1n))
    Object.assign(p, { bits: size, range: [(1n << (k - 1n)).toString(), ((1n << k) - 1n).toString()], Q: secp256k1.ProjectivePoint.BASE.multiply(x).toHex(true) }); answer = x.toString()
  } else if (track === 'lattice') {
    const n = size, m = 2 * n, s = Array.from({ length: n }, cbd), A = [], b = []
    for (let i = 0; i < m; i++) {
      const row = Array.from({ length: n }, () => ((rnd(2)[0] << 8) | rnd(1)[0]) % Q)   // rejection-free mod bias is < 2^-3; fine for a puzzle
      let v = 0; for (let j = 0; j < n; j++) v = (v + row[j] * mod(s[j], Q)) % Q
      A.push(row); b.push(mod(v + cbd(), Q))
    }
    Object.assign(p, { n, m, q: Q, eta: 2, A, b }); answer = s.map((v) => mod(v, Q)).join(',')
  }
  p.wallet = addressOf(seedOf(id, answer))
  const back = check(p, answer); if (!back.ok) throw new Error('self-check failed for ' + id + ': ' + back.why)
  return keep ? { puzzle: p, answer } : { puzzle: p }
}
