<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <title>Your ET COM verification code</title>
</head>
<body style="font-family: Arial, Helvetica, sans-serif; color: #1a1a1a; margin: 0; padding: 0;">
    <div style="height: 6px; background: #FF5E1F;"></div>
    <div style="max-width: 480px; margin: 0 auto; padding: 24px;">
        <img src="{{ url('/brand/logo.svg') }}" alt="ET COM እጅ በእጅ" width="180" style="display: block; margin: 0 0 24px;">
        <h1 style="font-size: 20px; letter-spacing: -0.02em; margin: 0 0 16px;">Your verification code</h1>
        <p style="margin: 0 0 16px; color: #555555;">Use this code to verify your account:</p>
        <p style="font-size: 32px; font-weight: bold; letter-spacing: 6px; margin: 0 0 16px;">{{ $code }}</p>
        <p style="margin: 0 0 16px; color: #555555;">The code expires in {{ $expiresInMinutes }} minutes. If you did not create an ET COM account, you can ignore this email.</p>
        <p style="margin: 24px 0 0; padding-top: 16px; border-top: 1px solid #e5e5e5; color: #777777; font-size: 13px;">ET COM · እጅ በእጅ · Buy and sell in Ethiopia</p>
    </div>
</body>
</html>
