import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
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

test('placeholder is ET COM centered with item at the bottom in muted white, no crimson mark (issue #103)', () => {
    const component = readFileSync(new URL('../../resources/js/components/listing-image.tsx', import.meta.url), 'utf8');
    assert.match(component, />\s*ET COM\s*</);
    assert.match(component, />\s*item\s*</);
    assert.match(component, /absolute left-1\/2/);
    assert.doesNotMatch(component, /justify-between/);
    assert.match(component, /text-white\/40/);
    assert.match(component, /bg-neutral-900/);
    assert.doesNotMatch(component, /እ/);
    assert.doesNotMatch(component, /text-brand/);
});
