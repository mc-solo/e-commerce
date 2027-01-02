import assert from 'node:assert/strict';
import { test } from 'node:test';

import { capSearchQuery, SEARCH_MAX_LENGTH } from '../../resources/js/lib/search.ts';

test('search limit is 50 characters', () => {
    assert.equal(SEARCH_MAX_LENGTH, 50);
});

test('50 characters pass through, 51 are capped to 50', () => {
    assert.equal(capSearchQuery('a'.repeat(50)), 'a'.repeat(50));
    assert.equal(capSearchQuery('a'.repeat(51)), 'a'.repeat(50));
    assert.equal(capSearchQuery('phone '.repeat(20)).length, 50);
});

test('short and empty searches are untouched', () => {
    assert.equal(capSearchQuery(''), '');
    assert.equal(capSearchQuery('samsung galaxy'), 'samsung galaxy');
});
