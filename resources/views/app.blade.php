<!DOCTYPE html>
<html lang="{{ str_replace('_', '-', app()->getLocale()) }}" class="dark">

<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">

    {{-- Dark only (issue #76): AMOLED black before first paint. --}}
    <style>
        html {
            background-color: #000000;
            color-scheme: dark;
        }
    </style>

    <title inertia>{{ config('app.name', 'Laravel') }}</title>

    <link rel="icon" href="/brand/favicon.svg" type="image/svg+xml">
    <link rel="icon" href="/favicon.ico" sizes="16x16 32x32">
    <link rel="apple-touch-icon" href="/apple-touch-icon.png">
    <link rel="manifest" href="/manifest.webmanifest">
    <meta name="theme-color" content="#000000">
    <meta name="description" content="Buy and sell. Hand to hand. Simple listings from people near you, all over Ethiopia.">
    <meta property="og:site_name" content="ET COM እጅ በእጅ">
    <meta property="og:type" content="website">
    <meta property="og:title" content="ET COM እጅ በእጅ">
    <meta property="og:description" content="Buy and sell. Hand to hand. Simple listings from people near you, all over Ethiopia.">
    <meta property="og:image" content="{{ url('/brand/og-image.png') }}">
    <meta name="twitter:card" content="summary_large_image">
    <meta name="twitter:title" content="ET COM እጅ በእጅ">
    <meta name="twitter:description" content="Buy and sell. Hand to hand. Simple listings from people near you, all over Ethiopia.">
    <meta name="twitter:image" content="{{ url('/brand/og-image.png') }}">

    <link rel="preconnect" href="https://fonts.bunny.net">
    <link href="https://fonts.bunny.net/css?family=instrument-sans:400,500,600,700|noto-sans-ethiopic:400,500,600,700|archivo-black:400" rel="stylesheet" />

    @routes
    @viteReactRefresh
    @vite(['resources/js/app.tsx', "resources/js/pages/{$page['component']}.tsx"])
    @inertiaHead
</head>

<body class="font-sans antialiased">
    @inertia
</body>

</html>