// @ts-check
const {test, expect} = require('@playwright/test');

test('the editor loads and the Backpack header is visible', async ({page}) => {
    // Capture uncaught page exceptions so a broken bundle fails with
    // the actual error rather than a generic visibility timeout.
    const pageErrors = [];
    page.on('pageerror', err => pageErrors.push(err.stack || err.message || String(err)));

    await page.goto('index.html');

    await expect(page.getByText('Backpack', {exact: true})).toBeVisible();
    expect(pageErrors, 'uncaught exceptions during editor load').toEqual([]);
});

test('the editor loads in a browser without the newer functions, such as Chrome 90', async ({page}) => {
    const pageErrors = [];
    page.on('pageerror', err => pageErrors.push(err.stack || err.message || String(err)));
    await page.addInitScript(() => {
        for (const name of ['at', 'findLast', 'findLastIndex', 'toSorted', 'toReversed']) delete Array.prototype[name];
        delete Object.hasOwn;
    });

    await page.goto('index.html');

    await expect(page.getByText('Backpack', {exact: true})).toBeVisible();
    expect(pageErrors, 'uncaught exceptions during editor load').toEqual([]);
});

test('a block comment follows its sprite in a browser without checkVisibility, such as Chrome 90', async ({page}) => {
    const pageErrors = [];
    page.on('pageerror', err => pageErrors.push(err.stack || err.message || String(err)));
    await page.addInitScript(() => {
        delete Element.prototype.checkVisibility;
    });
    await page.goto('index.html');

    const move = page.locator('.blocklyFlyout').getByText('move', {exact: true});
    await move.hover();
    await page.mouse.down();
    await page.mouse.move(400, 200, {steps: 8});
    await page.mouse.move(520, 300, {steps: 8});
    await page.mouse.up();
    await page.mouse.click(520, 300, {button: 'right'});
    await page.getByText('Add Comment', {exact: true}).click();
    const comment = page.locator('.blocklyComment');
    await expect(comment).toHaveCount(1);

    await page.locator('[class*=stage-selector_stage-selector]').first()
        .click();
    await expect(comment).toHaveCount(0);
    await page.locator('[class*=sprite-selector-item_sprite-selector-item]').first()
        .click();
    await expect(comment).toHaveCount(1);
    expect(pageErrors, 'uncaught exceptions with a block comment').toEqual([]);
});
