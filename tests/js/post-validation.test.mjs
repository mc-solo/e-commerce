import assert from 'node:assert/strict';
import { test } from 'node:test';

import {
    POST_MESSAGES,
    validateCompressedPhoto,
    validateEthiopianPhone,
    validatePhotoFile,
    validatePost,
    validatePostStep,
} from '../../resources/js/lib/post-validation.ts';

const valid = {
    location: 'Addis Ababa',
    photoCount: 2,
    title: 'Samsung Galaxy A54',
    categoryId: '1',
    subcategoryId: '2',
    categoryName: 'Electronics',
    subcategoryName: 'Phones',
    brand: 'Samsung',
    description: 'Used one year.',
    price: '25000',
    fuelType: '',
};

test('valid listing passes', () => {
    assert.deepEqual(validatePost(valid), {});
});

test('3 character title is accepted, 2 character title is rejected inline', () => {
    assert.deepEqual(validatePost({ ...valid, title: 'TVs' }), {});
    assert.equal(validatePost({ ...valid, title: 'TV' }).title, 'Title must be at least 3 characters.');
    assert.equal(validatePost({ ...valid, title: '  ab  ' }).title, POST_MESSAGES.titleMin);
    assert.equal(validatePost({ ...valid, title: '' }).title, 'Title is required.');
});

test('submit with missing required fields shows every missed field at once', () => {
    const errors = validatePost({
        location: '',
        photoCount: 0,
        title: '',
        categoryId: '',
        subcategoryId: '',
        categoryName: null,
        subcategoryName: null,
        brand: '',
        description: '',
        price: '',
        fuelType: '',
    });
    assert.deepEqual(Object.keys(errors).sort(), ['category_id', 'images', 'location', 'price', 'title']);
    assert.equal(errors.title, 'Title is required.');
    assert.equal(errors.price, 'Price is required.');
    assert.equal(errors.images, 'Add at least one photo.');
    assert.equal(errors.location, POST_MESSAGES.locationRequired);
    assert.equal(errors.category_id, POST_MESSAGES.categoryRequired);
});

test('a step shows every missed required field on that step', () => {
    const errors = validatePostStep(3, { ...valid, title: '', categoryId: '', subcategoryId: '', categoryName: null, brand: '' });
    assert.deepEqual(Object.keys(errors).sort(), ['category_id', 'title']);
    const withCategory = validatePostStep(3, { ...valid, title: 'ab', subcategoryId: '' });
    assert.deepEqual(Object.keys(withCategory).sort(), ['subcategory_id', 'title']);
});

test('price must be numeric and in a sensible ETB range', () => {
    assert.equal(validatePost({ ...valid, price: '' }).price, POST_MESSAGES.priceRequired);
    assert.equal(validatePost({ ...valid, price: 'abc' }).price, POST_MESSAGES.priceNumeric);
    assert.equal(validatePost({ ...valid, price: '1.2.3' }).price, POST_MESSAGES.priceNumeric);
    assert.equal(validatePost({ ...valid, price: '-5' }).price, POST_MESSAGES.priceNumeric);
    assert.equal(validatePost({ ...valid, price: '1000000000' }).price, POST_MESSAGES.priceMax);
    assert.deepEqual(validatePost({ ...valid, price: '0' }), {});
});

test('photo count is 1 to 6 and photo type and size are checked before upload', () => {
    assert.equal(validatePost({ ...valid, photoCount: 0 }).images, POST_MESSAGES.imagesRequired);
    assert.equal(validatePost({ ...valid, photoCount: 7 }).images, POST_MESSAGES.imagesMax);
    assert.equal(validatePhotoFile({ name: 'a.txt', type: 'text/plain', size: 10 }), POST_MESSAGES.imageType);
    assert.equal(
        validatePhotoFile({ name: 'big.jpg', type: 'image/jpeg', size: 26 * 1024 * 1024 }),
        POST_MESSAGES.photoOriginalMax,
    );
    assert.equal(validatePhotoFile({ name: 'a.jpg', type: 'image/jpeg', size: 1024 }), null);
    assert.equal(
        validateCompressedPhoto({ name: 'a.webp', type: 'image/webp', size: 5 * 1024 * 1024 }),
        POST_MESSAGES.imageMax,
    );
});

test('brand is Electronics only, fuel is Cars only and required there', () => {
    const furniture = { ...valid, categoryName: 'Furniture & Appliances', categoryHasSubcategories: false, subcategoryId: '', subcategoryName: null, brand: 'Samsung' };
    assert.equal(validatePost(furniture).brand, POST_MESSAGES.brandElectronicsOnly);
    assert.deepEqual(validatePost({ ...furniture, brand: '' }), {});

    const car = { ...valid, categoryName: 'Automotives', subcategoryName: 'Cars', brand: '', fuelType: '' };
    assert.equal(validatePost(car).fuel_type, POST_MESSAGES.fuelRequired);
    assert.deepEqual(validatePost({ ...car, fuelType: 'petrol' }), {});
    assert.equal(validatePost({ ...valid, fuelType: 'petrol' }).fuel_type, POST_MESSAGES.fuelCarsOnly);
    assert.equal(validatePost({ ...car, fuelType: 'gas' }).fuel_type, POST_MESSAGES.fuelInvalid);
});

test('description and location length limits', () => {
    assert.equal(validatePost({ ...valid, description: 'x'.repeat(5001) }).description, POST_MESSAGES.descriptionMax);
    assert.deepEqual(validatePost({ ...valid, description: '' }), {});
    assert.equal(validatePost({ ...valid, location: '' }).location, POST_MESSAGES.locationRequired);
});

test('ethiopian phone format', () => {
    for (const ok of ['0912 345 678', '0712-345-678', '+251912345678', '+251 712 345 678', '251912345678', '912345678']) {
        assert.equal(validateEthiopianPhone(ok), null, ok);
    }
    for (const bad of ['', '0812345678', '091234567', '+251812345678', 'phone']) {
        assert.equal(validateEthiopianPhone(bad), POST_MESSAGES.phoneInvalid, bad);
    }
});

test('subcategory is required only for categories that have subcategories', () => {
    // Books posts with category only (issue #97).
    const book = {
        ...valid,
        categoryName: 'Books',
        categoryHasSubcategories: false,
        subcategoryId: '',
        subcategoryName: null,
        brand: '',
    };
    assert.deepEqual(validatePost(book), {});

    // Electronics still requires one.
    const phone = { ...valid, categoryHasSubcategories: true, subcategoryId: '', subcategoryName: null };
    assert.equal(validatePost(phone).subcategory_id, POST_MESSAGES.subcategoryRequired);
});
