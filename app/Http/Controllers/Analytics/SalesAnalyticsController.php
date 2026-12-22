<?php

namespace App\Http\Controllers\Analytics;
use App\Http\Controllers\Controller;
use App\Models\Product;
use App\Models\User;
use Inertia\Inertia;
use Illuminate\Support\Facades\Auth;

class SalesAnalyticsController extends Controller
{
    /**
     * Display a paginated list of products with their images
     * Only shows products belonging to the authenticated user
     * 
     * @return \Inertia\Response
     */
    public function index()
    {   

        // get all items posted by the user
        // Ads are gone after 30 days, so expired ones are not
        // listed here either; text metadata lives in the admin archive.
        $products = Product::with('images')
            ->where('user_id', auth()->id())
            ->notExpired()
            ->latest()
            ->paginate(10);

        // get the count of items posted by the user
        function get_total_items_posted_so_far() {
            return  $total_items_posted_so_far = User::where('id', Auth::user()->id)->first()->total_items_posted_so_far;
        }
        
       

        $total_items_posted_so_far = get_total_items_posted_so_far();
        $item_data = [
            'items' => $products,
            'total_items_posted_so_far' => $total_items_posted_so_far,
        ];
        // dd($item_data);
        return Inertia::render('user/sales-insights', ['item_data' => $item_data]);
    }

    public function update($id) {
        $product = Product::with('images')->findOrFail($id);
        return Inertia::render('Products/edit-form', ['product' => $product]);
    }

    

    
   


   
}
