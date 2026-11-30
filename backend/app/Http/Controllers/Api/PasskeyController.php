<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\PasskeyChallenge;
use App\Models\PasskeyCredential;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use lbuchs\WebAuthn\WebAuthn;

class PasskeyController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        return response()->json([
            'data' => $request->user()
                ->passkeyCredentials()
                ->orderByDesc('created_at')
                ->get(),
        ]);
    }

    public function destroy(Request $request, int $id): JsonResponse
    {
        $cred = $request->user()->passkeyCredentials()->findOrFail($id);
        $cred->delete();

        return response()->json(['message' => 'Passkey berhasil dihapus.']);
    }

    public function registerOptions(Request $request): JsonResponse
    {
        $user = $request->user();
        [$rpId, $origin] = $this->resolveRpContext($request);

        // Clean expired challenges
        PasskeyChallenge::where('expires_at', '<', now())->delete();

        $challengeRaw = random_bytes(32);
        $challengeB64 = $this->base64UrlEncode($challengeRaw);

        PasskeyChallenge::create([
            'challenge' => $challengeB64,
            'user_id' => $user->id,
            'type' => 'register',
            'rp_id' => $rpId,
            'origin' => $origin,
            'expires_at' => now()->addMinutes(5),
        ]);

        $exclude = $user->passkeyCredentials->map(fn (PasskeyCredential $c) => [
            'type' => 'public-key',
            'id' => $c->credential_id,
            'transports' => $c->transports ?? ['internal'],
        ])->values()->all();

        $isPromotion = (bool) $request->input('promotion', false);
        $authSelection = [
            'residentKey' => 'required',
            'requireResidentKey' => true,
            'userVerification' => 'preferred',
        ];
        if ($isPromotion) {
            $authSelection['authenticatorAttachment'] = 'platform';
        }

        return response()->json([
            'challenge' => $challengeB64,
            'rp' => [
                'id' => $rpId,
                'name' => config('app.name', 'PlanF'),
            ],
            'user' => [
                'id' => $this->base64UrlEncode('planf-user-' . $user->id),
                'name' => $user->email,
                'displayName' => $user->name,
            ],
            'pubKeyCredParams' => [
                ['type' => 'public-key', 'alg' => -7],
                ['type' => 'public-key', 'alg' => -257],
            ],
            'timeout' => 60000,
            'attestation' => 'none',
            'excludeCredentials' => $exclude,
            'authenticatorSelection' => $authSelection,
        ]);
    }

    public function registerVerify(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'id' => ['required', 'string'],
            'response' => ['required', 'array'],
            'response.clientDataJSON' => ['required', 'string'],
            'response.attestationObject' => ['required', 'string'],
            'response.transports' => ['nullable', 'array'],
            'name' => ['nullable', 'string', 'max:120'],
        ]);

        $user = $request->user();
        $clientDataRaw = $this->base64UrlDecode($validated['response']['clientDataJSON']);
        $clientData = json_decode($clientDataRaw, true);

        if (! is_array($clientData) || empty($clientData['challenge'])) {
            return response()->json(['message' => 'Data clientDataJSON tidak valid.'], 422);
        }

        $challengeRecord = PasskeyChallenge::where('challenge', $clientData['challenge'])
            ->where('user_id', $user->id)
            ->where('type', 'register')
            ->where('expires_at', '>', now())
            ->first();

        if (! $challengeRecord) {
            return response()->json(['message' => 'Sesi pendaftaran passkey kedaluwarsa. Coba lagi.'], 422);
        }

        $challengeRecord->delete();

        try {
            $webAuthn = new WebAuthn(config('app.name', 'PlanF'), $challengeRecord->rp_id, ['none']);
            $attestationRaw = $this->base64UrlDecode($validated['response']['attestationObject']);
            $challengeBin = $this->base64UrlDecode($challengeRecord->challenge);

            // userVerification was 'preferred' -> pass requireUserVerification: false
            $data = $webAuthn->processCreate(
                $clientDataRaw,
                $attestationRaw,
                $challengeBin,
                false,
                true,
                false
            );
        } catch (\Throwable $e) {
            return response()->json([
                'message' => 'Verifikasi passkey gagal: ' . $e->getMessage(),
            ], 422);
        }

        $credIdB64 = $this->base64UrlEncode($data->credentialId);
        $aaguid = isset($data->AAGUID) ? bin2hex($data->AAGUID) : null;

        $credential = PasskeyCredential::updateOrCreate(
            ['credential_id' => $credIdB64],
            [
                'user_id' => $user->id,
                'public_key' => $data->credentialPublicKey,
                'name' => $validated['name'] ?: $this->guessDeviceName($request),
                'transports' => $validated['response']['transports'] ?? ['internal'],
                'aaguid' => $aaguid,
                'counter' => (int) ($data->signatureCounter ?? 0),
                'last_used_at' => now(),
            ]
        );

        return response()->json([
            'message' => 'Login sidik jari / passkey berhasil diaktifkan!',
            'data' => $credential,
        ], 201);
    }

    public function loginOptions(Request $request): JsonResponse
    {
        [$rpId, $origin] = $this->resolveRpContext($request);

        PasskeyChallenge::where('expires_at', '<', now())->delete();

        $challengeRaw = random_bytes(32);
        $challengeB64 = $this->base64UrlEncode($challengeRaw);

        PasskeyChallenge::create([
            'challenge' => $challengeB64,
            'user_id' => null,
            'type' => 'login',
            'rp_id' => $rpId,
            'origin' => $origin,
            'expires_at' => now()->addMinutes(5),
        ]);

        return response()->json([
            'challenge' => $challengeB64,
            'rpId' => $rpId,
            'timeout' => 60000,
            'allowCredentials' => [],
            'userVerification' => 'preferred',
        ]);
    }

    public function loginVerify(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'id' => ['required', 'string'],
            'response' => ['required', 'array'],
            'response.clientDataJSON' => ['required', 'string'],
            'response.authenticatorData' => ['required', 'string'],
            'response.signature' => ['required', 'string'],
        ]);

        $credential = PasskeyCredential::with('user')
            ->where('credential_id', $validated['id'])
            ->first();

        // Explicit 404 when credential is not found so the client can invoke Signal API
        if (! $credential || ! $credential->user) {
            return response()->json(['message' => 'Passkey tidak ditemukan di akun mana pun.'], 404);
        }

        $clientDataRaw = $this->base64UrlDecode($validated['response']['clientDataJSON']);
        $clientData = json_decode($clientDataRaw, true);

        if (! is_array($clientData) || empty($clientData['challenge'])) {
            return response()->json(['message' => 'Data clientDataJSON tidak valid.'], 422);
        }

        $challengeRecord = PasskeyChallenge::where('challenge', $clientData['challenge'])
            ->where('type', 'login')
            ->where('expires_at', '>', now())
            ->first();

        if (! $challengeRecord) {
            return response()->json(['message' => 'Sesi login passkey kedaluwarsa. Coba lagi.'], 422);
        }

        $challengeRecord->delete();

        try {
            $webAuthn = new WebAuthn(config('app.name', 'PlanF'), $challengeRecord->rp_id, ['none']);
            $authDataRaw = $this->base64UrlDecode($validated['response']['authenticatorData']);
            $sigRaw = $this->base64UrlDecode($validated['response']['signature']);
            $challengeBin = $this->base64UrlDecode($challengeRecord->challenge);

            $webAuthn->processGet(
                $clientDataRaw,
                $authDataRaw,
                $sigRaw,
                $credential->public_key,
                $challengeBin,
                $credential->counter,
                false,
                true
            );

            $newCounter = $webAuthn->getSignatureCounter();
            if ($newCounter !== null) {
                $credential->counter = (int) $newCounter;
            }
            $credential->last_used_at = now();
            $credential->save();
        } catch (\Throwable $e) {
            return response()->json([
                'message' => 'Verifikasi sidik jari gagal: ' . $e->getMessage(),
            ], 401);
        }

        $user = $credential->user;
        $expiresAt = now()->addDays(90);
        $token = $user->createToken('planf-passkey', ['*'], $expiresAt)->plainTextToken;

        return response()->json([
            'user' => $user,
            'token' => $token,
            'remember' => true,
            'expires_at' => $expiresAt->toIso8601String(),
        ]);
    }

    /**
     * Resolve WebAuthn RP ID & Origin from the request Origin header (validated against CORS config).
     *
     * @return array{0: string, 1: string}
     */
    private function resolveRpContext(Request $request): array
    {
        $origin = (string) ($request->headers->get('Origin') ?: config('app.url', 'http://localhost:3000'));
        $host = parse_url($origin, PHP_URL_HOST) ?: 'localhost';

        // Validate against allowed origins or patterns
        $allowedOrigins = config('cors.allowed_origins', []);
        $allowedPatterns = config('cors.allowed_origins_patterns', []);

        $isAllowed = in_array($origin, $allowedOrigins, true) || $host === 'localhost' || $host === '127.0.0.1';
        if (! $isAllowed) {
            foreach ($allowedPatterns as $pattern) {
                if (@preg_match($pattern, $origin) === 1) {
                    $isAllowed = true;
                    break;
                }
            }
        }

        if (! $isAllowed) {
            $fallback = $allowedOrigins[0] ?? 'http://localhost:3000';
            $origin = $fallback;
            $host = parse_url($fallback, PHP_URL_HOST) ?: 'localhost';
        }

        return [$host, $origin];
    }

    private function guessDeviceName(Request $request): string
    {
        $ua = (string) $request->userAgent();
        if (str_contains($ua, 'Android')) {
            return 'Android (Sidik Jari / Passkey)';
        }
        if (str_contains($ua, 'Windows')) {
            return 'Windows Hello / Laptop';
        }
        if (str_contains($ua, 'Mac') || str_contains($ua, 'iPhone')) {
            return 'Perangkat Apple (Touch/Face ID)';
        }

        return 'Perangkat Passkey';
    }

    private function base64UrlEncode(string $data): string
    {
        return rtrim(strtr(base64_encode($data), '+/', '-_'), '=');
    }

    private function base64UrlDecode(string $data): string
    {
        $padded = str_pad(strtr($data, '-_', '+/'), strlen($data) % 4 === 0 ? strlen($data) : strlen($data) + (4 - strlen($data) % 4), '=', STR_PAD_RIGHT);

        return (string) base64_decode($padded);
    }
}
