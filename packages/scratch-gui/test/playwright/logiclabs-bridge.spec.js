// @ts-check
const fs = require('fs');
const path = require('path');
const {test, expect} = require('@playwright/test');

const buildDir = path.resolve(__dirname, '../../build');
const editorOrigin = 'http://editor.test';
const appOrigin = 'http://app.test';

// Stands in for the LogicLabs web app: it frames the editor from another address and talks to it by messages.
const appPage = `<!DOCTYPE html><iframe src="${editorOrigin}/index.html" style="width: 1200px; height: 700px"
    sandbox="allow-scripts allow-same-origin allow-popups allow-downloads"></iframe>
<script>
    window.messages = [];
    const frame = document.querySelector('iframe');
    window.toEditor = message => frame.contentWindow.postMessage(message, '${editorOrigin}');
    window.addEventListener('message', event => {
        if (event.source !== frame.contentWindow) return;
        const {type, id, data} = event.data;
        window.messages.push({type, id, bytes: data && Array.from(new Uint8Array(data))});
    });
</script>`;

const openEditor = async page => {
    await page.route(`${appOrigin}/**`, route => route.fulfill({contentType: 'text/html', body: appPage}));
    await page.route(`${editorOrigin}/**`, route => {
        const file = path.join(buildDir, new URL(route.request().url()).pathname);
        return fs.existsSync(file) ? route.fulfill({path: file}) : route.fulfill({status: 404});
    });
    await page.goto(`${appOrigin}/`);
    await page.waitForFunction(() => window.messages.some(({type}) => type === 'ready'), null, {timeout: 45000});
    return page.frameLocator('iframe');
};

const load = (page, bytes, readOnly = false) => page.evaluate(([project, isReadOnly]) => window.toEditor({
    type: 'load',
    project: project && new Uint8Array(project).buffer,
    readOnly: isReadOnly
}), [bytes, readOnly]);

const save = async (page, id) => {
    await page.evaluate(saveId => window.toEditor({type: 'request-save', id: saveId}), id);
    const answer = await page.waitForFunction(
        saveId => window.messages.find(message => message.type === 'project' && message.id === saveId), id);
    return (await answer.jsonValue()).bytes;
};

const countChanged = page => page.evaluate(() => window.messages.filter(({type}) => type === 'changed').length);

const spriteName = editor => editor.getByPlaceholder('Name', {exact: true});

test.describe('the editor inside the LogicLabs web app', () => {
    test.slow();

    test('a project is saved, and opens again as it was', async ({page, context}) => {
        const editor = await openEditor(page);
        await load(page, null);
        await spriteName(editor).fill('Amina');
        await spriteName(editor).press('Enter');
        await expect.poll(() => countChanged(page)).toBeGreaterThan(0);
        const saved = await save(page, 'first');
        expect(String.fromCharCode(...saved.slice(0, 2))).toBe('PK');

        const nextVisit = await context.newPage();
        const reopened = await openEditor(nextVisit);
        await load(nextVisit, saved);
        // Asked for while the project is still opening, so the answer must wait for it.
        const savedAgain = await save(nextVisit, 'second');
        await expect(spriteName(reopened)).toHaveValue('Amina');
        expect(savedAgain.length).toBeGreaterThan(saved.length * 0.9);
        expect(await countChanged(nextVisit)).toBe(0);
    });

    test('nothing is saved before the app has said which project to open', async ({page}) => {
        const editor = await openEditor(page);
        await page.evaluate(() => window.toEditor({type: 'request-save', id: 'early'}));
        await spriteName(editor).fill('Amina');
        await spriteName(editor).press('Enter');
        await page.waitForTimeout(2000);
        const types = await page.evaluate(() => window.messages.map(({type}) => type));
        expect(types).toEqual(['ready']);
    });

    test('a project that fails to open is reported, and never saved over', async ({page}) => {
        const editor = await openEditor(page);
        await load(page, [1, 2, 3]);
        await page.evaluate(() => window.toEditor({type: 'request-save', id: 'broken'}));
        await spriteName(editor).fill('Amina');
        await spriteName(editor).press('Enter');
        await page.waitForTimeout(2000);
        const types = await page.evaluate(() => window.messages.map(({type}) => type));
        expect(types).toEqual(['ready', 'load-failed']);
    });

    test('a read only project hides the file menu, sends no changes and keeps the About menu', async ({page}) => {
        const editor = await openEditor(page);
        await expect(editor.getByText('File', {exact: true})).toBeVisible();
        await load(page, null, true);
        await expect(editor.getByText('File', {exact: true})).toBeHidden();
        await spriteName(editor).fill('Amina');
        await spriteName(editor).press('Enter');
        await expect(editor.getByRole('button', {name: 'About menu'})).toBeVisible();
        await page.waitForTimeout(1000);
        expect(await countChanged(page)).toBe(0);
    });
});
