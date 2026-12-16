// The build replaces `process.env.LIBRARY_ASSET_HOST` with its value (see webpack.config.js).
declare const process: {env: {LIBRARY_ASSET_HOST?: string}};

/** Where library assets are served from when no library asset host is configured: a folder beside the page. */
const DEFAULT_LIBRARY_ASSET_HOST = process.env.LIBRARY_ASSET_HOST || 'library-assets';

/**
 * Build the URL a library asset is fetched from. Every library asset is one file named by its md5 and
 * extension, in the folder that `npm run library-assets` fills.
 * @param {string} assetId - the md5 of the asset.
 * @param {string} dataFormat - the asset's file extension.
 * @param {string} [host] - the host serving the assets, without a trailing slash.
 *   When omitted or empty, the build's library asset host is used.
 * @returns {string} - the URL to fetch the asset from.
 */
export const buildLibraryAssetUrl = (assetId: string, dataFormat: string, host?: string): string =>
    `${host || DEFAULT_LIBRARY_ASSET_HOST}/${assetId}.${dataFormat}`;
