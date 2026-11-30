<?php
/**
 * YesOrNo FanZone Live — LiveKit Cloud Room Signaling & JWT Token API
 *
 * Stores room metadata in yesorno.sqlite (`fanzone_rooms`) and mints short-lived
 * HS256 LiveKit access tokens using credentials from data/livekit_config.json
 * (or environment variables LIVEKIT_URL, LIVEKIT_API_KEY, LIVEKIT_API_SECRET).
 */

header('Access-Control-Allow-Origin: *');
header('Access-Control-Allow-Methods: GET, POST, OPTIONS');
header('Access-Control-Allow-Headers: Content-Type, X-Requested-With');
header('Content-Type: application/json; charset=UTF-8');
header('Cache-Control: no-cache, no-store, must-revalidate, max-age=0');
header('Pragma: no-cache');
header('Expires: 0');

if (isset($_SERVER['REQUEST_METHOD']) && $_SERVER['REQUEST_METHOD'] === 'OPTIONS') {
    http_response_code(200);
    exit;
}

$dataDir = __DIR__ . '/data';
if (!is_dir($dataDir)) {
    @mkdir($dataDir, 0755, true);
}

$dbPath = $dataDir . '/yesorno.sqlite';
$configPath = $dataDir . '/livekit_config.json';

function lk_respond($data, $status = 200) {
    http_response_code($status);
    echo json_encode($data, JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE);
    exit;
}

function lk_get_config($configPath) {
    $wsUrl = getenv('LIVEKIT_URL') ?: '';
    $apiKey = getenv('LIVEKIT_API_KEY') ?: '';
    $apiSecret = getenv('LIVEKIT_API_SECRET') ?: '';

    if (file_exists($configPath)) {
        $raw = @file_get_contents($configPath);
        $decoded = json_decode($raw, true);
        if (is_array($decoded)) {
            $wsUrl = trim((string)($decoded['wsUrl'] ?? $decoded['url'] ?? $wsUrl));
            $apiKey = trim((string)($decoded['apiKey'] ?? $apiKey));
            $apiSecret = trim((string)($decoded['apiSecret'] ?? $apiSecret));
        }
    }

    $configured = ($wsUrl !== '' && $apiKey !== '' && $apiSecret !== '');
    return [
        'wsUrl' => $wsUrl,
        'apiKey' => $apiKey,
        'apiSecret' => $apiSecret,
        'configured' => $configured,
    ];
}

function lk_get_pdo($dbPath) {
    if (!class_exists('PDO') || !in_array('sqlite', PDO::getAvailableDrivers())) {
        return null;
    }

    try {
        $pdo = new PDO('sqlite:' . $dbPath);
        $pdo->setAttribute(PDO::ATTR_ERRMODE, PDO::ERRMODE_EXCEPTION);
        $pdo->setAttribute(PDO::ATTR_DEFAULT_FETCH_MODE, PDO::FETCH_ASSOC);
        $pdo->exec('PRAGMA journal_mode = WAL;');
        $pdo->exec('PRAGMA synchronous = NORMAL;');

        $pdo->exec("
            CREATE TABLE IF NOT EXISTS fanzone_rooms (
                id TEXT PRIMARY KEY,
                title TEXT NOT NULL,
                club_ids TEXT,
                linked_issue_id TEXT,
                host_id TEXT NOT NULL,
                host_name TEXT NOT NULL,
                host_email TEXT,
                host_club_json TEXT,
                status TEXT DEFAULT 'live',
                max_speakers INTEGER DEFAULT 8,
                participant_count INTEGER DEFAULT 1,
                speakers_json TEXT,
                raised_hands_json TEXT,
                created_at TEXT NOT NULL,
                last_heartbeat_at TEXT NOT NULL,
                ended_at TEXT
            );
            CREATE INDEX IF NOT EXISTS idx_fanzone_rooms_status ON fanzone_rooms(status, created_at);
        ");

        return $pdo;
    } catch (Exception $e) {
        return null;
    }
}

function lk_base64url_encode($data) {
    return rtrim(strtr(base64_encode($data), '+/', '-_'), '=');
}

/**
 * Generates a LiveKit Cloud compatible HS256 JWT without external libraries.
 */
function lk_generate_token($apiKey, $apiSecret, $roomId, $identity, $name, $metadataArr, $canPublish) {
    $now = time();
    $header = lk_base64url_encode(json_encode([
        'alg' => 'HS256',
        'typ' => 'JWT',
    ]));

    $payloadArr = [
        'iss' => $apiKey,
        'sub' => (string)$identity,
        'nbf' => $now - 10,
        'exp' => $now + 7200,
        'name' => (string)$name,
        'metadata' => json_encode($metadataArr, JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE),
        'video' => [
            'roomJoin' => true,
            'room' => (string)$roomId,
            'canPublish' => (bool)$canPublish,
            'canSubscribe' => true,
            'canPublishData' => true,
        ],
    ];

    $payload = lk_base64url_encode(json_encode($payloadArr, JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE));
    $signingInput = $header . '.' . $payload;
    $signature = hash_hmac('sha256', $signingInput, $apiSecret, true);
    return $signingInput . '.' . lk_base64url_encode($signature);
}

function lk_format_room($row) {
    if (!$row) return null;
    $clubIds = json_decode($row['club_ids'] ?: '[]', true);
    $hostClub = !empty($row['host_club_json']) ? json_decode($row['host_club_json'], true) : null;
    $speakers = json_decode($row['speakers_json'] ?: '[]', true);
    $raisedHands = json_decode($row['raised_hands_json'] ?: '[]', true);

    return [
        'id' => $row['id'],
        'title' => $row['title'],
        'clubIds' => is_array($clubIds) ? $clubIds : [],
        'linkedIssueId' => $row['linked_issue_id'] ?: null,
        'hostId' => $row['host_id'],
        'hostName' => $row['host_name'],
        'hostEmail' => $row['host_email'] ?: null,
        'hostClub' => is_array($hostClub) ? $hostClub : null,
        'status' => $row['status'] ?: 'live',
        'maxSpeakers' => (int)($row['max_speakers'] ?: 8),
        'participantCount' => max(1, (int)($row['participant_count'] ?: 1)),
        'speakers' => is_array($speakers) ? array_values($speakers) : [],
        'raisedHands' => is_array($raisedHands) ? array_values($raisedHands) : [],
        'createdAt' => $row['created_at'],
        'lastHeartbeatAt' => $row['last_heartbeat_at'],
        'endedAt' => $row['ended_at'] ?: null,
    ];
}

function lk_expire_stale_rooms(PDO $pdo) {
    $cutoff = gmdate('Y-m-d\TH:i:s\Z', time() - 600); // 10 minutes without heartbeat
    $now = gmdate('Y-m-d\TH:i:s\Z');
    $stmt = $pdo->prepare("
        UPDATE fanzone_rooms
        SET status = 'ended', ended_at = :now
        WHERE status = 'live' AND last_heartbeat_at < :cutoff
    ");
    $stmt->execute([':now' => $now, ':cutoff' => $cutoff]);
}

function lk_fetch_room(PDO $pdo, $roomId) {
    $stmt = $pdo->prepare("SELECT * FROM fanzone_rooms WHERE id = :id LIMIT 1");
    $stmt->execute([':id' => $roomId]);
    return $stmt->fetch() ?: null;
}

$pdo = lk_get_pdo($dbPath);
if (!$pdo) {
    lk_respond(['ok' => false, 'error' => 'DB_UNAVAILABLE', 'message' => 'SQLite database is unavailable.'], 500);
}

$config = lk_get_config($configPath);
$action = $_GET['action'] ?? 'list_rooms';

$input = [];
if ($_SERVER['REQUEST_METHOD'] === 'POST') {
    $rawBody = file_get_contents('php://input');
    $decoded = json_decode($rawBody, true);
    if (is_array($decoded)) {
        $input = $decoded;
    }
}

lk_expire_stale_rooms($pdo);

if ($action === 'list_rooms') {
    $stmt = $pdo->query("SELECT * FROM fanzone_rooms WHERE status = 'live' ORDER BY created_at DESC LIMIT 20");
    $rows = $stmt->fetchAll() ?: [];
    $rooms = array_map('lk_format_room', $rows);
    lk_respond([
        'ok' => true,
        'configured' => $config['configured'],
        'rooms' => $rooms,
    ]);
}

if ($action === 'create_room') {
    if (!$config['configured']) {
        lk_respond([
            'ok' => false,
            'error' => 'LIVEKIT_NOT_CONFIGURED',
            'message' => 'LiveKit Cloud credentials are not configured yet. Add public/data/livekit_config.json on the server.',
        ], 503);
    }

    $title = trim((string)($input['title'] ?? ''));
    $hostId = trim((string)($input['hostId'] ?? ''));
    $hostName = trim((string)($input['hostName'] ?? ''));
    $hostEmail = trim((string)($input['hostEmail'] ?? ''));
    $hostAvatar = trim((string)($input['hostAvatar'] ?? ''));
    $hostClub = $input['hostClub'] ?? null;
    $clubIds = is_array($input['clubIds'] ?? null) ? array_slice(array_values($input['clubIds']), 0, 3) : [];
    $linkedIssueId = !empty($input['linkedIssueId']) ? trim((string)$input['linkedIssueId']) : null;

    if ($hostId === '' || $hostName === '') {
        lk_respond(['ok' => false, 'error' => 'AUTH_REQUIRED', 'message' => 'You must be signed in to start a live audio room.'], 401);
    }
    if ($title === '') {
        lk_respond(['ok' => false, 'error' => 'INVALID_TITLE', 'message' => 'Please enter a room title.'], 400);
    }

    $title = function_exists('mb_substr') ? mb_substr($title, 0, 90) : substr($title, 0, 90);
    $roomId = 'fz-live-' . bin2hex(random_bytes(5));
    $now = gmdate('Y-m-d\TH:i:s\Z');
    $speakers = [$hostId];

    $stmt = $pdo->prepare("
        INSERT INTO fanzone_rooms (
            id, title, club_ids, linked_issue_id, host_id, host_name, host_email,
            host_club_json, status, max_speakers, participant_count, speakers_json,
            raised_hands_json, created_at, last_heartbeat_at, ended_at
        ) VALUES (
            :id, :title, :club_ids, :linked_issue_id, :host_id, :host_name, :host_email,
            :host_club_json, 'live', 8, 1, :speakers_json,
            '[]', :created_at, :last_heartbeat_at, NULL
        )
    ");
    $stmt->execute([
        ':id' => $roomId,
        ':title' => $title,
        ':club_ids' => json_encode($clubIds),
        ':linked_issue_id' => $linkedIssueId,
        ':host_id' => $hostId,
        ':host_name' => $hostName,
        ':host_email' => $hostEmail,
        ':host_club_json' => $hostClub ? json_encode($hostClub, JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE) : null,
        ':speakers_json' => json_encode($speakers),
        ':created_at' => $now,
        ':last_heartbeat_at' => $now,
    ]);

    $row = lk_fetch_room($pdo, $roomId);
    $token = lk_generate_token(
        $config['apiKey'],
        $config['apiSecret'],
        $roomId,
        $hostId,
        $hostName,
        [
            'userId' => $hostId,
            'name' => $hostName,
            'club' => $hostClub,
            'avatar' => $hostAvatar,
            'isHost' => true,
        ],
        true
    );

    lk_respond([
        'ok' => true,
        'room' => lk_format_room($row),
        'token' => $token,
        'wsUrl' => $config['wsUrl'],
        'isSpeaker' => true,
    ]);
}

if ($action === 'join_room') {
    if (!$config['configured']) {
        lk_respond([
            'ok' => false,
            'error' => 'LIVEKIT_NOT_CONFIGURED',
            'message' => 'LiveKit Cloud credentials are not configured yet.',
        ], 503);
    }

    $roomId = trim((string)($input['roomId'] ?? ''));
    $userId = trim((string)($input['userId'] ?? ''));
    $userName = trim((string)($input['userName'] ?? ''));
    $userAvatar = trim((string)($input['userAvatar'] ?? ''));
    $userClub = $input['userClub'] ?? null;

    if ($userId === '' || $userName === '') {
        lk_respond(['ok' => false, 'error' => 'AUTH_REQUIRED', 'message' => 'Please sign in to join this live room.'], 401);
    }

    $row = lk_fetch_room($pdo, $roomId);
    if (!$row || $row['status'] !== 'live') {
        lk_respond(['ok' => false, 'error' => 'ROOM_ENDED', 'message' => 'This live room has ended.'], 404);
    }

    $speakers = json_decode($row['speakers_json'] ?: '[]', true);
    if (!is_array($speakers)) $speakers = [];
    $isSpeaker = ($row['host_id'] === $userId) || in_array($userId, $speakers, true);

    $now = gmdate('Y-m-d\TH:i:s\Z');
    $upd = $pdo->prepare("UPDATE fanzone_rooms SET last_heartbeat_at = :now WHERE id = :id");
    $upd->execute([':now' => $now, ':id' => $roomId]);

    $row = lk_fetch_room($pdo, $roomId);
    $token = lk_generate_token(
        $config['apiKey'],
        $config['apiSecret'],
        $roomId,
        $userId,
        $userName,
        [
            'userId' => $userId,
            'name' => $userName,
            'club' => $userClub,
            'avatar' => $userAvatar,
            'isHost' => ($row['host_id'] === $userId),
        ],
        $isSpeaker
    );

    lk_respond([
        'ok' => true,
        'room' => lk_format_room($row),
        'token' => $token,
        'wsUrl' => $config['wsUrl'],
        'isSpeaker' => $isSpeaker,
    ]);
}

if ($action === 'get_room') {
    $roomId = trim((string)($input['roomId'] ?? $_GET['roomId'] ?? ''));
    $row = lk_fetch_room($pdo, $roomId);
    if (!$row) {
        lk_respond(['ok' => false, 'error' => 'ROOM_NOT_FOUND'], 404);
    }
    lk_respond([
        'ok' => true,
        'room' => lk_format_room($row),
    ]);
}

if ($action === 'raise_hand') {
    $roomId = trim((string)($input['roomId'] ?? ''));
    $userId = trim((string)($input['userId'] ?? ''));
    $userName = trim((string)($input['userName'] ?? ''));
    $userClub = $input['userClub'] ?? null;

    if ($userId === '' || $userName === '') {
        lk_respond(['ok' => false, 'error' => 'AUTH_REQUIRED'], 401);
    }

    $row = lk_fetch_room($pdo, $roomId);
    if (!$row || $row['status'] !== 'live') {
        lk_respond(['ok' => false, 'error' => 'ROOM_ENDED'], 404);
    }

    $raised = json_decode($row['raised_hands_json'] ?: '[]', true);
    if (!is_array($raised)) $raised = [];

    $existsIdx = -1;
    foreach ($raised as $idx => $entry) {
        if (($entry['userId'] ?? '') === $userId) {
            $existsIdx = $idx;
            break;
        }
    }

    if ($existsIdx >= 0) {
        array_splice($raised, $existsIdx, 1);
    } else {
        $raised[] = [
            'userId' => $userId,
            'name' => $userName,
            'club' => $userClub,
            'raisedAt' => gmdate('Y-m-d\TH:i:s\Z'),
        ];
    }

    $upd = $pdo->prepare("UPDATE fanzone_rooms SET raised_hands_json = :rh WHERE id = :id");
    $upd->execute([
        ':rh' => json_encode(array_values($raised), JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE),
        ':id' => $roomId,
    ]);

    $row = lk_fetch_room($pdo, $roomId);
    lk_respond(['ok' => true, 'room' => lk_format_room($row)]);
}

if ($action === 'promote_speaker') {
    $roomId = trim((string)($input['roomId'] ?? ''));
    $actorId = trim((string)($input['actorId'] ?? ''));
    $targetUserId = trim((string)($input['targetUserId'] ?? ''));

    $row = lk_fetch_room($pdo, $roomId);
    if (!$row || $row['status'] !== 'live') {
        lk_respond(['ok' => false, 'error' => 'ROOM_ENDED'], 404);
    }
    if ($row['host_id'] !== $actorId) {
        lk_respond(['ok' => false, 'error' => 'FORBIDDEN', 'message' => 'Only the room host can invite speakers.'], 403);
    }

    $speakers = json_decode($row['speakers_json'] ?: '[]', true);
    if (!is_array($speakers)) $speakers = [$row['host_id']];

    $maxSpeakers = max(2, (int)($row['max_speakers'] ?: 8));
    if (!in_array($targetUserId, $speakers, true)) {
        if (count($speakers) >= $maxSpeakers) {
            lk_respond(['ok' => false, 'error' => 'STAGE_FULL', 'message' => "Maximum {$maxSpeakers} speakers on stage at once."], 400);
        }
        $speakers[] = $targetUserId;
    }

    $raised = json_decode($row['raised_hands_json'] ?: '[]', true);
    if (!is_array($raised)) $raised = [];
    $raised = array_values(array_filter($raised, function ($entry) use ($targetUserId) {
        return ($entry['userId'] ?? '') !== $targetUserId;
    }));

    $upd = $pdo->prepare("UPDATE fanzone_rooms SET speakers_json = :sp, raised_hands_json = :rh WHERE id = :id");
    $upd->execute([
        ':sp' => json_encode(array_values($speakers)),
        ':rh' => json_encode($raised, JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE),
        ':id' => $roomId,
    ]);

    $row = lk_fetch_room($pdo, $roomId);
    lk_respond(['ok' => true, 'room' => lk_format_room($row)]);
}

if ($action === 'demote_speaker') {
    $roomId = trim((string)($input['roomId'] ?? ''));
    $actorId = trim((string)($input['actorId'] ?? ''));
    $targetUserId = trim((string)($input['targetUserId'] ?? ''));

    $row = lk_fetch_room($pdo, $roomId);
    if (!$row || $row['status'] !== 'live') {
        lk_respond(['ok' => false, 'error' => 'ROOM_ENDED'], 404);
    }
    if ($row['host_id'] !== $actorId && $actorId !== $targetUserId) {
        lk_respond(['ok' => false, 'error' => 'FORBIDDEN'], 403);
    }
    if ($targetUserId === $row['host_id']) {
        lk_respond(['ok' => false, 'error' => 'CANNOT_DEMOTE_HOST'], 400);
    }

    $speakers = json_decode($row['speakers_json'] ?: '[]', true);
    if (!is_array($speakers)) $speakers = [$row['host_id']];
    $speakers = array_values(array_filter($speakers, function ($sid) use ($targetUserId) {
        return $sid !== $targetUserId;
    }));

    $upd = $pdo->prepare("UPDATE fanzone_rooms SET speakers_json = :sp WHERE id = :id");
    $upd->execute([
        ':sp' => json_encode($speakers),
        ':id' => $roomId,
    ]);

    $row = lk_fetch_room($pdo, $roomId);
    lk_respond(['ok' => true, 'room' => lk_format_room($row)]);
}

if ($action === 'heartbeat') {
    $roomId = trim((string)($input['roomId'] ?? ''));
    $participantCount = isset($input['participantCount']) ? max(1, (int)$input['participantCount']) : null;
    $now = gmdate('Y-m-d\TH:i:s\Z');

    if ($participantCount !== null) {
        $upd = $pdo->prepare("UPDATE fanzone_rooms SET last_heartbeat_at = :now, participant_count = :pc WHERE id = :id AND status = 'live'");
        $upd->execute([':now' => $now, ':pc' => $participantCount, ':id' => $roomId]);
    } else {
        $upd = $pdo->prepare("UPDATE fanzone_rooms SET last_heartbeat_at = :now WHERE id = :id AND status = 'live'");
        $upd->execute([':now' => $now, ':id' => $roomId]);
    }

    $row = lk_fetch_room($pdo, $roomId);
    lk_respond(['ok' => true, 'room' => $row ? lk_format_room($row) : null]);
}

if ($action === 'end_room') {
    $roomId = trim((string)($input['roomId'] ?? ''));
    $actorId = trim((string)($input['actorId'] ?? ''));

    $row = lk_fetch_room($pdo, $roomId);
    if (!$row) {
        lk_respond(['ok' => true]);
    }
    if ($row['host_id'] !== $actorId) {
        lk_respond(['ok' => false, 'error' => 'FORBIDDEN', 'message' => 'Only the host can end this room.'], 403);
    }

    $now = gmdate('Y-m-d\TH:i:s\Z');
    $upd = $pdo->prepare("UPDATE fanzone_rooms SET status = 'ended', ended_at = :now WHERE id = :id");
    $upd->execute([':now' => $now, ':id' => $roomId]);

    lk_respond(['ok' => true]);
}

lk_respond(['ok' => false, 'error' => 'UNKNOWN_ACTION'], 400);
