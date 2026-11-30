// node gen.mjs: writes the public ladder to ../site/puzzles. Answers live only in memory for the self-check, then are gone.
// Refuses to overwrite an existing ladder (the wallets may already hold bounties).
import fs from 'node:fs'
import { generate } from './lib.mjs'
const OUT = new URL('../site/puzzles/', import.meta.url)
if (fs.existsSync(new URL('index.json', OUT)) && !process.argv.includes('--force-new-ladder')) { console.error('a ladder already exists; not overwriting'); process.exit(1) }
fs.mkdirSync(OUT, { recursive: true })
const LADDER = { lattice: [8, 16, 24, 32, 48, 64, 96, 128], rsa: [64, 96, 128, 160, 192, 256, 320, 400], ecdlp: [32, 40, 48, 56, 64, 72, 80, 96] }
const index = []
for (const [track, sizes] of Object.entries(LADDER)) sizes.forEach((size, level) => {
  const { puzzle: p } = generate(track, size)
  fs.writeFileSync(new URL(`${p.id}.json`, OUT), JSON.stringify(p))
  const { A, b, ...light } = p; index.push({ ...light, level: level + 1 })
  console.log(p.id.padEnd(12), p.wallet)
})
fs.writeFileSync(new URL('index.json', OUT), JSON.stringify({ v: 1, created: new Date().toISOString(), seed: 'SHA-256("plaintext/v1/" + id + "/" + answer)', puzzles: index }, null, 1))
