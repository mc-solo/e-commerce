<?php

return [

    /*
    |--------------------------------------------------------------------------
    | Third Party Services
    |--------------------------------------------------------------------------
    |
    | This file is for storing the credentials for third party services such
    | as Mailgun, Postmark, AWS and more. This file provides the de facto
    | location for this type of information, allowing packages to have
    | a conventional file to locate the various service credentials.
    |
    */

    'postmark' => [
        'token' => env('POSTMARK_TOKEN'),
    ],

    'ses' => [
        'key' => env('AWS_ACCESS_KEY_ID'),
        'secret' => env('AWS_SECRET_ACCESS_KEY'),
        'region' => env('AWS_DEFAULT_REGION', 'us-east-1'),
    ],

    'resend' => [
        'key' => env('RESEND_KEY'),
    ],

    // Telegram login. Create a bot with @BotFather, then Bot
    // Settings > Web Login: register the site origin (used by the
    // official Login library popup, the primary web flow) and the
    // /auth/telegram/callback redirect URL (manual OIDC fallback),
    // and copy the Client ID and Secret shown there. The client ID
    // is public and shared with the login pages; the secret lives
    // in .env only.
    'telegram' => [
        'client_id' => env('TELEGRAM_CLIENT_ID'),
        'client_secret' => env('TELEGRAM_CLIENT_SECRET'),
        'redirect' => env('TELEGRAM_REDIRECT_URI'),
        'issuer' => env('TELEGRAM_ISSUER', 'https://oauth.telegram.org'),
        'auth_url' => env('TELEGRAM_AUTH_URL', 'https://oauth.telegram.org/auth'),
        'token_url' => env('TELEGRAM_TOKEN_URL', 'https://oauth.telegram.org/token'),
        'jwks_url' => env('TELEGRAM_JWKS_URL', 'https://oauth.telegram.org/.well-known/jwks.json'),
    ],

    // Google login. In Google Cloud Console: OAuth consent screen
    // (External, app name ET COM, scopes openid email profile),
    // then a Web application OAuth client with authorized origin
    // https://etcom.thephoneboss.net and redirect URI
    // https://etcom.thephoneboss.net/auth/google/callback. The
    // client ID and secret live in the server .env only; never
    // commit real values. See docs/API.md for the full setup.
    'google' => [
        'client_id' => env('GOOGLE_CLIENT_ID'),
        'client_secret' => env('GOOGLE_CLIENT_SECRET'),
        'redirect' => env('GOOGLE_REDIRECT_URI'),
        'auth_url' => env('GOOGLE_AUTH_URL', 'https://accounts.google.com/o/oauth2/v2/auth'),
        'token_url' => env('GOOGLE_TOKEN_URL', 'https://oauth2.googleapis.com/token'),
        'jwks_url' => env('GOOGLE_JWKS_URL', 'https://www.googleapis.com/oauth2/v3/certs'),
    ],

    'slack' => [
        'notifications' => [
            'bot_user_oauth_token' => env('SLACK_BOT_USER_OAUTH_TOKEN'),
            'channel' => env('SLACK_BOT_USER_DEFAULT_CHANNEL'),
        ],
    ],

];
