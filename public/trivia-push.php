<?php
/**
 * 3VIA-GO Web Push (VAPID ES256) + Email fallback helper.
 * Zero external dependencies — uses PHP's built-in OpenSSL & cURL.
 */

function b64u($bin) {
    return rtrim(strtr(base64_encode($bin), '+/', '-_'), '=');
}

function vapid_keys($dataDir) {
    $file = $dataDir . '/vapid.json';
    if (file_exists($file)) {
        $d = json_decode(@file_get_contents($file), true);
        if (!empty($d['publicKey']) && !empty($d['privatePem'])) return $d;
    }
    if (!function_exists('openssl_pkey_new')) return null;
    $res = @openssl_pkey_new(['private_key_type' => OPENSSL_KEYTYPE_EC, 'curve_name' => 'prime256v1']);
    if (!$res) return null;
    $det = openssl_pkey_get_details($res);
    if (empty($det['ec']['x']) || empty($det['ec']['y'])) return null;
    $x = str_pad($det['ec']['x'], 32, "\0", STR_PAD_LEFT);
    $y = str_pad($det['ec']['y'], 32, "\0", STR_PAD_LEFT);
    $pub = b64u("\x04" . $x . $y);
    openssl_pkey_export($res, $pem);
    $out = ['publicKey' => $pub, 'privatePem' => $pem];
    @file_put_contents($file, json_encode($out, JSON_PRETTY_PRINT));
    return $out;
}

function der_to_raw_sig($der) {
    $pos = 0;
    if (ord($der[$pos++]) !== 0x30) return null;
    $len = ord($der[$pos++]);
    if ($len & 0x80) $pos += ($len & 0x7f);
    if (ord($der[$pos++]) !== 0x02) return null;
    $rLen = ord($der[$pos++]);
    $r = substr($der, $pos, $rLen); $pos += $rLen;
    if (ord($der[$pos++]) !== 0x02) return null;
    $sLen = ord($der[$pos++]);
    $s = substr($der, $pos, $sLen);
    $r = str_pad(ltrim($r, "\0"), 32, "\0", STR_PAD_LEFT);
    $s = str_pad(ltrim($s, "\0"), 32, "\0", STR_PAD_LEFT);
    return $r . $s;
}

function send_vapid_ping($endpoint, $dataDir) {
    $keys = vapid_keys($dataDir);
    if (!$keys || !function_exists('curl_init')) return false;
    $u = parse_url($endpoint);
    if (empty($u['scheme']) || empty($u['host'])) return false;
    $aud = $u['scheme'] . '://' . $u['host'] . (!empty($u['port']) ? ':' . $u['port'] : '');
    $hdr = b64u(json_encode(['typ' => 'JWT', 'alg' => 'ES256']));
    $pay = b64u(json_encode(['aud' => $aud, 'exp' => time() + 43200, 'sub' => 'mailto:notifications@chillon.top']));
    $input = "$hdr.$pay";
    $sigDer = '';
    if (!@openssl_sign($input, $sigDer, $keys['privatePem'], OPENSSL_ALGO_SHA256)) return false;
    $raw = der_to_raw_sig($sigDer);
    if (!$raw) return false;
    $jwt = $input . '.' . b64u($raw);

    $ch = curl_init($endpoint);
    curl_setopt_array($ch, [
        CURLOPT_POST => true,
        CURLOPT_POSTFIELDS => '',
        CURLOPT_RETURNTRANSFER => true,
        CURLOPT_CONNECTTIMEOUT => 2,
        CURLOPT_TIMEOUT => 2,
        CURLOPT_HTTPHEADER => [
            'TTL: 86400',
            'Content-Length: 0',
            'Authorization: vapid t=' . $jwt . ', k=' . $keys['publicKey']
        ]
    ]);
    curl_exec($ch);
    $code = (int)curl_getinfo($ch, CURLINFO_HTTP_CODE);
    curl_close($ch);
    return $code >= 200 && $code < 300;
}

function send_rank_email($toEmail, $toName, $subject, $bodyText, $dataDir) {
    if (!$toEmail || !filter_var($toEmail, FILTER_VALIDATE_EMAIL)) return false;
    $cfgFile = $dataDir . '/email_config.json';
    $cfg = file_exists($cfgFile) ? (json_decode(@file_get_contents($cfgFile), true) ?: []) : [];
    $from = $cfg['smtp_from'] ?? 'notifications@chillon.top';
    $fromName = '3VIA-GO Trivia';
    $html = '<div style="font-family:system-ui,sans-serif;max-width:520px;margin:0 auto;padding:24px;background:#0b0820;color:#fff;border-radius:16px">'
        . '<h2 style="color:#fbbf24;margin:0 0 12px">3VIA-GO · Weekly Leaderboard</h2>'
        . '<p style="font-size:15px;line-height:1.6;color:#e2e8f0">' . htmlspecialchars($bodyText, ENT_QUOTES, 'UTF-8') . '</p>'
        . '<a href="https://3viago.com/" style="display:inline-block;margin-top:16px;padding:12px 22px;background:#fbbf24;color:#0f172a;font-weight:800;text-decoration:none;border-radius:12px">Reclaim Your Spot →</a>'
        . '</div>';

    if (!empty($cfg['resend_api_key']) && function_exists('curl_init')) {
        $ch = curl_init('https://api.resend.com/emails');
        curl_setopt_array($ch, [
            CURLOPT_POST => true,
            CURLOPT_RETURNTRANSFER => true,
            CURLOPT_CONNECTTIMEOUT => 2,
            CURLOPT_TIMEOUT => 3,
            CURLOPT_HTTPHEADER => ['Authorization: Bearer ' . $cfg['resend_api_key'], 'Content-Type: application/json'],
            CURLOPT_POSTFIELDS => json_encode(['from' => "$fromName <$from>", 'to' => [$toEmail], 'subject' => $subject, 'html' => $html])
        ]);
        curl_exec($ch);
        $code = (int)curl_getinfo($ch, CURLINFO_HTTP_CODE);
        curl_close($ch);
        if ($code >= 200 && $code < 300) return true;
    }

    $headers = "MIME-Version: 1.0\r\nContent-type: text/html; charset=UTF-8\r\nFrom: $fromName <$from>\r\n";
    return @mail($toEmail, $subject, $html, $headers);
}
