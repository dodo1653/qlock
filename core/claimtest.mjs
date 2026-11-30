// sign a claim for a test puzzle and simulate it on mainnet: the signature must verify (the wallet is unfunded, so it fails on funds)
import { generate, check } from './lib.mjs'
import { Connection, Keypair, PublicKey, SystemProgram, Transaction, TransactionInstruction } from '@solana/web3.js'
const { puzzle: p, answer } = generate('rsa', 64, { keep: true }), r = check(p, answer), kp = Keypair.fromSeed(r.seed), c = new Connection('https://solana-rpc.publicnode.com')
const { blockhash } = await c.getLatestBlockhash()
const tx = new Transaction({ feePayer: kp.publicKey, recentBlockhash: blockhash }).add(SystemProgram.transfer({ fromPubkey: kp.publicKey, toPubkey: new PublicKey('CLt3K36FUfGtifE3ibPdgs9B4iyFuywV72rUkxCUo6X2'), lamports: 1000 })).add(new TransactionInstruction({ programId: new PublicKey('MemoSq4gqABAXKb96qnH8TysNcWxMyWCqXgDLGmfcHr'), keys: [{ pubkey: kp.publicKey, isSigner: true, isWritable: false }], data: Buffer.from('plaintext:test:me') }))
tx.sign(kp); console.log('signature verifies locally:', tx.verifySignatures())
const sim = await c.simulateTransaction(tx, undefined, false); console.log('chain says:', JSON.stringify(sim.value.err), '(AccountNotFound = unfunded test wallet, expected)')
