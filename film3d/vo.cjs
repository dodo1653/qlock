// Qlock 3D film voiceover (msedge-tts, the Tacit voice), one mp3 per line
const { MsEdgeTTS, OUTPUT_FORMAT } = require('msedge-tts'), fs = require('fs')
const LINES = ['They told you crypto was uncrackable.', 'Then an AI found a new quantum attack.', 'Q-day is the day the locks break.', 'So we built Qlock.', 'Twenty-four wallets, locked by the maths quantum will break.', 'Solve one first. The answer is the key.']
;(async () => {
  fs.mkdirSync('vo', { recursive: true })
  for (let i = 0; i < LINES.length; i++) {
    const out = `vo/${String(i).padStart(2, '0')}.mp3`; if (fs.existsSync(out)) continue
    for (let a = 0; a < 5; a++) { try { const tts = new MsEdgeTTS(); await tts.setMetadata('en-US-AndrewMultilingualNeural', OUTPUT_FORMAT.AUDIO_24KHZ_96KBITRATE_MONO_MP3); const dir = 'vo/tmp' + i; fs.mkdirSync(dir, { recursive: true }); const { audioFilePath } = await tts.toFile(dir, LINES[i], { rate: '+6%', pitch: '-3Hz' }); fs.renameSync(audioFilePath, out); fs.rmSync(dir, { recursive: true, force: true }); tts.close(); break } catch (e) { console.log('retry', i, String(e.message || e).slice(0, 80)); await new Promise((r) => setTimeout(r, 1500)) } }
  }
  console.log('ok')
})()
