const fs = require('fs');
const path = require('path');

const OUTPUT = 'static/licences/third-party.txt';
const LICENCE_FILE = /(^|[-_.])(licen[sc]es?|copying|notice|copyright|ofl)([-_.]|$)/i;
const RULE = '='.repeat(80);

// These are bundled from their finished `dist` builds, or copied in, so webpack cannot see what is inside them.
const PREBUILT = [
    '@scratch/scratch-blocks',
    '@scratch/scratch-storage',
    '@scratch/scratch-vm',
    '@mediapipe/face_detection'
];

const readPackage = dir => JSON.parse(fs.readFileSync(path.join(dir, 'package.json'), 'utf8'));

/**
 * Find the package a file belongs to.
 * @param {string} file - path of a file in the bundle.
 * @returns {?string} the package's directory, or null if there is none.
 */
const packageDirOf = file => {
    for (let dir = path.dirname(file); dir !== path.dirname(dir); dir = path.dirname(dir)) {
        const manifest = path.join(dir, 'package.json');
        // Some packages have nested package.json files that only set the module type.
        if (fs.existsSync(manifest) && readPackage(dir).name && readPackage(dir).version) return fs.realpathSync(dir);
    }
    return null;
};

/**
 * Find an installed package the way Node does, starting from the package that needs it.
 * @param {string} name - package name.
 * @param {string} from - directory to start from.
 * @returns {?string} the package's directory, or null if it is not installed.
 */
const findPackage = (name, from) => {
    for (let dir = from; ; dir = path.dirname(dir)) {
        const candidate = path.join(dir, 'node_modules', name);
        if (fs.existsSync(path.join(candidate, 'package.json'))) return fs.realpathSync(candidate);
        if (dir === path.dirname(dir)) return null;
    }
};

const addWithDependencies = (dir, found) => {
    if (!dir || found.has(dir)) return;
    found.add(dir);
    for (const name of Object.keys(readPackage(dir).dependencies || {})) {
        addWithDependencies(findPackage(name, dir), found);
    }
};

// Older packages state their licence only in a section of their readme.
const readmeLicence = dir => {
    const readme = fs.readdirSync(dir).find(file => /^readme/i.test(file));
    if (!readme) return '';
    const [, section = ''] = fs.readFileSync(path.join(dir, readme), 'utf8')
        .split(/^#+[ \t]*licen[sc]e\b.*$/im);
    return section.split(/^#+[ \t]/m)[0].trim();
};

const describe = dir => {
    const {name, version, license, licenses, author, repository, homepage} = readPackage(dir);
    const declared = license || (licenses || []).map(item => item.type || item).join(', ');
    const person = typeof author === 'object' ? author.name : author;
    const source = homepage || (typeof repository === 'object' ? repository.url : repository);
    const texts = fs.readdirSync(dir)
        .filter(file => LICENCE_FILE.test(file) && fs.statSync(path.join(dir, file)).isFile())
        .map(file => fs.readFileSync(path.join(dir, file), 'utf8').trim());
    return {
        title: `${name} ${version}`,
        text: [
            RULE,
            `${name} ${version}`,
            `Licence: ${(typeof declared === 'object' ? declared.type : declared) || 'not named in package.json'}`,
            person && `Author: ${person}`,
            source && `Source: ${source}`,
            '',
            texts.join('\n\n') || readmeLicence(dir) || 'This package comes without a licence text.',
            ''
        ].filter(line => typeof line === 'string').join('\n')
    };
};

/** Lists the name, licence and licence text of every third-party package in the build. */
class ThirdPartyLicencesPlugin {
    apply (compiler) {
        compiler.hooks.thisCompilation.tap('ThirdPartyLicencesPlugin', compilation => {
            compilation.hooks.processAssets.tap({
                name: 'ThirdPartyLicencesPlugin',
                stage: compiler.webpack.Compilation.PROCESS_ASSETS_STAGE_ADDITIONAL
            }, () => {
                const found = new Set();
                const visit = module => {
                    if (module.resource) found.add(packageDirOf(module.resource.split('?')[0]));
                    (module.modules || []).forEach(visit);
                };
                compilation.modules.forEach(visit);
                const prebuilt = new Set();
                PREBUILT.forEach(name => addWithDependencies(findPackage(name, compiler.context), prebuilt));

                const described = [...new Set([...found, ...prebuilt])]
                    .filter(dir => dir && dir.split(path.sep).includes('node_modules'))
                    .map(describe);
                // The same version of a package can be installed in more than one place.
                const packages = [...new Map(described.map(item => [item.title, item])).values()]
                    .sort((a, b) => a.title.localeCompare(b.title));
                const text = [
                    'Third-party software in the LogicLabs Code Editor',
                    '',
                    'The build writes this list from the packages it includes.',
                    '',
                    ...packages.map(({title}) => `- ${title}`),
                    '',
                    ...packages.map(item => item.text)
                ].join('\n');
                compilation.emitAsset(OUTPUT, new compiler.webpack.sources.RawSource(text));
            });
        });
    }
}

module.exports = ThirdPartyLicencesPlugin;
