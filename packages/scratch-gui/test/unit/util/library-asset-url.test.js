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

    test('a complete host is kept as it is', () => {
        expect(buildAbsoluteLibraryAssetUrl('abc123', 'svg', 'https://blocks.example.test/')).not.toContain('chunks');
    });
});
