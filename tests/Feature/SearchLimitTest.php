<?php

beforeEach(function () {
    config(['scout.driver' => 'database']);
});

test('product search accepts 50 characters and rejects 51', function () {
    $this->getJson('/api/v1/products?q='.str_repeat('a', 50))->assertOk();

    $this->getJson('/api/v1/products?q='.str_repeat('a', 51))
        ->assertUnprocessable()
        ->assertJsonPath('errors.q.0', 'Search must be 50 characters or less.');
});

test('search suggestions accepts 50 characters and rejects 51', function () {
    $this->getJson('/api/v1/search/suggestions?q='.str_repeat('a', 50))->assertOk();

    $this->getJson('/api/v1/search/suggestions?q='.str_repeat('a', 51))
        ->assertUnprocessable()
        ->assertJsonPath('errors.q.0', 'Search must be 50 characters or less.');
});

test('web home drops an over-long search instead of erroring', function () {
    $this->get('/?q='.str_repeat('a', 51))
        ->assertOk()
        ->assertInertia(fn ($page) => $page->component('home')
            ->where('search', '')
            ->where('filters.q', ''));
});
