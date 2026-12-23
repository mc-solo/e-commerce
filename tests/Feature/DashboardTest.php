<?php

use App\Models\User;

test('guests can browse listings at the root', function () {
    $this->get('/')
        ->assertOk()
        ->assertInertia(fn ($page) => $page->component('home'));
});

test('authenticated users can browse listings at the root', function () {
    $this->actingAs(User::factory()->create());

    $this->get('/')->assertOk();
});

test('old home path redirects to root preserving query string', function () {
    $this->get('/home')->assertRedirect('/');
    $this->get('/home?category_id=3&q=phone')->assertRedirect('/?category_id=3&q=phone');
});
