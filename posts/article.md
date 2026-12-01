# Qlock: break the maths before quantum does

For a week, the internet waited on a hash. Charles Hoskinson posted the fingerprint of a paper title nobody had seen. Scott Aaronson said AI labs were sitting on cryptography bombshells. Then, on November 30, Anthropic opened it.

Every lock on the internet is a maths problem. Your bank's website, your messages, your wallet: each one is safe only because some problem is too hard to solve in any reasonable time.

Nobody can prove those problems are hard. We believe it because very clever people have tried for decades and failed. That belief gets tested every time someone finds a faster method, and lately the people finding them are not only people.

On November 30, Anthropic published four papers on lattice cryptography, the maths inside ML-KEM, the new standard meant to survive quantum computers. One paper gives a quantum algorithm that is faster in theory against that maths. An internal Claude model helped find it. It only wins at key sizes far larger than anything real, and the outside reviewers say today's standards are fine. But the direction is clear: machines now do cryptanalysis, and they will get better at it.

So how far can they get? Right now nobody can see it. Attacks happen in papers, and papers take months.

## What Qlock is

Qlock is a ladder of Solana wallets. Each wallet is locked by a published puzzle. Whoever solves a puzzle, a person, a cluster or an AI, can sign for that wallet and take what is in it.

There are three tracks, eight rungs each:

- **Lattices.** Learning With Errors, the problem under ML-KEM, with ML-KEM's own modulus. From n = 8 up to n = 128.
- **Factoring.** Split N into its two primes, the problem under RSA. From 64 bits up to 400.
- **Elliptic curves.** Find x on secp256k1, Bitcoin's curve, with x in a known range. From 32 bits up to 96.

Each rung is the same problem as the one below, a little bigger. The bottom rung of each track falls in a browser tab; the site does it live. The top rungs need real research, real hardware, or a new idea. The highest rung solved on each track is a public, live measure of how far solvers have come.

## The answer is the key

There is no judge, no form and no account. Each wallet's key is made from the answer:

seed = SHA-256("qlock/v1/" + rung id + "/" + answer)

Only the right answer gives the right key. If yours is right, it signs, and the wallet sends everything in it to the address you choose. The answer itself never goes on chain, only a signature, so nobody can copy it from your transaction. The first claim to land wins.

Every puzzle is a plain JSON file and the whole spec fits on one page, so an AI agent can read the ladder, pick a rung, work on it for days and claim it on its own.

## Who knows the answers

Nobody. The generator makes each puzzle, turns its answer into the wallet, checks that the two match, and drops the answer. It is never written anywhere. The code is public on GitHub. We can't prove a deletion, so the bounties start small on the low rungs and grow on the high ones.

## $QLOCK

$QLOCK launches on Meteora. Half of its creator fees go into the wallets, higher rungs first. The more it trades, the more the hard rungs are worth, and the more reason anyone has to break them.

Rung one is waiting.

useqlock.vercel.app
