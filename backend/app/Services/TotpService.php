<?php

declare(strict_types=1);

namespace App\Services;

use App\Models\User;
use Illuminate\Support\Facades\DB;

/** RFC 6238, SHA-1, 6 digits, 30-second intervals. */
final class TotpService
{
    private const ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';

    public function generateSecret(): string
    {
        $bytes = random_bytes(20);
        $bits = '';
        foreach (str_split($bytes) as $byte) {
            $bits .= str_pad(decbin(ord($byte)), 8, '0', STR_PAD_LEFT);
        }

        $output = '';
        foreach (str_split($bits, 5) as $chunk) {
            $output .= self::ALPHABET[bindec(str_pad($chunk, 5, '0', STR_PAD_RIGHT))];
        }

        return $output;
    }

    public function provisioningUri(string $email, string $secret): string
    {
        $label = rawurlencode('Team AI Hub:'.$email);

        return 'otpauth://totp/'.$label.'?secret='.$secret.'&issuer=Team%20AI%20Hub&algorithm=SHA1&digits=6&period=30';
    }

    public function codeAt(string $secret, int $step): string
    {
        $binary = $this->decodeSecret($secret);
        $counter = pack('N2', intdiv($step, 4294967296), $step % 4294967296);
        $hash = hash_hmac('sha1', $counter, $binary, true);
        $offset = ord($hash[strlen($hash) - 1]) & 0x0F;
        $value = unpack('N', substr($hash, $offset, 4))[1] & 0x7FFFFFFF;

        return str_pad((string) ($value % 1000000), 6, '0', STR_PAD_LEFT);
    }

    public function matchingStep(string $secret, string $code, ?int $after = null): ?int
    {
        if (! preg_match('/^[0-9]{6}$/D', $code)) {
            return null;
        }

        $nowStep = intdiv(time(), 30);
        for ($offset = -1; $offset <= 1; $offset++) {
            $step = $nowStep + $offset;
            if ($after !== null && $step <= $after) {
                continue;
            }
            if (hash_equals($this->codeAt($secret, $step), $code)) {
                return $step;
            }
        }

        return null;
    }

    /**
     * Consumes a unique TOTP time step or a single-use backup code atomically.
     * Backup codes are stored as SHA-256 hashes, never as plaintext.
     */
    public function consume(User $user, string $code): bool
    {
        return DB::transaction(function () use ($user, $code): bool {
            /** @var User|null $locked */
            $locked = User::query()->lockForUpdate()->find($user->id);
            if (! $locked?->hasTwoFactor()) {
                return false;
            }

            $step = $this->matchingStep((string) $locked->two_factor_secret, $code, $locked->two_factor_last_used_step);
            if ($step !== null) {
                $locked->two_factor_last_used_step = $step;
                $locked->save();
                return true;
            }

            $codes = $locked->two_factor_recovery_codes ?? [];
            $hashed = hash('sha256', strtoupper(preg_replace('/[^A-Z0-9]/i', '', $code)));
            foreach ($codes as $index => $candidate) {
                if (hash_equals((string) $candidate, $hashed)) {
                    unset($codes[$index]);
                    $locked->two_factor_recovery_codes = array_values($codes);
                    $locked->save();
                    return true;
                }
            }

            return false;
        });
    }

    /** @return array{plain: list<string>, hashes: list<string>} */
    public function generateRecoveryCodes(): array
    {
        $plain = [];
        $hashes = [];
        for ($i = 0; $i < 8; $i++) {
            $value = strtoupper(bin2hex(random_bytes(5)));
            $plain[] = substr($value, 0, 5).'-'.substr($value, 5, 5);
            $hashes[] = hash('sha256', $value);
        }

        return ['plain' => $plain, 'hashes' => $hashes];
    }

    private function decodeSecret(string $secret): string
    {
        $bits = '';
        foreach (str_split(strtoupper(rtrim($secret, '='))) as $character) {
            $pos = strpos(self::ALPHABET, $character);
            if ($pos === false) {
                throw new \InvalidArgumentException('Invalid Base32 secret.');
            }
            $bits .= str_pad(decbin($pos), 5, '0', STR_PAD_LEFT);
        }
        $binary = '';
        foreach (str_split(substr($bits, 0, intdiv(strlen($bits), 8) * 8), 8) as $chunk) {
            $binary .= chr(bindec($chunk));
        }

        return $binary;
    }
}
