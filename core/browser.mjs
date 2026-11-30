// plaintext in the browser (bundled to site/assets/plaintext.js, window.Plaintext): read the ladder and its live balances,
// run the warm-up solvers, and claim a wallet. Claiming signs with the key derived from the answer, in this tab; the answer
// never leaves the page, and the transaction only carries a signature, so nobody watching the chain can learn it.
import { Buffer } from 'buffer'
globalThis.Buffer = globalThis.Buffer || Buffer
import { Connection, Keypair, PublicKey, SystemProgram, Transaction, TransactionInstruction } from '@solana/web3.js'
import { check } from './lib.mjs'
import * as solvers from './solvers.mjs'

const MEMO = new PublicKey('MemoSq4gqABAXKb96qnH8TysNcWxMyWCqXgDLGmfcHr')
const CFG = Object.assign({ rpc: 'https://solana-rpc.publicnode.com', base: '/puzzles/' }, globalThis.PLAINTEXT_CONFIG || {})
const conn = () => new Connection(CFG.rpc, 'confirmed')
const cache = {}

export const ladder = async () => (await fetch(CFG.base + 'index.json')).json()
export const puzzle = async (id) => cache[id] || (cache[id] = await (await fetch(CFG.base + id + '.json')).json())

// lamports in every wallet, in one call
export async function balances(ids) {
  const idx = await ladder(), list = idx.puzzles.filter((p) => !ids || ids.includes(p.id)), out = {}
  const r = await conn().getMultipleAccountsInfo(list.map((p) => new PublicKey(p.wallet)))
  list.forEach((p, i) => (out[p.id] = r[i]?.lamports || 0)); return out
}

// who claimed a wallet: the latest transaction it signed with a plaintext memo
export async function claimed(p) {
  const c = conn(), sigs = await c.getSignaturesForAddress(new PublicKey(p.wallet), { limit: 10 })
  for (const s of sigs) {
    if (!s.memo || !s.memo.includes('plaintext:')) continue
    const tx = await c.getParsedTransaction(s.signature, { maxSupportedTransactionVersion: 0 }), keys = tx.transaction.message.accountKeys
    if (keys[0].pubkey.toBase58() !== p.wallet) continue
    const name = (s.memo.match(/plaintext:[\w-]+:(.*)$/) || [])[1]?.replace(/["\]]/g, '').trim() || ''
    const t = tx.transaction.message.instructions.find((x) => x.parsed?.type === 'transfer')
    return { signature: s.signature, at: (s.blockTime || 0) * 1000, name, to: t?.parsed.info.destination, lamports: t?.parsed.info.lamports }
  }
  return null
}

export async function solve(id, tick) { const p = await puzzle(id); return solvers[p.track](p, tick) }
export async function test(id, answer) { return check(await puzzle(id), answer) }

// sweep everything in the wallet to `to`, signed by the answer's key. `name` goes in the memo for the board (optional, 32 chars).
export async function claim(id, answer, to, name = '') {
  const p = await puzzle(id), r = check(p, answer); if (!r.ok) throw new Error(r.why)
  const kp = Keypair.fromSeed(r.seed), c = conn(), dest = new PublicKey(to)
  const bal = await c.getBalance(kp.publicKey); if (bal <= 5000) throw new Error('Right answer. This wallet is empty right now.')
  const { blockhash, lastValidBlockHeight } = await c.getLatestBlockhash()
  const tx = new Transaction({ feePayer: kp.publicKey, recentBlockhash: blockhash })
    .add(SystemProgram.transfer({ fromPubkey: kp.publicKey, toPubkey: dest, lamports: bal - 5000 }))
    .add(new TransactionInstruction({ programId: MEMO, keys: [{ pubkey: kp.publicKey, isSigner: true, isWritable: false }], data: Buffer.from(`plaintext:${id}:${String(name).replace(/[^\w .@-]/g, '').slice(0, 32)}`) }))
  tx.sign(kp)
  const sig = await c.sendRawTransaction(tx.serialize(), { maxRetries: 3 })
  await c.confirmTransaction({ signature: sig, blockhash, lastValidBlockHeight }, 'confirmed')
  return { signature: sig, lamports: bal - 5000 }
}

globalThis.Plaintext = { ladder, puzzle, balances, claimed, solve, test, claim, config: CFG }
