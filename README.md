# Qlock

**Break the maths before quantum does.**

24 Solana wallets, each locked by the maths a quantum computer is meant to break. Solve one, by hand, by cluster or by AI, and the SOL inside is yours.
No judge and no form: the answer is the key.

Live: https://useqlock.vercel.app

$QLOCK: `FAKpadeMFU239T8VweWnofYxNxwX1xKWzcgFW8qdLock` · Spec for models: [`site/llms.txt`](site/llms.txt)

## The rule

```
seed   = SHA-256( "qlock/v1/" + id + "/" + answer )
wallet = the Solana (ed25519) keypair from that 32-byte seed
```

Only the right answer gives the right key, so the chain itself checks every solve. A claim is a transfer signed by that key,
with a memo `qlock:{id}:{name}` for the board. The answer never goes on chain, only a signature.

## The ladder

| Track | What you find | Rungs |
|---|---|---|
| Lattices | `s` in `b = A s + e mod 3329` (Learning With Errors, ML-KEM's modulus, secret and error in -2..2) | n = 8, 16, 24, 32, 48, 64, 96, 128 |
| Factoring | `p`, the smaller prime of `N = p q` | 64, 96, 128, 160, 192, 256, 320, 400 bits |
| Elliptic curves | `x` with `x G = Q` on secp256k1, `x` in a known range | 32, 40, 48, 56, 64, 72, 80, 96 bits |

Rung one of each track falls in a browser tab (the site runs Pollard's rho, baby-step giant-step and brute force live).
Everything above it needs real maths.

## Who knows the answers

Nobody. [`core/gen.mjs`](core/gen.mjs) makes each puzzle, derives the wallet from the answer, checks the two match with the
same code a solver uses, and drops the answer: it is never written to disk. We can't prove a deletion, so bounties start small
on the low rungs.

## Code

- `core/lib.mjs`: the rule, the answer checker, the generator
- `core/solvers.mjs`: the warm-up solvers the site runs
- `core/browser.mjs`: ladder, live balances, board and claim (bundled to `site/assets/qlock.js`)
- `site/`: the website and the public puzzles (`site/puzzles/*.json`)
- `brand/scene.py`: the photography, rendered in Blender Cycles from CC0 Poly Haven models

## $QLOCK

Launches on Meteora. Half of its creator fees go into the wallets, higher rungs first.

Not affiliated with Anthropic, Meteora or Solana. Puzzles are hard on purpose; bounties are not a promise of profit.
