import EventEmitter from 'events';
import startBridge from '../../../src/playground/logiclabs-bridge.js';

const APP_ORIGIN = 'https://learn.logiclabsjc.com';

const makeVm = () => {
    const vm = new EventEmitter();
    vm.runtime = new EventEmitter();
    vm.loadProject = jest.fn(() => Promise.resolve());
    vm.saveProjectSb3 = jest.fn(() => Promise.resolve(new ArrayBuffer(4)));
    return vm;
};

const messageFrom = (source, origin, data) => {
    const event = new Event('message');
    Object.defineProperties(event, {
        source: {value: source},
        origin: {value: origin},
        data: {value: data}
    });
    window.dispatchEvent(event);
};

describe('startBridge', () => {
    let parent;
    let removeListeners;

    beforeEach(() => {
        parent = {postMessage: jest.fn()};
        jest.spyOn(window, 'parent', 'get').mockReturnValue(parent);
        // Collect the bridge's message listeners so each test starts with none.
        const added = [];
        const addEventListener = window.addEventListener.bind(window);
        jest.spyOn(window, 'addEventListener').mockImplementation((type, listener, options) => {
            added.push([type, listener, options]);
            addEventListener(type, listener, options);
        });
        removeListeners = () => added.forEach(args => window.removeEventListener(...args));
    });

    afterEach(() => {
        removeListeners();
        jest.restoreAllMocks();
    });

    const setReferrer = referrer => {
        jest.spyOn(document, 'referrer', 'get').mockReturnValue(referrer);
    };

    test('sends ready when the runtime reports a loaded project', () => {
        setReferrer(`${APP_ORIGIN}/projects/1`);
        const vm = makeVm();
        startBridge(vm, jest.fn());

        vm.runtime.emit('PROJECT_LOADED');

        expect(parent.postMessage).toHaveBeenCalledTimes(1);
        expect(parent.postMessage).toHaveBeenCalledWith(
            {source: 'logiclabs-scratch', type: 'ready'}, APP_ORIGIN, []
        );
    });

    test('sends changed when the project changes, but not while a project loads', () => {
        setReferrer(`${APP_ORIGIN}/`);
        const vm = makeVm();
        startBridge(vm, jest.fn());
        vm.runtime.emit('PROJECT_LOADED');
        parent.postMessage.mockClear();

        messageFrom(parent, APP_ORIGIN, {type: 'load', project: new ArrayBuffer(1), readOnly: false});
        vm.emit('PROJECT_CHANGED');
        expect(parent.postMessage).not.toHaveBeenCalled();

        vm.runtime.emit('PROJECT_LOADED');
        vm.emit('PROJECT_CHANGED');
        expect(parent.postMessage).toHaveBeenCalledWith(
            {source: 'logiclabs-scratch', type: 'changed'}, APP_ORIGIN, []
        );
    });

    test('talks to the app origin when the referrer is empty', () => {
        setReferrer('');
        const vm = makeVm();
        const setReadOnly = jest.fn();
        startBridge(vm, setReadOnly);

        vm.runtime.emit('PROJECT_LOADED');
        expect(parent.postMessage).toHaveBeenCalledWith(
            {source: 'logiclabs-scratch', type: 'ready'}, APP_ORIGIN, []
        );

        messageFrom(parent, 'https://elsewhere.example', {type: 'load', project: null, readOnly: true});
        expect(setReadOnly).not.toHaveBeenCalled();

        messageFrom(parent, APP_ORIGIN, {type: 'load', project: null, readOnly: true});
        expect(setReadOnly).toHaveBeenCalledWith(true);
    });

    test('stays off when another site frames the editor', () => {
        setReferrer('https://elsewhere.example/page');
        const vm = makeVm();
        const setReadOnly = jest.fn();
        startBridge(vm, setReadOnly);

        vm.runtime.emit('PROJECT_LOADED');
        messageFrom(parent, 'https://elsewhere.example', {type: 'load', project: null, readOnly: true});

        expect(parent.postMessage).not.toHaveBeenCalled();
        expect(setReadOnly).not.toHaveBeenCalled();
    });
});
