/* global window */
/*
  * Adds the JavaScript functions the editor and its libraries use that older browsers do not have, down to Chrome 90,
  * which many schools' Chromebooks stay on. The page runs it before anything else. A browser that has a function keeps
  * its own. Nothing converts this file, so keep it to what Chrome 90 understands. The web app has the same list in
  * apps/web/old-browsers/functions.js.
  */
(function () {
    function add(target, name, value) {
        if (!target[name])
            Object.defineProperty(target, name, { value: value, configurable: true, writable: true });
    }
    function at(index) {
        var place = Math.trunc(index) || 0;
        return this[place < 0 ? this.length + place : place];
    }
    function findLastIndex(test, self) {
        for (var i = this.length - 1; i >= 0; i -= 1) if (test.call(self, this[i], i, this)) return i;
        return -1;
    }

    add(Array.prototype, 'at', at);
    add(String.prototype, 'at', function (index) {
        var place = Math.trunc(index) || 0;
        return this.charAt(place < 0 ? this.length + place : place) || undefined;
    });
    add(Object.getPrototypeOf(Int8Array.prototype), 'at', at);
    add(Array.prototype, 'findLastIndex', findLastIndex);
    add(Array.prototype, 'findLast', function (test, self) {
        return this[findLastIndex.call(this, test, self)];
    });
    add(Array.prototype, 'toSorted', function (compare) {
        return Array.from(this).sort(compare);
    });
    add(Array.prototype, 'toReversed', function () {
        return Array.from(this).reverse();
    });
    add(Object, 'hasOwn', function (object, key) {
        return Object.prototype.hasOwnProperty.call(object, key);
    });
    add(Promise, 'withResolvers', function () {
        var made = {};
        made.promise = new this(function (resolve, reject) {
            made.resolve = resolve;
            made.reject = reject;
        });
        return made;
    });
    // Only on https and localhost, like the browser's own.
    if (window.crypto && window.crypto.subtle)
        add(window.crypto, 'randomUUID', function () {
            var bytes = window.crypto.getRandomValues(new Uint8Array(16));
            bytes[6] = (bytes[6] & 15) | 64;
            bytes[8] = (bytes[8] & 63) | 128;
            return Array.from(bytes, function (byte, i) {
                return (
                    (i === 4 || i === 6 || i === 8 || i === 10 ? '-' : '') +
                    (byte + 256).toString(16).slice(1)
                );
            }).join('');
        });
})();
