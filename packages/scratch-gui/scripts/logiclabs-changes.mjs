import {execFileSync} from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

// Writes LOGICLABS-CHANGES.md: every file that differs from the Scratch release, with the date (AGPL section 5a).
// Usage: node scripts/logiclabs-changes.mjs [upstream tag]
const upstream = process.argv[2] || 'v16.1.0';
const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
const output = 'LOGICLABS-CHANGES.md';
const git = (...args) => execFileSync('git', args, {cwd: root, encoding: 'utf8', maxBuffer: 1 << 26}).trim();
const lines = text => text.split('\n').filter(Boolean);

const today = new Date().toISOString()
    .slice(0, 10);
const uncommitted = new Set([
    ...lines(git('diff', '--name-only', '--no-renames', 'HEAD')),
    ...lines(git('ls-files', '--others', '--exclude-standard'))
]);

// The newest commit that touched each file, in one pass.
const committed = new Map();
let date = '';
for (const line of lines(git('log', '--no-renames', '--name-only', '--format=@%cs', `${upstream}..HEAD`))) {
    if (line.startsWith('@')) date = line.slice(1);
    else if (!committed.has(line)) committed.set(line, date);
}

const status = new Map(lines(git('diff', '--name-status', '--no-renames', upstream))
    .map(line => line.split('\t'))
    .map(([letter, file]) => [file, {A: 'added', M: 'changed', D: 'removed'}[letter] || 'changed']));
for (const file of lines(git('ls-files', '--others', '--exclude-standard'))) status.set(file, 'added');
status.set(output, 'added');

const dateOf = file => (uncommitted.has(file) || !committed.has(file) ? today : committed.get(file));
const steps = 'packages/scratch-gui/src/lib/libraries/decks/steps/';
const removedSteps = [...status].filter(([file, what]) => file.startsWith(steps) && what === 'removed');
const rows = [...status]
    .filter(([file, what]) => !(file.startsWith(steps) && what === 'removed'))
    .map(([file, what]) => `- ${dateOf(file)} ${what}: ${file}`);
if (removedSteps.length) {
    const newest = removedSteps.map(([file]) => dateOf(file)).sort()
        .pop();
    rows.push(`- ${newest} removed: ${removedSteps.length} tutorial pictures in ${steps}`);
}

fs.writeFileSync(path.join(root, output), `# Changes made by LogicLabs

This is a modified copy of the Scratch editor ${upstream} from https://github.com/scratchfoundation/scratch-editor.
LogicLabs changed the files below. Each date is when LogicLabs last changed that file. The licences in \`LICENSES/\`
apply to these changes too.

\`npm run logiclabs-changes\` in \`packages/scratch-gui\` writes this file. Run it before each release.

${rows.sort((a, b) => a.split(': ')[1].localeCompare(b.split(': ')[1])).join('\n')}
`);
console.log(`${rows.length} entries written to ${output}`);
