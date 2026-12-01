#!/usr/bin/env node
/**
 * Records the voice-over for مركز التعلّم.
 *
 *   npm run learn:voice                 # macOS `say` (voice: Majed) for any new/changed line
 *   npm run learn:voice -- --from DIR   # use recordings you made elsewhere: DIR/<lesson>-<n>.(mp3|wav|m4a)
 *   npm run learn:voice -- --force      # re-record everything
 *
 * Output: public/learn/voice/<lesson>-<n>.m4a  +  src/portal/learn/voice.json
 * The manifest stores a hash of the exact words, so the player never plays a
 * recording that no longer matches its subtitle.
 * Needs: ffmpeg (brew install ffmpeg); `say` only for the default engine.
 */
import { execFileSync } from 'node:child_process'
import { existsSync, mkdirSync, readFileSync, writeFileSync, readdirSync, rmSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { tmpdir } from 'node:os'
import { LESSONS, spoken, voiceHash } from '../src/portal/learn/lessons.ts'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const outDir = join(root, 'public/learn/voice')
const manifestFile = join(root, 'src/portal/learn/voice.json')
const args = process.argv.slice(2)
const force = args.includes('--force')
const fromIdx = args.indexOf('--from')
const fromDir = fromIdx >= 0 ? resolve(args[fromIdx + 1] ?? '') : null
const VOICE = process.env.LEARN_VOICE || 'Majed'
const RATE = process.env.LEARN_RATE || '185'

mkdirSync(outDir, { recursive: true })
const old = existsSync(manifestFile) ? JSON.parse(readFileSync(manifestFile, 'utf8')) : { clips: {} }
const clips = {}
const tmp = join(tmpdir(), `learn-voice-${process.pid}`)
mkdirSync(tmp, { recursive: true })

const ms = file => Math.round(parseFloat(execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', file]).toString()) * 1000)
const encode = (src, dst) => execFileSync('ffmpeg', ['-v', 'error', '-y', '-i', src,
  // trim leading/trailing silence, normalise loudness, mono AAC
  '-af', 'silenceremove=start_periods=1:start_threshold=-50dB,areverse,silenceremove=start_periods=1:start_threshold=-50dB,areverse,loudnorm=I=-16:TP=-1.5',
  '-ac', '1', '-ar', '44100', '-c:a', 'aac', '-b:a', '64k', dst])

let made = 0, kept = 0
for (const lesson of LESSONS) {
  lesson.beats.forEach((beat, i) => {
    const key = `${lesson.id}-${i}`
    const text = spoken(beat)
    const hash = voiceHash(text)
    const dst = join(outDir, `${key}.m4a`)
    const ext = fromDir && ['mp3', 'wav', 'm4a'].find(e => existsSync(join(fromDir, `${key}.${e}`)))
    const prev = old.clips?.[key]
    if (!force && !ext && prev && prev.hash === hash && existsSync(dst)) { clips[key] = prev; kept++; return }
    let src
    if (ext) src = join(fromDir, `${key}.${ext}`)
    else if (fromDir) { if (prev && prev.hash === hash && existsSync(dst)) { clips[key] = prev; kept++ } return }
    else {
      src = join(tmp, `${key}.aiff`)
      execFileSync('say', ['-v', VOICE, '-r', RATE, '-o', src, text])
    }
    encode(src, dst)
    clips[key] = { hash, ms: ms(dst), engine: ext ? 'studio' : `say:${VOICE}` }
    made++
    process.stdout.write(`  ✓ ${key}  ${(clips[key].ms / 1000).toFixed(1)}s\n`)
  })
}

// drop recordings for beats that no longer exist
for (const f of readdirSync(outDir)) {
  const key = f.replace(/\.m4a$/, '')
  if (!clips[key]) { rmSync(join(outDir, f)); process.stdout.write(`  − removed ${f}\n`) }
}
rmSync(tmp, { recursive: true, force: true })
writeFileSync(manifestFile, JSON.stringify({ updated: new Date().toISOString(), clips }, null, 1) + '\n')
console.log(`voice: ${made} recorded, ${kept} unchanged → ${Object.keys(clips).length} clips`)
