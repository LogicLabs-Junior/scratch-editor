import {buildAbsoluteLibraryAssetUrl, buildLibraryAssetUrl} from '../../../src/lib/legacy-library-asset-url';

describe('library asset addresses', () => {
    test('a library asset is one file named by its md5 and extension', () => {
        expect(buildLibraryAssetUrl('abc123', 'svg')).toBe('library-assets/abc123.svg');
    });

    test('the complete address is resolved from the page, so a worker in chunks/ reads the same file', () => {
        expect(buildAbsoluteLibraryAssetUrl('abc123', 'wav', 'https://blocks.example.test/')).toBe(
            'https://blocks.example.test/library-assets/abc123.wav'
        );
    });

    test('without a base the address is resolved from the page', () => {
        expect(buildAbsoluteLibraryAssetUrl('abc123', 'svg')).toBe(
            new URL('library-assets/abc123.svg', document.baseURI).href
        );
    });
});
