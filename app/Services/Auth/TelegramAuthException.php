<?php

namespace App\Services\Auth;

use RuntimeException;

/**
 * User-facing Telegram login failure. The message is safe to show;
 * details stay in the log.
 */
class TelegramAuthException extends RuntimeException {}
