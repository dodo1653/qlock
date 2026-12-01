// Qlock 3D film: voice on its cues, the dark trap bed with its drop (57.5 s in the track) on the Qlock reveal at 10.4 s, ducked
// under the voice, SFX on the cuts and the lock pops, -14 LUFS. Music: "Dark Trap Beat Atmosphere" by echoes_of_lumen (Pixabay).
const { execSync } = require('child_process')
const DUR = 24, VO = [0.5, 4.4, 7.8, 10.75, 13.3, 18.3], OFFSET = 57.5 - 10.4
const S = []   // [file, film time of its peak, peak offset in file, volume]
for (const t of [4.15, 7.55, 12.95, 17.95, 21.55]) S.push(['sfx/whoosh.mp3', t, 0.85, 0.28])
S.push(['sfx/riser.mp3', 10.4, 2.9, 0.3], ['sfx/impact.mp3', 9.15, 0.05, 0.5], ['sfx/impact.mp3', 10.4, 0.05, 0.6], ['sfx/impact.mp3', 16.0, 0.05, 0.3], ['sfx/click.mp3', 19.7, 0.02, 0.55], ['sfx/impact.mp3', 21.62, 0.05, 0.32])
let inputs = '-framerate 60 -i frames/f%05d.jpg -i music/cand1.mp3', f = '', n = 2
f += `[1:a]atrim=start=${OFFSET}:duration=${DUR},asetpts=PTS-STARTPTS,aresample=48000,highshelf=f=1600:g=-4,afade=t=in:d=0.4,afade=t=out:st=${DUR - 1.2}:d=1.2,volume=0.46[mu];`
const vo = []; VO.forEach((t, i) => { inputs += ` -i vo/0${i}.mp3`; const d = Math.round(t * 1000); f += `[${n}:a]aresample=48000,adelay=${d}|${d},volume=1.6[v${i}];`; vo.push(`[v${i}]`); n++ })
f += `${vo.join('')}amix=inputs=${vo.length}:normalize=0,apad=whole_dur=${DUR},asplit=2[vo][sc];`
const fx = []; S.forEach(([file, t, pk, vol], i) => { inputs += ` -i ${file}`; const d = Math.round(Math.max(0, t - pk) * 1000); f += `[${n}:a]aresample=48000,aformat=channel_layouts=stereo,volume=${vol},adelay=${d}|${d}[x${i}];`; fx.push(`[x${i}]`); n++ })
f += `${fx.join('')}amix=inputs=${fx.length}:normalize=0[fx];[mu][sc]sidechaincompress=threshold=0.03:ratio=5:attack=25:release=400[duck];[duck][fx][vo]amix=inputs=3:normalize=0,atrim=duration=${DUR},loudnorm=I=-14:TP=-1.5[a]`
execSync(`ffmpeg -loglevel error -y ${inputs} -filter_complex "${f}" -map 0:v -map "[a]" -c:v libx264 -pix_fmt yuv420p -crf 16 -preset medium -c:a aac -b:a 192k -t ${DUR} -movflags +faststart ../qlock-launch-3d.mp4`, { stdio: 'inherit', maxBuffer: 1e8 })
console.log('ok')
