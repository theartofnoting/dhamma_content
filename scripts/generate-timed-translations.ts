import { createHash } from 'node:crypto';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { basename } from 'node:path';
import { parseTranscript } from '../src/data/lectures';
import { verifiedReaderCueMaps } from '../src/data/verifiedReaderCues';

const sha = (s: string) => createHash('sha256').update(s).digest('hex');
const fmt = (seconds: number) => {
  const ms = Math.round(seconds * 1000);
  return `${String(Math.floor(ms / 3600000)).padStart(2,'0')}:${String(Math.floor(ms / 60000) % 60).padStart(2,'0')}:${String(Math.floor(ms / 1000) % 60).padStart(2,'0')}.${String(ms % 1000).padStart(3,'0')}`;
};
const root = 'public/timed-translations';
mkdirSync(root, {recursive:true});
for(const m of verifiedReaderCueMaps) {
  const raw = readFileSync(m.textPath, 'utf8');
  if(sha(raw) !== m.textSha256) throw Error(`Text drift: ${m.textPath}`);
  const parsed = parseTranscript(raw);
  const byOrdinal = new Map(m.rows.map(r => [r.ordinal, r]));
  const out = [parsed.headerTitle ?? '', ...parsed.segments.map((s,i) => {
    const cue = byOrdinal.get(i+1);
    if(cue && sha(s.text) !== cue.paragraphSha256) throw Error(`Paragraph drift: ${m.textPath}:${i+1}`);
    return `[${cue ? fmt(cue.seconds) : 'UNALIGNED'}] ${s.text}`;
  })].join('\n')+'\n';
  writeFileSync(`${root}/${basename(m.textPath)}`,out,'utf8');
  console.log(`${basename(m.textPath)}: ${m.rows.length}/${parsed.segments.length}`);
}
