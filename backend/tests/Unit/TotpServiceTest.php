<?php

declare(strict_types=1);

namespace Tests\Unit;

use App\Services\TotpService;
use PHPUnit\Framework\TestCase;

final class TotpServiceTest extends TestCase
{
    public function test_rfc_6238_test_vector_for_sha1_six_digit_code(): void
    {
        $service = new TotpService();
        $secret = 'GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ'; // RFC 6238 20-byte test key.
        // Expected 8-digit value at T=59 is 94287082; truncated to 6 digits: 287082.
        self::assertSame('287082', $service->codeAt($secret, 1));
    }

    public function test_secret_has_sufficient_entropy_and_backup_codes_are_unique(): void
    {
        $service = new TotpService();
        self::assertMatchesRegularExpression('/^[A-Z2-7]{32}$/', $service->generateSecret());
        $result = $service->generateRecoveryCodes();
        self::assertCount(8, $result['plain']);
        self::assertCount(8, array_unique($result['plain']));
        self::assertNotContains($result['plain'][0], $result['hashes']);
    }
}
