/** Tell the start screen (start-screen.js) that the editor is on the page, so it goes away. */
const hideStartScreen = () => window.dispatchEvent(new Event('logiclabs-editor-started'));

export default hideStartScreen;
