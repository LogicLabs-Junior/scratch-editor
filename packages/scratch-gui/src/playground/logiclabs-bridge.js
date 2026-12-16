import log from '../lib/log.js';

const SOURCE = 'logiclabs-scratch';

/**
 * Answer the LogicLabs web app that frames this editor. Only the page that framed the editor, at its
 * own origin, can send messages that are acted on, and messages go back to that origin only.
 * @param {VirtualMachine} vm - the editor's virtual machine
 * @param {function(boolean): void} setReadOnly - called with the readOnly flag of each load message
 */
const startBridge = (vm, setReadOnly) => {
    if (window.parent === window) return;

    let parentOrigin;
    try {
        parentOrigin = new URL(document.referrer).origin;
    } catch {
        log.warn('startBridge: no referrer, so the framing page is unknown and the bridge stays off');
        return;
    }

    let readOnly = false;
    let loading = false;
    let isReady = false;

    const send = (message, transfer = []) => {
        window.parent.postMessage({source: SOURCE, ...message}, parentOrigin, transfer);
    };

    vm.on('PROJECT_LOADED', () => {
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
