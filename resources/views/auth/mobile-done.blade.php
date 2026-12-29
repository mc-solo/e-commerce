<!DOCTYPE html>
<html lang="en" class="dark">
<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <meta name="robots" content="noindex">
    {{-- Return to the app on its own (issue #76). The button below
         is only a fallback if the browser blocks the redirect. --}}
    <meta http-equiv="refresh" content="0;url=etcom://auth/{{ $provider }}">
    <title>{{ $failed ? 'Sign-in cancelled' : 'Signed in' }} · ET COM</title>
    <link rel="icon" href="/brand/favicon.svg" type="image/svg+xml">
    <style>
        :root { color-scheme: dark; }
        * { box-sizing: border-box; }
        body {
            margin: 0; min-height: 100dvh; display: grid; place-items: center;
            padding: 24px; font-family: system-ui, -apple-system, "Segoe UI", sans-serif;
            background: #000000; color: #fafafa;
        }
        main { max-width: 360px; width: 100%; text-align: center; }
        img { width: 72px; height: 72px; }
        h1 { font-size: 22px; margin: 20px 0 8px; }
        p { margin: 0 0 28px; line-height: 1.5; color: #a3a3a3; }
        a.button {
            display: flex; align-items: center; justify-content: center;
            min-height: 52px; padding: 0 24px; border-radius: 999px;
            background: #d90429; color: #ffffff; font-size: 16px;
            font-weight: 600; text-decoration: none;
        }
        a.button:active { background: #b00320; }
    </style>
    <script>
        // Same return as the meta refresh, for browsers that run
        // script first. replace() keeps this page out of history.
        window.location.replace('etcom://auth/{{ $provider }}');
    </script>
</head>
<body>
    <main>
        <img src="/brand/logo-mark.svg" alt="ET COM">
        <h1>{{ $failed ? 'Sign-in cancelled' : 'You are signed in' }}</h1>
        <p>{{ $message }}</p>
        <a class="button" href="etcom://auth/{{ $provider }}">Open ET COM</a>
    </main>
</body>
</html>
