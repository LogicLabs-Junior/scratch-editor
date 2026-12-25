import fs from 'fs';
import path from 'path';

import decks from '../../../src/lib/libraries/decks/index.jsx';
import {enImages} from '../../../src/lib/libraries/decks/en-steps.js';
import {CAT_BLOCKS_THEME, themeMap} from '../../../src/lib/settings/theme';

const srcDir = path.resolve(__dirname, '../../../src');
const librariesDir = path.join(srcDir, 'lib/libraries');
const readLibrary = name => JSON.parse(fs.readFileSync(path.join(librariesDir, `${name}.json`), 'utf8'));

// The marks listed in TRADEMARK. "Cat" alone is a whole word so that "Catcher" is allowed.
const MARKS = /scratch|\bcats?\b|gobo|\bpicos?\b|\bnanos?\b|\bteras?\b|\bgigas?\b/i;

describe('Scratch trademarks', () => {
    test.each(['sprites', 'costumes', 'sounds', 'backdrops'])('no name in the %s library uses a mark', name => {
        const names = readLibrary(name).flatMap(item => [
            item.name,
            ...(item.costumes || []).map(costume => costume.name),
            ...(item.sounds || []).map(sound => sound.name)
        ]);
        expect(names.length).toBeGreaterThan(0);
        expect(names.filter(itemName => MARKS.test(itemName))).toEqual([]);
    });

    test('no message in the interface uses a mark', () => {
        const allowed = [
            'Cat Blocks', // the theme that is not offered, checked below
            'This editor is not made or endorsed by the Scratch Foundation.'
        ];
        const messages = fs.readdirSync(srcDir, {recursive: true})
            .filter(file => /\.[jt]sx?$/.test(file))
            .flatMap(file => [...fs.readFileSync(path.join(srcDir, file), 'utf8')
                .matchAll(/defaultMessage(?:=|:\s*)(["'`])(.*?)\1/gs)])
            .map(match => match[2]);
        expect(messages.length).toBeGreaterThan(100);
        expect(messages.filter(message => MARKS.test(message) && !allowed.includes(message))).toEqual([]);
    });

    test('the cat blocks theme is not offered', () => {
        expect(themeMap[CAT_BLOCKS_THEME].isAvailable({hasActiveMembership: true})).toBe(false);
    });
});

describe('tutorials', () => {
    const steps = Object.values(decks).flatMap(deck => deck.steps);

    test('no tutorial needs another website', () => {
        expect(steps.filter(step => step.video || step.externalResources)).toEqual([]);
        expect(Object.values(decks).filter(deck => deck.requiredProjectId)).toEqual([]);
    });

    test('every tutorial picture exists', () => {
        const images = steps.map(step => step.image).filter(Boolean);
        expect(images.length).toBeGreaterThan(0);
        expect(images.filter(image => !enImages[image])).toEqual([]);
    });

    test('every suggested tutorial exists', () => {
        const ids = steps.flatMap(step => step.deckIds || []);
        expect(ids.length).toBeGreaterThan(0);
        expect(ids.filter(id => !decks[id])).toEqual([]);
    });
});
