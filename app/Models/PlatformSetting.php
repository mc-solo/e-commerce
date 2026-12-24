<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

/**
 * Key/value platform settings managed by admins. Values are
 * stored JSON-encoded so strings, numbers, booleans and lists
 * round-trip with their type intact.
 */
class PlatformSetting extends Model
{
    protected $fillable = ['key', 'value'];

    /** @return array<string, mixed> All settings as key => value. */
    public static function allAsArray(): array
    {
        return self::query()->orderBy('key')->get()
            ->mapWithKeys(fn (self $row) => [$row->key => self::decode($row->value)])
            ->all();
    }

    /** @param array<string, mixed> $settings */
    public static function setMany(array $settings): void
    {
        foreach ($settings as $key => $value) {
            self::updateOrCreate(
                ['key' => (string) $key],
                ['value' => $value === null ? null : json_encode($value)],
            );
        }
    }

    private static function decode(?string $value): mixed
    {
        if ($value === null) {
            return null;
        }
        $decoded = json_decode($value, true);

        return json_last_error() === JSON_ERROR_NONE ? $decoded : $value;
    }
}
