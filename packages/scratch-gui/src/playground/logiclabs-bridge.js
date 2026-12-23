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
    let isReady = false;
    // Until the app's project is open, the editor holds another project, which must never be saved over it. Before the
    // first load message there is nothing to wait for either, so a save asked for then gets no answer.
    let isProjectOpen = false;
    let opening = null;

    const send = (message, transfer = []) => {
        window.parent.postMessage({source: SOURCE, ...message}, parentOrigin, transfer);
    };

    // The runtime sends this event, and the virtual machine does not pass it on.
    vm.runtime.on('PROJECT_LOADED', () => {
        if (!isReady) {
            isReady = true;
            send({type: 'ready'});
        }
    });

    vm.on('PROJECT_CHANGED', () => {
        if (isReady && isProjectOpen && !readOnly) send({type: 'changed'});
    });

    window.addEventListener('message', event => {
        if (event.source !== window.parent || event.origin !== parentOrigin) return;
        const message = event.data;
        if (!message || typeof message !== 'object') return;

        if (message.type === 'load') {
            readOnly = Boolean(message.readOnly);
            setReadOnly(readOnly);
            if (message.project) {
                isProjectOpen = false;
                opening = vm.loadProject(message.project).then(() => {
                    isProjectOpen = true;
                });
                opening.catch(error => {
                    log.error('startBridge: loading the project failed, so it will not be saved', error);
                    send({type: 'load-failed'});
                });
            } else {
                // A new project: the one the editor starts with.
                isProjectOpen = true;
                opening = Promise.resolve();
            }
        } else if (message.type === 'request-save' && typeof message.id === 'string' && opening) {
            opening.then(() => vm.saveProjectSb3())
                .then(blob => blob.arrayBuffer())
                .then(data => {
                    send({type: 'project', id: message.id, data}, [data]);
                })
                .catch(error => {
                    log.error('startBridge: saving the project failed, id', message.id, error);
                });
        }
    });
};

export default startBridge;
