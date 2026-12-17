<?php

use App\Support\EthiopianPhone;

test('ethiopian phone numbers are normalized to +251 format', function (string $input, string $expected) {
    expect(EthiopianPhone::normalize($input))->toBe($expected);
})->with([
    ['0912345678', '+251912345678'],
    ['0912 345 678', '+251912345678'],
    ['0912-345-678', '+251912345678'],
    ['0712345678', '+251712345678'],
    ['0712 345 678', '+251712345678'],
    ['+251912345678', '+251912345678'],
    ['+251 912 345 678', '+251912345678'],
    ['+251712345678', '+251712345678'],
    ['251912345678', '+251912345678'],
    ['912345678', '+251912345678'],
]);

test('invalid phone numbers are rejected', function (?string $input) {
    expect(EthiopianPhone::normalize($input))->toBeNull()
        ->and(EthiopianPhone::isValid($input))->toBeFalse();
})->with([
    '+1 (555) 123-4567',
    '0812345678',
    '091234567',
    '09123456789',
    '+251812345678',
    'abcdefghij',
    '',
    null,
]);
