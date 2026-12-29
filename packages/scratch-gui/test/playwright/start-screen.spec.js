// @ts-check
const fs = require('fs');
const path = require('path');
const {test, expect} = require('@playwright/test');

const buildDir = path.resolve(__dirname, '../../build');
const editorOrigin = 'http://editor.test';
const appOrigin = 'http://app.test';

// Stands in for the LogicLabs web app, which frames the editor from another address.
const appPage = `<!DOCTYPE html><iframe src="${editorOrigin}/index.html" style="width: 1000px; height: 600px"
    sandbox="allow-scripts allow-same-origin allow-popups allow-downloads"></iframe>
<script>
    window.messages = [];
    window.addEventListener('message', event => window.messages.push(event.data.type));
</script>`;

/**
 * Open the app with the editor in its frame.
 * @param {import('@playwright/test').Page} page - the page to open it in
 * @param {function(import('@playwright/test').Route): (Promise<void> | null)} download - answers the request for the
 * editor's main script, or returns null to send the built one
 */
const open = async (page, download) => {
    await page.route(`${appOrigin}/**`, route => route.fulfill({contentType: 'text/html', body: appPage}));
    await page.route(`${editorOrigin}/**`, async route => {
        const {pathname} = new URL(route.request().url());
        const answer = pathname === '/gui.js' && download(route);
        if (answer) return answer;
        const file = path.join(buildDir, pathname);
        return fs.existsSync(file) ? route.fulfill({path: file}) : route.fulfill({status: 404});
    });
    await page.goto(`${appOrigin}/`, {waitUntil: 'commit'});
};

test('a game can be played while the editor downloads, and both go when the editor opens', async ({page}) => {
    let arrive = () => {};
    const arrived = new Promise(resolve => {
        arrive = () => resolve(null);
    });
    await open(page, route => arrived.then(() => route.fulfill({path: path.join(buildDir, 'gui.js')})));
    const editor = page.frameLocator('iframe');

    await expect(editor.getByRole('heading', {name: 'Your block editor is opening'})).toBeVisible();
    await editor.getByRole('button', {name: 'Play while you wait'}).click();
    // Nobody jumps, so the first block ends the game.
    await expect(editor.getByRole('button', {name: 'Play again'})).toBeVisible({timeout: 10000});

    arrive();
    await expect(editor.getByText('Backpack', {exact: true})).toBeVisible({timeout: 45000});
    await expect(editor.locator('#start-screen')).toHaveCount(0);
});

test('an editor that does not download says so, and opens for the app after Try again', async ({page}) => {
    let tries = 0;
    await open(page, route => {
        tries += 1;
        return tries === 1 ? route.abort() : null;
    });
    const editor = page.frameLocator('iframe');

    await expect(editor.getByRole('heading', {name: 'The block editor did not download'})).toBeVisible();
    await editor.getByRole('button', {name: 'Try again'}).click();

    await page.waitForFunction(() => window.messages.includes('ready'), null, {timeout: 45000});
    await expect(editor.locator('#start-screen')).toHaveCount(0);
});

test('an error of something else on the page does not stop the wait, or hide Try again', async ({page}) => {
    let cut = () => {};
    const held = new Promise(resolve => {
        cut = () => resolve(null);
    });
    await open(page, route => held.then(() => route.abort()));
    const editor = page.frameLocator('iframe');
    await expect(editor.getByRole('button', {name: 'Play while you wait'})).toBeVisible();

    // As a script that a browser extension puts on the page would.
    await editor.locator('body').evaluate(() => new Promise(resolve => {
        window.addEventListener('error', () => setTimeout(resolve), {once: true});
        setTimeout(() => {
            throw new Error('not the editor');
        });
    }));
    await expect(editor.getByRole('heading', {name: 'Your block editor is opening'})).toBeVisible();

    cut();
    await expect(editor.getByRole('heading', {name: 'The block editor did not download'})).toBeVisible();
    await expect(editor.getByRole('button', {name: 'Try again'})).toBeVisible();
});
