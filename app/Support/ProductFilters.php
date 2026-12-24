<?php

namespace App\Support;

use App\Models\Product;
use Illuminate\Contracts\Pagination\LengthAwarePaginator;
use Illuminate\Database\Eloquent\Builder as EloquentBuilder;
use Laravel\Scout\Builder as ScoutBuilder;

/**
 * One shared filter implementation for the web home grid and the
 * API v1 product list, so both always return identical results.
 * Search goes through Scout (Meilisearch in production, database
 * driver locally); filters are applied as Scout wheres for
 * Meilisearch and as Eloquent constraints in the query callback,
 * which is the path the database driver uses.
 */
class ProductFilters
{
    public const SORTS = ['newest', 'price_asc', 'price_desc'];

    public const CONDITIONS = ['new', 'used', 'refurbished'];

    public const TENURES = ['rent', 'sale'];

    public const FUEL_TYPES = ['ev', 'petrol', 'diesel', 'hybrid'];

    public function __construct(
        public string $q = '',
        public ?int $categoryId = null,
        public ?int $subcategoryId = null,
        public ?string $location = null,
        public ?float $minPrice = null,
        public ?float $maxPrice = null,
        public ?string $condition = null,
        public string $sort = 'newest',
        public ?string $tenure = null,
        public ?string $fuelType = null,
    ) {}

    public static function rules(): array
    {
        return [
            'q' => 'nullable|string|max:255',
            'category_id' => 'nullable|integer|min:1',
            'subcategory_id' => 'nullable|integer|min:1',
            'location' => 'nullable|string|max:255',
            'min_price' => 'nullable|numeric|min:0',
            'max_price' => 'nullable|numeric|min:0',
            'condition' => 'nullable|in:'.implode(',', self::CONDITIONS),
            'sort' => 'nullable|in:'.implode(',', self::SORTS),
            'tenure' => 'nullable|in:'.implode(',', self::TENURES),
            'fuel_type' => 'nullable|in:'.implode(',', self::FUEL_TYPES),
        ];
    }

    public static function fromValidated(array $v): self
    {
        $min = isset($v['min_price']) && $v['min_price'] !== '' ? (float) $v['min_price'] : null;
        $max = isset($v['max_price']) && $v['max_price'] !== '' ? (float) $v['max_price'] : null;
        if ($min !== null && $max !== null && $min > $max) {
            [$min, $max] = [$max, $min];
        }

        return new self(
            q: trim((string) ($v['q'] ?? '')),
            categoryId: ! empty($v['category_id']) ? (int) $v['category_id'] : null,
            subcategoryId: ! empty($v['subcategory_id']) ? (int) $v['subcategory_id'] : null,
            location: ! empty($v['location']) ? trim((string) $v['location']) : null,
            minPrice: $min,
            maxPrice: $max,
            condition: $v['condition'] ?? null,
            sort: in_array($v['sort'] ?? null, self::SORTS, true) ? $v['sort'] : 'newest',
            tenure: in_array($v['tenure'] ?? null, self::TENURES, true) ? $v['tenure'] : null,
            fuelType: in_array($v['fuel_type'] ?? null, self::FUEL_TYPES, true) ? $v['fuel_type'] : null,
        );
    }

    /** Web: invalid values are dropped instead of erroring the page. */
    public static function fromRequestLenient(array $input): self
    {
        $clean = [];
        foreach (self::rules() as $key => $_) {
            if (isset($input[$key]) && $input[$key] !== '') {
                $clean[$key] = $input[$key];
            }
        }
        $validator = \Illuminate\Support\Facades\Validator::make($clean, self::rules());
        if ($validator->fails()) {
            foreach (array_keys($validator->errors()->toArray()) as $bad) {
                unset($clean[$bad]);
            }
        }

        return self::fromValidated($clean);
    }

    public function toArray(): array
    {
        return array_filter([
            'q' => $this->q !== '' ? $this->q : null,
            'category_id' => $this->categoryId,
            'subcategory_id' => $this->subcategoryId,
            'location' => $this->location,
            'min_price' => $this->minPrice,
            'max_price' => $this->maxPrice,
            'condition' => $this->condition,
            'sort' => $this->sort !== 'newest' ? $this->sort : null,
            'tenure' => $this->tenure,
            'fuel_type' => $this->fuelType,
        ], fn ($v) => $v !== null);
    }

    public function cacheKey(string $prefix, int $page, int $perPage): string
    {
        return $prefix.'.'.md5(json_encode([$this->toArray(), $this->sort, $page, $perPage]));
    }

    public function applyToQuery(EloquentBuilder $query): EloquentBuilder
    {
        return $query
            ->where('is_active', true)
            ->publiclyVisible()
            ->notExpired()
            ->when($this->categoryId, fn ($q) => $q->where('category_id', $this->categoryId))
            ->when($this->subcategoryId, fn ($q) => $q->where('subcategory_id', $this->subcategoryId))
            ->when($this->location, fn ($q) => $q->where('location', $this->location))
            ->when($this->condition, fn ($q) => $q->where('condition', $this->condition))
            ->when($this->tenure, fn ($q) => $q->where('tenure', $this->tenure))
            ->when($this->fuelType, fn ($q) => $q->where('fuel_type', $this->fuelType))
            ->when($this->minPrice !== null, fn ($q) => $q->where('price', '>=', $this->minPrice))
            ->when($this->maxPrice !== null, fn ($q) => $q->where('price', '<=', $this->maxPrice));
    }

    public function applySortToQuery(EloquentBuilder $query): EloquentBuilder
    {
        // Featured listings first within the chosen sort, so price
        // sorts stay price ordered inside each group.
        $query->orderByDesc('is_featured');

        return match ($this->sort) {
            'price_asc' => $query->orderBy('price')->orderByDesc('created_at'),
            'price_desc' => $query->orderByDesc('price')->orderByDesc('created_at'),
            default => $query->latest(),
        };
    }

    public function applyToSearch(ScoutBuilder $search): ScoutBuilder
    {
        $search->where('is_active', true);
        $search->where('moderation_status', 'visible');
        $search->where('expires_at', '>', now()->timestamp);
        if ($this->categoryId) {
            $search->where('category_id', $this->categoryId);
        }
        if ($this->subcategoryId) {
            $search->where('subcategory_id', $this->subcategoryId);
        }
        if ($this->location) {
            $search->where('location', $this->location);
        }
        if ($this->condition) {
            $search->where('condition', $this->condition);
        }
        if ($this->tenure) {
            $search->where('tenure', $this->tenure);
        }
        if ($this->fuelType) {
            $search->where('fuel_type', $this->fuelType);
        }
        if ($this->minPrice !== null) {
            $search->where('price', '>=', $this->minPrice);
        }
        if ($this->maxPrice !== null) {
            $search->where('price', '<=', $this->maxPrice);
        }
        $search->orderBy('is_featured', 'desc');
        match ($this->sort) {
            'price_asc' => $search->orderBy('price', 'asc'),
            'price_desc' => $search->orderBy('price', 'desc'),
            default => $search->orderBy('created_at', 'desc'),
        };

        return $search;
    }

    /**
     * Paginate with identical results on both Scout drivers.
     * $select/$with shape the hydrated models for web vs API.
     */
    public function paginate(int $perPage, int $page, array $select, array $with): LengthAwarePaginator
    {
        if ($this->q !== '') {
            try {
                $search = $this->applyToSearch(Product::search($this->q));
                $search->query(fn ($query) => $this->applySortToQuery(
                    $this->applyToQuery($query->select($select)->with($with))
                ));

                return $search->paginate($perPage, 'page', $page);
            } catch (\Throwable $e) {
                // Search engine unreachable (e.g. SCOUT_DRIVER=
                // meilisearch locally with no server): fall back to
                // a plain database search instead of a 500 page.
                \Illuminate\Support\Facades\Log::warning('Search engine unavailable, database fallback', [
                    'error' => $e->getMessage(),
                ]);
                $term = '%'.$this->q.'%';
                $query = $this->applySortToQuery(
                    $this->applyToQuery(Product::query()->select($select)->with($with))
                        ->where(fn ($q) => $q->where('title', 'like', $term)
                            ->orWhere('brand', 'like', $term)
                            ->orWhere('description', 'like', $term)
                            ->orWhere('category_name', 'like', $term)
                            ->orWhere('location', 'like', $term))
                );

                return $query->paginate($perPage, ['*'], 'page', $page);
            }
        }

        $query = $this->applySortToQuery(
            $this->applyToQuery(Product::query()->select($select)->with($with))
        );

        return $query->paginate($perPage, ['*'], 'page', $page);
    }

    /** Filter facets for the sheet: locations and category counts. */
    public static function facets(): array
    {
        return CatalogCache::rememberProducts('facets', 3600, function () {
            $categories = \App\Models\Category::query()
                ->with('subcategories:id,category_id,name')
                ->orderBy('position')
                ->get(['id', 'name', 'slug'])
                ->map(fn ($c) => [
                    'id' => $c->id,
                    'name' => $c->name,
                    'slug' => $c->slug,
                    'products_count' => Product::where('is_active', true)->publiclyVisible()->notExpired()->where('category_id', $c->id)->count(),
                    'subcategories' => $c->subcategories->map(fn ($s) => ['id' => $s->id, 'name' => $s->name])->all(),
                ])->all();

            return [
                'locations' => EthiopianCities::all(),
                'categories' => $categories,
                'conditions' => self::CONDITIONS,
                'sorts' => self::SORTS,
                'tenures' => self::TENURES,
                'fuel_types' => self::FUEL_TYPES,
            ];
        });
    }
}
