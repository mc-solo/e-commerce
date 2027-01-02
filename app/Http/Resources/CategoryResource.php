<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class CategoryResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'name' => $this->name,
            'slug' => $this->slug,
            'icon' => $this->icon,
            // Issue #97: false for Fashion & Beauty, Furniture
            // & Appliances, Services, Jobs, Books and Others.
            // Clients hide the subcategory picker for those and
            // post with category only.
            'has_subcategories' => $this->hasSubcategories(),
            'subcategories' => $this->whenLoaded('subcategories', fn () => ($this->forbidsSubcategory() ? collect() : $this->subcategories)->map(fn ($subcategory) => [
                'id' => $subcategory->id,
                'name' => $subcategory->name,
                'slug' => $subcategory->slug ?? null,
            ])->values()),
        ];
    }
}
