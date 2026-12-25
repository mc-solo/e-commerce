<?php

namespace App\Services\Auth;

use RuntimeException;

/**
 * User-facing Google login failure. The message is safe to show;
 * details stay in the log.
 */
class GoogleAuthException extends RuntimeException {}
