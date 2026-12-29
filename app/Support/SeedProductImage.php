<?php

namespace App\Support;

use App\Models\ProductImage;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use Throwable;

/**
 * Generates attractive local seed images for factory products so a fresh
 * dev setup looks like a real marketplace instead of broken placeholders.
 *
 * One 800x800 JPEG per product title (plus a 400px thumb) is generated
 * offline with GD: gradient background picked by title hash, decorative
 * shapes, the wrapped title, and a small ET COM label. Files are cached
 * on the image disk under products/seed/ and only regenerated when
 * missing, so seeding 200 products only draws ~15 images.
 */
class SeedProductImage
{
    public const DIRECTORY = 'products/seed';

    /** @var array<string, array{path: string, thumb_path: string, medium_path: string}> */
    private static array $ensured = [];

    /** Gradient pairs [top, bottom] as RGB, picked by title hash. */
    private const PALETTES = [
        [[37, 99, 235], [124, 58, 237]],   // blue -> violet
        [[5, 150, 105], [13, 148, 136]],   // emerald -> teal
        [[234, 88, 12], [220, 38, 38]],    // orange -> red
        [[219, 39, 119], [147, 51, 234]],  // pink -> purple
        [[8, 145, 178], [37, 99, 235]],    // cyan -> blue
        [[202, 138, 4], [234, 88, 12]],    // amber -> orange
        [[22, 163, 74], [101, 163, 13]],   // green -> lime
        [[79, 70, 229], [219, 39, 119]],   // indigo -> pink
        [[13, 148, 136], [8, 145, 178]],   // teal -> cyan
        [[190, 24, 93], [234, 88, 12]],    // rose -> orange
    ];

    public static function slugFor(?string $title): string
    {
        $slug = Str::slug((string) $title);

        return $slug !== '' ? $slug : 'et-com-product';
    }

    public static function pathFor(?string $title): string
    {
        // The owner's black headphones photo is the dev image for
        // this title; -photo suffix so existing generated art in
        // older databases is replaced by the repair seeder.
        if (self::slugFor($title) === 'wireless-bluetooth-headphones') {
            return self::DIRECTORY.'/wireless-bluetooth-headphones-photo.jpg';
        }

        return self::DIRECTORY.'/'.self::slugFor($title).'.jpg';
    }

    public static function thumbPathFor(?string $title): string
    {
        return str_replace('.jpg', '-thumb.jpg', self::pathFor($title));
    }

    /**
     * Make sure the seed image (and thumb) for a title exist on the image
     * disk and return the column values for a product_images row.
     * Failures are swallowed: factories and tests must never break just
     * because GD or the disk is unavailable.
     *
     * @return array{path: string, thumb_path: string, medium_path: string}
     */
    public static function ensureForTitle(?string $title): array
    {
        $title = trim((string) $title) !== '' ? trim((string) $title) : 'ET COM Product';
        $path = self::pathFor($title);
        $thumbPath = self::thumbPathFor($title);
        $values = ['path' => $path, 'thumb_path' => $thumbPath, 'medium_path' => $path];

        try { $root = Storage::disk(ProductImage::disk())->path(''); } catch (Throwable) { $root = ''; }
        $cacheKey = ProductImage::disk().':'.$root.':'.$path;
        if (isset(self::$ensured[$cacheKey])) {
            // The cache outlives a faked or cleared disk in tests;
            // only trust it when the files are really there.
            try {
                $disk = Storage::disk(ProductImage::disk());
                if ($disk->exists($path) && $disk->exists($thumbPath)) {
                    return self::$ensured[$cacheKey];
                }
            } catch (Throwable) {
                return self::$ensured[$cacheKey];
            }
        }

        try {
            $disk = Storage::disk(ProductImage::disk());

            if (! $disk->exists($path) || ! $disk->exists($thumbPath)) {
                [$main, $thumb] = self::render($title);
                if ($main !== null) {
                    $disk->put($path, $main, 'public');
                }
                if ($thumb !== null) {
                    $disk->put($thumbPath, $thumb, 'public');
                }
            }
        } catch (Throwable) {
            // Seed art is cosmetic; never fail seeding or tests for it.
        }

        return self::$ensured[$cacheKey] = $values;
    }

    /**
     * Draw the image. Returns [800px JPEG bytes, 400px JPEG bytes],
     * either may be null when GD is unavailable.
     *
     * @return array{0: ?string, 1: ?string}
     */
    private static function render(string $title): array
    {
        if (! function_exists('imagecreatetruecolor')) {
            return [null, null];
        }

        if (self::slugFor($title) === 'wireless-bluetooth-headphones') {
            $photo = self::renderHeadphonesPhoto();
            if ($photo !== [null, null]) {
                return $photo;
            }
        }

        $size = 800;
        $image = imagecreatetruecolor($size, $size);
        if ($image === false) {
            return [null, null];
        }

        [$top, $bottom] = self::PALETTES[abs(crc32($title)) % count(self::PALETTES)];

        // Vertical gradient.
        for ($y = 0; $y < $size; $y++) {
            $ratio = $y / $size;
            $color = imagecolorallocate(
                $image,
                (int) round($top[0] + ($bottom[0] - $top[0]) * $ratio),
                (int) round($top[1] + ($bottom[1] - $top[1]) * $ratio),
                (int) round($top[2] + ($bottom[2] - $top[2]) * $ratio),
            );
            imageline($image, 0, $y, $size, $y, $color);
        }

        // Soft decorative circles.
        $white = imagecolorallocatealpha($image, 255, 255, 255, 105);
        $whiteSoft = imagecolorallocatealpha($image, 255, 255, 255, 118);
        imagefilledellipse($image, 690, 90, 420, 420, $whiteSoft);
        imagefilledellipse($image, 60, 720, 360, 360, $whiteSoft);
        imagefilledellipse($image, 640, 640, 150, 150, $white);

        // Center card.
        $card = imagecolorallocatealpha($image, 255, 255, 255, 28);
        self::roundedRectangle($image, 90, 215, 710, 610, 36, $card);

        $dark = imagecolorallocate($image, 17, 24, 39);
        $muted = imagecolorallocate($image, 75, 85, 99);
        $boldFont = self::font(bold: true);
        $regularFont = self::font(bold: false);

        // Big initials as a simple icon-like monogram.
        $initials = self::initials($title);
        if ($boldFont !== null) {
            self::centeredText($image, $initials, $boldFont, 92, 345, $dark);
        }

        // Wrapped title.
        $lines = self::wrap($title, 18);
        $y = 445;
        foreach (array_slice($lines, 0, 3) as $line) {
            if ($boldFont !== null) {
                self::centeredText($image, $line, $boldFont, 36, $y, $dark);
            } else {
                imagestring($image, 5, (int) (($size - strlen($line) * 9) / 2), $y - 15, $line, $dark);
            }
            $y += 52;
        }

        // ET COM label pill, top left.
        $pill = imagecolorallocate($image, 217, 4, 41); // brand #D90429
        self::roundedRectangle($image, 42, 42, 232, 98, 28, $pill);
        $labelColor = imagecolorallocate($image, 255, 255, 255); // white on crimson
        if ($boldFont !== null) {
            imagettftext($image, 26, 0, 72, 82, $labelColor, $boldFont, 'ET COM');
        } else {
            imagestring($image, 5, 82, 58, 'ET COM', $labelColor);
        }

        if ($regularFont !== null) {
            $footerColor = imagecolorallocate($image, 255, 255, 255);
            self::centeredText($image, 'Buy and sell in Ethiopia', $regularFont, 24, 700, $footerColor);
        }

        $main = self::jpegBytes($image, 88);

        // 400px thumb.
        $thumbImage = imagecreatetruecolor(400, 400);
        $thumb = null;
        if ($thumbImage !== false) {
            imagecopyresampled($thumbImage, $image, 0, 0, 0, 0, 400, 400, $size, $size);
            $thumb = self::jpegBytes($thumbImage, 85);
            imagedestroy($thumbImage);
        }

        imagedestroy($image);

        return [$main, $thumb];
    }


    /**
     * Center-crop public/headPhones.jpg (the owner's black
     * headphones) to optimized 800px and 400px square JPEGs.
     *
     * @return array{0: ?string, 1: ?string}
     */
    private static function renderHeadphonesPhoto(): array
    {
        $source = public_path('headPhones.jpg');
        if (! is_file($source)) {
            return [null, null];
        }

        $original = @imagecreatefromjpeg($source);
        if ($original === false) {
            return [null, null];
        }

        $width = imagesx($original);
        $height = imagesy($original);
        $side = min($width, $height);
        $srcX = (int) (($width - $side) / 2);
        $srcY = (int) (($height - $side) / 2);

        $make = function (int $size, int $quality) use ($original, $srcX, $srcY, $side): ?string {
            $canvas = imagecreatetruecolor($size, $size);
            if ($canvas === false) {
                return null;
            }
            imagecopyresampled($canvas, $original, 0, 0, $srcX, $srcY, $size, $size, $side, $side);
            $bytes = self::jpegBytes($canvas, $quality);
            imagedestroy($canvas);

            return $bytes;
        };

        $result = [$make(800, 85), $make(400, 82)];
        imagedestroy($original);

        return $result;
    }

    private static function jpegBytes(\GdImage $image, int $quality): ?string
    {
        ob_start();
        $ok = imagejpeg($image, null, $quality);
        $bytes = ob_get_clean();

        return $ok && is_string($bytes) && $bytes !== '' ? $bytes : null;
    }

    private static function roundedRectangle(\GdImage $image, int $x1, int $y1, int $x2, int $y2, int $radius, int $color): void
    {
        imagefilledrectangle($image, $x1 + $radius, $y1, $x2 - $radius, $y2, $color);
        imagefilledrectangle($image, $x1, $y1 + $radius, $x2, $y2 - $radius, $color);
        foreach ([[$x1 + $radius, $y1 + $radius], [$x2 - $radius, $y1 + $radius], [$x1 + $radius, $y2 - $radius], [$x2 - $radius, $y2 - $radius]] as [$cx, $cy]) {
            imagefilledellipse($image, $cx, $cy, $radius * 2, $radius * 2, $color);
        }
    }

    private static function centeredText(\GdImage $image, string $text, string $font, int $size, int $baselineY, int $color): void
    {
        $box = imagettfbbox($size, 0, $font, $text);
        $width = $box === false ? 0 : abs($box[2] - $box[0]);
        $x = (int) ((imagesx($image) - $width) / 2);
        imagettftext($image, $size, 0, $x, $baselineY, $color, $font, $text);
    }

    private static function initials(string $title): string
    {
        $words = preg_split('/\s+/', preg_replace('/[^A-Za-z0-9 ]/', '', $title) ?? '') ?: [];
        $letters = '';
        foreach ($words as $word) {
            if ($word !== '') {
                $letters .= strtoupper($word[0]);
            }
            if (strlen($letters) >= 2) {
                break;
            }
        }

        return $letters !== '' ? $letters : 'ET';
    }

    /** @return list<string> */
    private static function wrap(string $title, int $maxChars): array
    {
        return explode("\n", wordwrap($title, $maxChars, "\n", true));
    }

    private static function font(bool $bold): ?string
    {
        $candidates = $bold
            ? [
                '/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf',
                '/usr/share/fonts/truetype/liberation/LiberationSans-Bold.ttf',
                '/usr/share/fonts/truetype/noto/NotoSans-Bold.ttf',
            ]
            : [
                '/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf',
                '/usr/share/fonts/truetype/liberation/LiberationSans-Regular.ttf',
                '/usr/share/fonts/truetype/noto/NotoSans-Regular.ttf',
            ];

        foreach ($candidates as $candidate) {
            if (is_file($candidate)) {
                return $candidate;
            }
        }

        return null;
    }
}
