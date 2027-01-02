import assert from 'node:assert/strict';
import { test } from 'node:test';

import { shouldShowListingImagePlaceholder } from '../../resources/js/lib/listing-image.ts';

test('missing source shows the placeholder instead of a broken image', () => {
    assert.equal(shouldShowListingImagePlaceholder(null, null), true);
    assert.equal(shouldShowListingImagePlaceholder(undefined, null), true);
    assert.equal(shouldShowListingImagePlaceholder('', null), true);
});

test('valid source renders the image', () => {
    assert.equal(shouldShowListingImagePlaceholder('/storage/products/a.jpg', null), false);
});

test('failed source shows the placeholder and cannot error-loop', () => {
    const src = '/storage/products/missing.jpg';
    assert.equal(shouldShowListingImagePlaceholder(src, src), true);
});

test('a new source after a failure is tried again, not stuck on the placeholder', () => {
    assert.equal(shouldShowListingImagePlaceholder('/storage/products/b.jpg', '/storage/products/a.jpg'), false);
});
