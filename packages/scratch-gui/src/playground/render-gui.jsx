import React from 'react';
import PropTypes from 'prop-types';
import ReactDomClient from 'react-dom/client';

import AppStateHOC from '../lib/app-state-hoc.jsx';
import GUI from '../containers/gui.jsx';
import HashParserHOC from '../lib/hash-parser-hoc.jsx';
import startBridge from './logiclabs-bridge.js';
import hideStartScreen from './hide-start-screen.js';

const aboutItems = [{
    title: 'About this editor',
    onClick: () => window.open('static/about.html', '_blank', 'noopener')
}];

// The hash parser starts loading the default project, so the editor stays empty without it.
const WrappedGui = AppStateHOC(HashParserHOC(GUI));

const LogicLabsGui = ({backpackHost}) => {
    const [readOnly, setReadOnly] = React.useState(false);
    const handleVmInit = React.useCallback(vm => startBridge(vm, setReadOnly), []);
    // From here the editor shows its own loading screen, and its own errors.
    React.useEffect(() => {
        hideStartScreen();
    }, []);
    return (
        <WrappedGui
            canEditTitle
            backpackVisible
            backpackHost={backpackHost}
            canSave={false}
            canManageFiles={!readOnly}
            onClickAbout={aboutItems}
            onVmInit={handleVmInit}
        />
    );
};

LogicLabsGui.propTypes = {
    backpackHost: PropTypes.string
};

/*
 * Render the GUI playground. This is a separate function because importing anything
 * that instantiates the VM causes unsupported browsers to crash
 * {object} appTarget - the DOM element to render to
 */
export default appTarget => {
    GUI.setAppElement(appTarget);

    // TODO a hack for testing the backpack, allow backpack host to be set by url param
    const backpackHostMatches = window.location.href.match(/[?&]backpack_host=([^&]*)&?/);
    const backpackHost = backpackHostMatches ? backpackHostMatches[1] : null;

    if (process.env.NODE_ENV === 'production' && typeof window === 'object') {
        // Warn before navigating away
        window.onbeforeunload = () => true;
    }

    ReactDomClient.createRoot(appTarget).render(<LogicLabsGui backpackHost={backpackHost} />);
};
