import log from '../lib/log.js';

const SOURCE = 'logiclabs-scratch';

// The build replaces `process.env.LOGICLABS_APP_ORIGIN` with its value (see webpack.config.js).
const APP_ORIGIN = new URL(process.env.LOGICLABS_APP_ORIGIN || 'https://learn.logiclabsjc.com').origin;

/**
 * Find the origin of the page that frames the editor. The app's referrer policy can leave the referrer empty, and
 * then the app's origin is assumed: messages are only delivered to, and accepted from, that origin anyway.
 * @returns {?string} the app's origin, or null when another page frames the editor
 */
const findParentOrigin = () => {
    if (!document.referrer) return APP_ORIGIN;
    let referrerOrigin;
    try {
        referrerOrigin = new URL(document.referrer).origin;
    } catch {
        referrerOrigin = null;
    }
    if (referrerOrigin === APP_ORIGIN) return APP_ORIGIN;
    log.warn('startBridge: framed by', referrerOrigin, 'and not by', APP_ORIGIN, 'so the bridge stays off');
    return null;
};

/**
 * Answer the LogicLabs web app that frames this editor. Only the app, at its own origin, can send messages that
 * are acted on, and messages go back to that origin only.
 * @param {VirtualMachine} vm - the editor's virtual machine
 * @param {function(boolean): void} setReadOnly - called with the readOnly flag of each load message
 */
const startBridge = (vm, setReadOnly) => {
    if (window.parent === window) return;

    const parentOrigin = findParentOrigin();
    if (!parentOrigin) return;

    let readOnly = false;
    let loading = false;
    let isReady = false;

    const send = (message, transfer = []) => {
        window.parent.postMessage({source: SOURCE, ...message}, parentOrigin, transfer);
    };

    // The runtime reports a loaded project; the VM itself only passes on PROJECT_CHANGED.
    vm.runtime.on('PROJECT_LOADED', () => {
        if (!isReady) {
            isReady = true;
            send({type: 'ready'});
        }
        loading = false;
    });

    vm.on('PROJECT_CHANGED', () => {
        if (!readOnly && !loading) send({type: 'changed'});
    });

    window.addEventListener('message', event => {
        if (event.source !== window.parent || event.origin !== parentOrigin) return;
        const message = event.data;
        if (!message || typeof message !== 'object') return;

        if (message.type === 'load') {
            readOnly = Boolean(message.readOnly);
            setReadOnly(readOnly);
            if (message.project) {
                loading = true;
                vm.loadProject(message.project).catch(error => {
                    loading = false;
                    log.error('startBridge: loading the project failed', error);
                });
            }
        } else if (message.type === 'request-save' && typeof message.id === 'string') {
            vm.saveProjectSb3('arraybuffer').then(data => {
                send({type: 'project', id: message.id, data}, [data]);
            })
                .catch(error => {
                    log.error('startBridge: saving the project failed, id', message.id, error);
                });
        }
    });
};

export default startBridge;
