<?php

namespace App\Http\Controllers\Auth;

use App\Http\Controllers\Controller;
use Illuminate\Http\Request;
use Laravel\Socialite\Facades\Socialite;
use App\Models\User;
use Illuminate\Support\Facades\Auth;
use GuzzleHttp\Client;
use Illuminate\Support\Str;
class OAuthController extends Controller
{
    public function redirectToGoogle() 
    {
        
        return Socialite::driver('google')
        ->scopes([
            'openid',
            'profile',
            'email',
        ])
        ->redirect();
    }


    public function handleGoogleCallback()
    {
        try {
            // grabs the user from socialite
            $googleUser = Socialite::driver('google')->user();

            // pull out the ff fields from the googleUser object
            $googleId = $googleUser->getId();
            $name = $googleUser->getName();
            $email = $googleUser->getEmail();
            $avatarUrl = $googleUser->getAvatar();
            $accessToken = $googleUser->token;
            $refreshToken = $googleUser->refreshToken;

            // we'll later ask the user to enter their phone no since google is not giving it on test mode.
            // find or create the user
            $user = User::updateOrCreate(
                // this one checks if the user already exists by googleId and updates the user if it does
                [
                    'googleId' => $googleId,
                ],
                [
                    'name' => $name,
                    'email' => $email,
                    'avatarUrl' => $avatarUrl,
                    'google_token' => $accessToken,
                    'google_refresh_token' => $refreshToken,
                    'password' => bcrypt(Str::random(8)),
                ]
            );

            // dd($user);

            Auth::login($user);

            return redirect()->intended(route('home'));

        } catch(\Exception $e) {
            \Log::error('Google Auth Error: ' . $e->getMessage());
            return redirect('/login')->with('error', 'Google login failed');
        }
    }
}
