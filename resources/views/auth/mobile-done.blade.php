<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <meta name="robots" content="noindex">
    <title>{{ $failed ? 'Sign-in cancelled' : 'Signed in' }} · ET COM</title>
    <link rel="icon" href="/brand/favicon.svg" type="image/svg+xml">
    <style>
        :root { color-scheme: light dark; }
        * { box-sizing: border-box; }
        body {
            margin: 0; min-height: 100dvh; display: grid; place-items: center;
            padding: 24px; font-family: system-ui, -apple-system, "Segoe UI", sans-serif;
            background: #ffffff; color: #171717;
        }
        main { max-width: 360px; width: 100%; text-align: center; }
        img { width: 72px; height: 72px; }
        h1 { font-size: 22px; margin: 20px 0 8px; }
        p { margin: 0 0 28px; line-height: 1.5; color: #525252; }
        a.button {
            display: flex; align-items: center; justify-content: center;
            min-height: 52px; padding: 0 24px; border-radius: 999px;
            background: #ff5e1f; color: #000000; font-size: 16px;
            font-weight: 600; text-decoration: none;
        }
        a.button:active { background: #f04e12; }
        @media (prefers-color-scheme: dark) {
            body { background: #0a0a0a; color: #fafafa; }
            p { color: #a3a3a3; }
        }
    </style>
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
