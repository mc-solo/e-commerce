/**
 * Posting validation, mirrored from the server rule set in
 * app/Support/ProductPosting.php (issue #85). Same fields, same
 * rules, same plain-language messages on web, API v1 and here.
 * The server stays the backstop; this only saves a round trip
 * and shows every missed required field under its field.
 *
 * Simplified field set (2027-01-02): location, photos,
 * category, title, description, price for every listing.
 * Subcategory only for Electronics, Automotives and Houses
 * (issue #97), required there and never asked for the other
 * six. Brand is Electronics only. Fuel type is Cars only.
 * Negotiable, tenure and condition are removed.
 */

export const TITLE_MIN = 3;
export const TITLE_MAX = 255;
export const DESCRIPTION_MAX = 5000;
export const BRAND_MAX = 255;
export const LOCATION_MAX = 255;
export const PRICE_MAX = 999999999;
export const PHOTOS_MIN = 1;
export const PHOTOS_MAX = 6;
/** Server cap per uploaded (already compressed) photo. */
export const PHOTO_MAX_BYTES = 4 * 1024 * 1024;
/** Client cap on the original photo before compression. */
export const PHOTO_ORIGINAL_MAX_BYTES = 25 * 1024 * 1024;
export const FUEL_TYPES = ['ev', 'petrol', 'diesel', 'hybrid'] as const;

export const POST_MESSAGES = {
    locationRequired: 'Location is required. Choose where the item is.',
    locationMax: 'Location must be 255 characters or less.',
    imagesRequired: 'Add at least one photo.',
    imagesMax: 'A listing can have at most 6 photos.',
    imageType: 'Each photo must be an image file, for example JPG, PNG or WebP.',
    imageMax: 'Each photo must be 4 MB or less. Try a smaller photo.',
    photoOriginalMax: 'That photo is over 25 MB. Pick a photo under 25 MB.',
    titleRequired: 'Title is required.',
    titleMin: 'Title must be at least 3 characters.',
    titleMax: 'Title must be 255 characters or less.',
    categoryRequired: 'Choose a category for this listing.',
    subcategoryRequired: 'Choose a subcategory for this listing.',
    brandMax: 'Brand must be 255 characters or less.',
    brandElectronicsOnly: 'Brand is only for Electronics listings.',
    descriptionMax: 'Description must be 5000 characters or less.',
    priceRequired: 'Price is required.',
    priceNumeric: 'Enter a valid price in ETB, numbers only.',
    priceMin: 'Price cannot be less than ETB 0.',
    priceMax: 'Price must be ETB 999,999,999 or less.',
    fuelRequired: 'Choose the fuel type for a car listing.',
    fuelInvalid: 'Choose a valid fuel type.',
    fuelCarsOnly: 'Fuel type is only for car listings.',
    phoneInvalid:
        'Enter a valid Ethiopian phone number, for example 0912 345 678 (Ethio Telecom) or 0712 345 678 (Safaricom).',
} as const;

export type PostField =
    | 'location'
    | 'images'
    | 'title'
    | 'category_id'
    | 'subcategory_id'
    | 'brand'
    | 'fuel_type'
    | 'description'
    | 'price';

export interface PostValidationInput {
    location: string;
    photoCount: number;
    title: string;
    categoryId: string;
    subcategoryId: string;
    categoryName?: string | null;
    categoryHasSubcategories?: boolean;
    subcategoryName?: string | null;
    brand: string;
    description: string;
    price: string;
    fuelType: string;
}

export type PostErrors = Partial<Record<PostField, string>>;

/** Fields per posting step, location first then photos. */
export const STEP_FIELDS: Record<number, PostField[]> = {
    1: ['location'],
    2: ['images'],
    3: ['title', 'category_id', 'subcategory_id', 'brand', 'fuel_type', 'description'],
    4: ['price'],
    5: ['location', 'images', 'title', 'category_id', 'subcategory_id', 'brand', 'fuel_type', 'description', 'price'],
};

export const FIELD_STEP: Record<PostField, number> = {
    location: 1,
    images: 2,
    title: 3,
    category_id: 3,
    subcategory_id: 3,
    brand: 3,
    fuel_type: 3,
    description: 3,
    price: 4,
};

export const isElectronics = (input: Pick<PostValidationInput, 'categoryName'>) => input.categoryName === 'Electronics';
export const needsFuel = (input: Pick<PostValidationInput, 'categoryName' | 'subcategoryName'>) =>
    input.categoryName === 'Automotives' && input.subcategoryName === 'Cars';

export function validatePostField(field: PostField, input: PostValidationInput): string | null {
    switch (field) {
        case 'location': {
            const v = input.location.trim();
            if (!v) return POST_MESSAGES.locationRequired;
            if (v.length > LOCATION_MAX) return POST_MESSAGES.locationMax;
            return null;
        }
        case 'images':
            if (input.photoCount < PHOTOS_MIN) return POST_MESSAGES.imagesRequired;
            if (input.photoCount > PHOTOS_MAX) return POST_MESSAGES.imagesMax;
            return null;
        case 'title': {
            const v = input.title.trim();
            if (!v) return POST_MESSAGES.titleRequired;
            if (v.length < TITLE_MIN) return POST_MESSAGES.titleMin;
            if (v.length > TITLE_MAX) return POST_MESSAGES.titleMax;
            return null;
        }
        case 'category_id':
            return input.categoryId ? null : POST_MESSAGES.categoryRequired;
        case 'subcategory_id':
            // Only Electronics, Automotives and Houses have
            // subcategories (issue #97). The other six post with
            // category only and are never asked. Also only asked
            // once a category is chosen; the category error
            // already covers the nothing-chosen case, so the
            // seller is not shown two errors for one missed pick.
            if (!input.categoryId || input.categoryHasSubcategories === false) return null;
            return input.subcategoryId ? null : POST_MESSAGES.subcategoryRequired;
        case 'brand': {
            const v = input.brand.trim();
            if (!v) return null;
            if (input.categoryName && !isElectronics(input)) return POST_MESSAGES.brandElectronicsOnly;
            if (v.length > BRAND_MAX) return POST_MESSAGES.brandMax;
            return null;
        }
        case 'fuel_type': {
            const v = input.fuelType.trim();
            if (needsFuel(input) && !v) return POST_MESSAGES.fuelRequired;
            if (v && !(FUEL_TYPES as readonly string[]).includes(v)) return POST_MESSAGES.fuelInvalid;
            if (v && input.categoryName && !needsFuel(input)) return POST_MESSAGES.fuelCarsOnly;
            return null;
        }
        case 'description':
            return input.description.trim().length > DESCRIPTION_MAX ? POST_MESSAGES.descriptionMax : null;
        case 'price': {
            const v = input.price.trim();
            if (!v) return POST_MESSAGES.priceRequired;
            if (!/^\d+(\.\d+)?$/.test(v)) return POST_MESSAGES.priceNumeric;
            const n = Number(v);
            if (!Number.isFinite(n)) return POST_MESSAGES.priceNumeric;
            if (n < 0) return POST_MESSAGES.priceMin;
            if (n > PRICE_MAX) return POST_MESSAGES.priceMax;
            return null;
        }
    }
}

/** Every invalid field at once, never just the first one. */
export function validatePost(input: PostValidationInput, fields: PostField[] = STEP_FIELDS[5]): PostErrors {
    const errors: PostErrors = {};
    for (const field of fields) {
        const message = validatePostField(field, input);
        if (message) errors[field] = message;
    }
    return errors;
}

export function validatePostStep(step: number, input: PostValidationInput): PostErrors {
    return validatePost(input, STEP_FIELDS[step] ?? STEP_FIELDS[5]);
}

export interface PhotoFileLike {
    name: string;
    type: string;
    size: number;
}

/** Check a picked photo before compression/upload. */
export function validatePhotoFile(file: PhotoFileLike): string | null {
    if (!file.type.startsWith('image/')) return POST_MESSAGES.imageType;
    if (file.size > PHOTO_ORIGINAL_MAX_BYTES) return POST_MESSAGES.photoOriginalMax;
    return null;
}

/** Check the compressed photo that will actually be uploaded. */
export function validateCompressedPhoto(file: PhotoFileLike): string | null {
    if (!file.type.startsWith('image/')) return POST_MESSAGES.imageType;
    if (file.size > PHOTO_MAX_BYTES) return POST_MESSAGES.imageMax;
    return null;
}

/**
 * Ethiopian mobile numbers, mirroring app/Support/EthiopianPhone.php.
 * Phone is an account gate at publish (shared through Telegram),
 * not a listing field, but any phone input uses this rule.
 */
export function isValidEthiopianPhone(phone: string): boolean {
    const clean = phone.replace(/[\s\-()]+/g, '').trim();
    return /^(\+251|251|0)?[79]\d{8}$/.test(clean);
}

export function validateEthiopianPhone(phone: string): string | null {
    return isValidEthiopianPhone(phone) ? null : POST_MESSAGES.phoneInvalid;
}
