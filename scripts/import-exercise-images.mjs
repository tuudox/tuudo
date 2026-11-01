import {existsSync, mkdirSync, readFileSync, writeFileSync} from 'node:fs';
import path from 'node:path';

const source = JSON.parse(readFileSync('public/exercises/source.json', 'utf8'));
const paths = [...new Set(source.flatMap(item => Array.isArray(item.images) ? item.images : []))];
const root = path.resolve('public/exercises');
const failures = [];
let imported = 0;
let bytes = 0;
let nextIndex = 0;
const concurrency = 6;

function safePath(relative) {
  if (typeof relative !== 'string' || !/^[A-Za-z0-9_-]+\/[01]\.jpg$/.test(relative)) {
    throw new Error(`Invalid image path in source catalog: ${relative}`);
  }
  const target = path.resolve(root, relative);
  if (!target.startsWith(`${root}${path.sep}`)) throw new Error(`Image path escapes destination: ${relative}`);
  return target;
}

async function download(relative) {
  const target = safePath(relative);
  if (existsSync(target)) return;
  const url = `https://raw.githubusercontent.com/yuhonas/free-exercise-db/main/exercises/${relative.split('/').map(encodeURIComponent).join('/')}`;
  for (let attempt = 1; attempt <= 3; attempt++) {
    try {
      const response = await fetch(url, {signal: AbortSignal.timeout(30000)});
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const data = Buffer.from(await response.arrayBuffer());
      if (data.length < 4 || data[0] !== 0xff || data[1] !== 0xd8 || data[2] !== 0xff) {
        throw new Error('Response is not a JPEG image');
      }
      mkdirSync(path.dirname(target), {recursive: true});
      writeFileSync(target, data);
      imported++;
      bytes += data.length;
      return;
    } catch (error) {
      if (attempt === 3) failures.push({path: relative, error: String(error?.message || error)});
      else await new Promise(resolve => setTimeout(resolve, attempt * 500));
    }
  }
}

await Promise.all(Array.from({length: concurrency}, async () => {
  while (nextIndex < paths.length) {
    const relative = paths[nextIndex++];
    await download(relative);
    if (imported && imported % 100 === 0) console.log(`Imported ${imported}/${paths.length}`);
  }
}));

const report = {source: 'https://github.com/yuhonas/free-exercise-db', sourceImageReferenceCount: paths.length, importedThisRun: imported, importedBytes: bytes, failures};
writeFileSync('public/exercises/image-download-report.json', JSON.stringify(report, null, 2));
console.log(JSON.stringify(report, null, 2));
if (failures.length) process.exitCode = 1;
