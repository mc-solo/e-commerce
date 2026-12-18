<?php

namespace App\Support;

use App\Models\Product;

/** Major Ethiopian cities for the location filter, merged with any
 *  location sellers have actually used so nothing is unfilterable. */
class EthiopianCities
{
    public const CITIES = [
        'Addis Ababa', 'Dire Dawa', 'Mekelle', 'Gondar', 'Hawassa',
        'Bahir Dar', 'Adama', 'Jimma', 'Dessie', 'Jijiga', 'Shashamane',
        'Bishoftu', 'Arba Minch', 'Hosaena', 'Harar', 'Dilla', 'Nekemte',
        'Debre Birhan', 'Asella', 'Kombolcha',
    ];

    /** @return string[] */
    public static function all(): array
    {
        $existing = Product::query()
            ->where('is_active', true)
            ->whereNotNull('location')
            ->where('location', '!=', '')
            ->distinct()
            ->pluck('location')
            ->all();

        $merged = array_values(array_unique([...self::CITIES, ...$existing]));
        sort($merged, SORT_NATURAL | SORT_FLAG_CASE);

        return $merged;
    }
}
