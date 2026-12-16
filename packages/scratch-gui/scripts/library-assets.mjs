import fs from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

// Copies every library asset to a folder, so the editor can serve them itself.
// Usage: node scripts/library-assets.mjs <output folder>
const SOURCE_HOST = 'https://cdn.assets.scratch.mit.edu';
const CONCURRENCY = 8;

const outputDir = process.argv[2];
if (!outputDir) {
    console.error('Usage: node scripts/library-assets.mjs <output folder>');
    process.exit(1);
}

const librariesDir = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'src', 'lib', 'libraries');
const readLibrary = async name => JSON.parse(await fs.readFile(path.join(librariesDir, `${name}.json`), 'utf8'));

const names = new Set();
for (const entry of [...await readLibrary('backdrops'), ...await readLibrary('costumes')]) {
    names.add(entry.md5ext);
}
for (const entry of await readLibrary('sounds')) {
    names.add(entry.md5ext);
}
for (const sprite of await readLibrary('sprites')) {
    for (const asset of [...sprite.costumes, ...sprite.sounds]) {
        names.add(asset.md5ext);
    }
}

await fs.mkdir(outputDir, {recursive: true});

const queue = [...names];
let failed = 0;
const worker = async () => {
    for (let name = queue.pop(); name; name = queue.pop()) {
        const target = path.join(outputDir, name);
        try {
            await fs.access(target);
            continue;
        } catch {
            // not downloaded yet
        }
        const response = await fetch(`${SOURCE_HOST}/internalapi/asset/${name}/get/`);
        if (!response.ok) {
            console.error(`${name}: HTTP ${response.status}`);
            failed++;
            continue;
        }
        await fs.writeFile(target, Buffer.from(await response.arrayBuffer()));
    }
};
await Promise.all(Array.from({length: CONCURRENCY}, worker));

console.log(`${names.size - failed} of ${names.size} library assets are in ${outputDir}`);
process.exit(failed ? 1 : 0);
