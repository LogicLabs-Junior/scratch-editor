const test = require('tap').test;
const Translate = require('../../src/extensions/scratch3_translate/index.js');
const {setFetch} = require('../../src/util/fetch-with-timeout');

test('the translate block returns its text and sends nothing to a translation service', async t => {
    const requests = [];
    global.window = {};
    setFetch(resource => {
        requests.push(resource);
        return Promise.reject(new Error('no network in tests'));
    });
    t.teardown(() => {
        delete global.window;
        setFetch(global.fetch);
    });
    const ext = new Translate({on: () => {}});
    const result = await ext.getTranslate({WORDS: 'my name is Amina', LANGUAGE: 'sw'});
    t.equal(result, 'my name is Amina');
    t.same(requests, []);
});
