// The entry program: it hands the site in. Node 22 runs this file as TypeScript, standard library only, in a
// container with no network, a read-only repository at /bot and a writable /output.
//
// It copies app/ and screenshots/ beside it to the output directory, then writes dossier.json — the summary the
// judge reads: the screenshots and the site's source, laid out by the vendored make.fun library. Before copying
// anything it checks the site against the same caps the scorer applies, and afterwards it re-reads the dossier it
// wrote, so a broken hand-in fails here rather than at the gate. Nothing it prints or writes depends on the clock:
// two runs write the same bytes.
//
// Run it outside the grader with a directory of your own:
//   MAKEFUN_OUTPUT_DIR=out node main.ts
// and serve the site itself with `node serve.ts` (http://localhost:8080).

import { cpSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { basename, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-frontend.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

/** The scorer's caps: app/ holds at most 993 files and directories and 16 MiB, and dossier.json at most 1.5 MiB. */
const CAPS = {
  appMaxFiles: 993,
  appMaxBytes: 16 * 1024 * 1024,
  indexMaxBytes: 1024 * 1024,
  shotMin: 3,
  shotMax: 4,
  shotMaxBytes: 256 * 1024,
  shotLongSide: 1280,
  shotShortSide: 360,
  dossierMaxBytes: 1536 * 1024,
  textMaxBytes: 163840,
};

class Refused extends Error {}

function walk(dir, base = '') {
  const entries = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const rel = base ? `${base}/${entry.name}` : entry.name;
    const path = join(dir, entry.name);
    if (entry.isSymbolicLink() || (!entry.isDirectory() && !entry.isFile())) {
      throw new Refused(`app/${rel} is not a plain file or directory: the gate refuses links and special files`);
    }
    if (entry.isDirectory()) entries.push(...walk(path, rel));
    else entries.push({ path: rel, bytes: statSync(path).size });
  }
  return entries;
}

/** PNG (IHDR) and JPEG (SOF) dimensions, without a decoder: the gate's two numbers for a screenshot. */
function dimensions(bytes, name) {
  if (bytes.length > 24 && bytes.readUInt32BE(0) === 0x89504e47) {
    return { width: bytes.readUInt32BE(16), height: bytes.readUInt32BE(20) };
  }
  if (bytes.length > 4 && bytes[0] === 0xff && bytes[1] === 0xd8) {
    let i = 2;
    while (i + 9 < bytes.length) {
      if (bytes[i] !== 0xff) {
        i += 1;
        continue;
      }
      const marker = bytes[i + 1];
      const length = bytes.readUInt16BE(i + 2);
      if (marker >= 0xc0 && marker <= 0xcf && marker !== 0xc4 && marker !== 0xc8 && marker !== 0xcc) {
        return { width: bytes.readUInt16BE(i + 7), height: bytes.readUInt16BE(i + 5) };
      }
      i += 2 + length;
    }
  }
  throw new Refused(`screenshots/${name} is neither a PNG nor a JPEG`);
}

function checkSite() {
  const appDir = join(here, 'app');
  const index = join(appDir, 'index.html');
  if (!existsSync(index)) throw new Refused('app/index.html is missing: the site has no page to open');
  if (statSync(index).size > CAPS.indexMaxBytes) throw new Refused('app/index.html is over 1 MiB');

  const files = walk(appDir);
  const bytes = files.reduce((sum, file) => sum + file.bytes, 0);
  if (files.length > CAPS.appMaxFiles) throw new Refused(`app/ holds ${files.length} files over the gate's ${CAPS.appMaxFiles}`);
  if (bytes > CAPS.appMaxBytes) throw new Refused(`app/ holds ${bytes} bytes over the gate's ${CAPS.appMaxBytes}`);

  const shotDir = join(here, 'screenshots');
  if (!existsSync(shotDir)) throw new Refused('screenshots/ is missing: the entry hands in 3 or 4 renders of the site');
  const shots = readdirSync(shotDir)
    .filter((name) => !name.startsWith('.'))
    .sort();
  if (shots.length < CAPS.shotMin || shots.length > CAPS.shotMax) {
    throw new Refused(`screenshots/ holds ${shots.length} images: the gate takes ${CAPS.shotMin} or ${CAPS.shotMax}`);
  }
  for (const name of shots) {
    const path = join(shotDir, name);
    const size = statSync(path).size;
    if (size > CAPS.shotMaxBytes) throw new Refused(`screenshots/${name} is ${size} bytes, over 256 KiB`);
    const { width, height } = dimensions(readFileSync(path), name);
    const long = Math.max(width, height);
    const short = Math.min(width, height);
    if (long > CAPS.shotLongSide) throw new Refused(`screenshots/${name} is ${width}x${height}: its long side is over ${CAPS.shotLongSide}`);
    if (short < CAPS.shotShortSide) throw new Refused(`screenshots/${name} is ${width}x${height}: its short side is under ${CAPS.shotShortSide}`);
  }
  return { files: files.length, bytes, shots };
}

function main() {
  const site = checkSite();

  // /output is a mount point: it cannot be removed, only emptied (the grader mounts an empty writable
  // directory there, and a read-only filesystem refuses even the rmdir of its own mount).
  mkdirSync(out, { recursive: true });
  for (const entry of readdirSync(out)) rmSync(join(out, entry), { recursive: true, force: true });
  cpSync(join(here, 'app'), join(out, 'app'), { recursive: true });
  cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });

  const dossier = buildDossier(out, {
    text_max_bytes: CAPS.textMaxBytes,
    screenshots: { max: CAPS.shotMax, max_bytes: CAPS.shotMaxBytes },
    app_max_files: CAPS.appMaxFiles,
    app_max_bytes: CAPS.appMaxBytes,
    app_path_max_bytes: 1000,
  });
  if (dossier.length > CAPS.dossierMaxBytes) throw new Refused(`dossier.json is ${dossier.length} bytes, over 1.5 MiB`);
  writeFileSync(join(out, 'dossier.json'), dossier);

  // Read back what was written: a dossier that does not parse, or that names other screenshots than the ones
  // copied, would fail the gate after the run, and is worth failing here instead.
  const written = JSON.parse(readFileSync(join(out, 'dossier.json'), 'utf8'));
  const names = written.images.map((image) => image.name);
  const expected = readdirSync(join(out, 'screenshots')).sort();
  if (names.join() !== expected.join()) throw new Refused(`dossier.json names ${names.join(', ')} but screenshots/ holds ${expected.join(', ')}`);

  console.log(
    [
      `app: ${site.files} files, ${site.bytes} bytes`,
      `screenshots: ${site.shots.length} (${site.shots.map((name) => basename(name)).join(', ')})`,
      `dossier.json: ${dossier.length} bytes, ${written.images.length} images`,
      `written to ${out}`,
    ].join('\n')
  );
}

try {
  main();
} catch (error) {
  console.error(`entry refused: ${(error as Error).message}`);
  process.exitCode = 1;
}
