<?php
/**
 * 3VIA-GO — trivia game API (SQLite, server-authoritative).
 * Config (optional) in data/trivia_config.json:
 *   { "googleClientId": "...", "adminKey": "...", "geminiApiKey": "...", "model": "gemini-1.5-flash" }
 */
header('Access-Control-Allow-Origin: *');
header('Access-Control-Allow-Methods: GET, POST, OPTIONS');
header('Access-Control-Allow-Headers: Content-Type, Authorization');
header('Content-Type: application/json; charset=UTF-8');
header('Cache-Control: no-store');
if (($_SERVER['REQUEST_METHOD'] ?? '') === 'OPTIONS') {
    http_response_code(200);
    exit;
}

require_once __DIR__ . '/trivia-push.php';
const MAX_LEVEL = 15;
const QUESTION_SECONDS = 30;
const COINS_PER_NGN100 = 1000;
const MIN_REDEEM_COINS = 2000;
const WEEKLY_PRIZES = [2000, 1000, 500];
const WEEKLY_PRIZE_REFERRAL_GATE_START = '2026-12-14'; // Option B: 1 qualified referral/week from this week onward
const MASTERY_TIERS = [
    ['name' => 'Bronze', 'badge' => '🥉', 'attempts' => 5, 'accuracy' => 60],
    ['name' => 'Silver', 'badge' => '🥈', 'attempts' => 15, 'accuracy' => 70],
    ['name' => 'Gold', 'badge' => '🥇', 'attempts' => 30, 'accuracy' => 80],
    ['name' => 'Platinum', 'badge' => '💎', 'attempts' => 60, 'accuracy' => 85],
    ['name' => 'Master', 'badge' => '👑', 'attempts' => 100, 'accuracy' => 90],
];
const COST_FIFTY = 30;
const COST_SKIP = 60;
const COST_FREEZE = 25;
const MAX_HEARTS = 5;
const HEART_REGEN_SEC = 1800; // 30 minutes
const HEART_PUSH_COOLDOWN = 43200; // 12 hours
const HEART_PUSH_OFFLINE_SEC = 900; // 15 minutes
const RANK_PUSH_COOLDOWN = 21600; // 6 hours
const RANK_PUSH_OFFLINE_SEC = 300; // 5 minutes
const ADMIN_LOGIN_NOTIFY_COOLDOWN = 1800; // collapse repeated app opens per user into one admin alert per 30 minutes
const ONLINE_WINDOW_SEC = 300; // 5 minutes of inactivity before a player appears offline
const NUDGE_PAIR_COOLDOWN_SEC = 43200; // 12 hours per sender -> target
const NUDGE_TARGET_GLOBAL_COOLDOWN_SEC = 3600; // 1 hour global cooldown per target from different players
const COST_REFILL_HEARTS = 40;
const FREEZE_EXTRA_SEC = 15;
const FRIEND_HELP_ONLINE_SEC = 5;
const FRIEND_HELP_OFFLINE_SEC = 10;
const FRIEND_HELP_COST = 10;
const FRIEND_HELP_WAIT_SEC = 15;
const FRIEND_SHARE_PAUSE_SEC = 30;
const SPEED_BONUS_SEC = 5;
const SPEED_BONUS_COINS = 3;
const COMBO_BONUS_COINS = 5;
const CHECKPOINT_NEXT_MULT = 2;
const SAVE_ME_COST = 50;
const SAVE_ME_WINDOW = 10;
const CHALLENGE_QUESTIONS = 5;
const DUEL_PRIZE_NAIRA = 100;
const ADMIN_EMAILS = ['william.odiomonafe@gmail.com'];
const NG_STATES = ['Abia', 'Adamawa', 'Akwa Ibom', 'Anambra', 'Bauchi', 'Bayelsa', 'Benue', 'Borno', 'Cross River', 'Delta', 'Ebonyi', 'Edo', 'Ekiti', 'Enugu', 'FCT Abuja', 'Gombe', 'Imo', 'Jigawa', 'Kaduna', 'Kano', 'Katsina', 'Kebbi', 'Kogi', 'Kwara', 'Lagos', 'Nasarawa', 'Niger', 'Ogun', 'Ondo', 'Osun', 'Oyo', 'Plateau', 'Rivers', 'Sokoto', 'Taraba', 'Yobe', 'Zamfara', 'Diaspora'];
date_default_timezone_set('Africa/Lagos');
const DAILY_BONUS = 15;
const STREAK_STEP = 3;
const STREAK_MAX_BONUS = 45;
const REFERRAL_COINS = 50;
const REFERRAL_DAILY_CAP = 20;
const REFERRAL_MIN_CORRECT = 3;
const DAILY_QUESTIONS = 5;
const DAILY_CORRECT_COINS = 5;
const DAILY_COMPLETE_BONUS = 15;
const CATEGORIES = ['General Knowledge', 'Science & Nature', 'Space & Universe', 'Technology', 'Maths & Logic', 'Health & Medicine', 'History', 'Geography', 'Politics & Civics', 'Business & Money', 'Brands & Logos', 'Football', 'World Sports', 'Movies & TV', 'Music', 'Gaming & Pop Culture', 'Arts & Literature', 'Food & Drinks', 'Proverbs & Idioms', 'Riddles & Odd Facts', 'Naija Culture', 'Afrobeats & Naija Music', 'Nollywood', 'Nigerian History'];
const NG_ONLY_CATEGORIES = ['Naija Culture', 'Afrobeats & Naija Music', 'Nollywood', 'Nigerian History'];
const NG_ONLY_NOT_IN_SQL = "category NOT IN ('Naija Culture','Afrobeats & Naija Music','Nollywood','Nigerian History')";
const CATEGORY_RENAMES = [
    'World Facts' => 'General Knowledge',
    'Science' => 'Science & Nature',
    'Nature & Animals' => 'Science & Nature',
    'Arts' => 'Arts & Literature',
    'Literature' => 'Arts & Literature',
    'Movies' => 'Movies & TV',
    'Other Sports' => 'World Sports',
];
function normalize_category_name($cat)
{
    $c = trim((string) $cat);
    return CATEGORY_RENAMES[$c] ?? $c;
}
const SUBTOPICS = [
    'General Knowledge' => ['everyday life', 'world facts and records', 'language and words', 'famous people', 'landmarks and wonders', 'world organisations', 'money and economy'],
    'Science & Nature' => ['physics', 'chemistry', 'biology', 'mammals and birds', 'ocean life and ecosystems', 'inventions and scientists', 'earth science and wildlife'],
    'Space & Universe' => ['solar system planets', 'moons and stars', 'black holes and galaxies', 'NASA and SpaceX missions', 'famous astronauts', 'telescopes and discoveries', 'eclipses and comets'],
    'Technology' => ['computers and internet', 'smartphones and apps', 'AI and robotics', 'social media', 'gadgets and inventions', 'programming basics', 'tech companies and founders'],
    'Maths & Logic' => ['quick arithmetic', 'percentages and ratios', 'geometry basics', 'number sequences', 'classic riddles', 'probability', 'time and speed'],
    'Health & Medicine' => ['human body', 'nutrition and vitamins', 'first aid', 'common illnesses', 'medical breakthroughs', 'mental health and sleep', 'fitness'],
    'History' => ['ancient civilisations', 'African and Nigerian history', 'world wars', 'empires and kings', 'revolutions and independence', 'explorers', 'modern history since 1950'],
    'Geography' => ['capitals', 'rivers and mountains', 'oceans and deserts', 'African countries', 'states and landmarks', 'flags and borders', 'climate and natural wonders'],
    'Politics & Civics' => ['constitutions and governance', 'elections and democracy', 'African Union and ECOWAS', 'United Nations', 'world leaders', 'civic rights', 'parliaments and laws'],
    'Business & Money' => ['global economy', 'entrepreneurs and billionaires', 'personal finance and savings', 'fintech and banking', 'scam awareness', 'trade and currencies', 'investing basics'],
    'Brands & Logos' => ['iconic logos and symbols', 'famous slogans', 'car brands and badges', 'fashion houses', 'tech and food brands', 'brand origins and founders', 'everyday products'],
    'Football' => ['World Cup', 'Premier League', 'La Liga, Serie A and Bundesliga', 'Super Eagles and African football', 'Champions League', 'players and transfers', 'rules and records'],
    'World Sports' => ['athletics and Olympics', 'basketball and NBA', 'boxing and UFC', 'tennis and golf', 'cricket and rugby', 'Formula 1 and motorsport', 'sports records'],
    'Movies & TV' => ['Nollywood', 'Hollywood classics', 'recent blockbusters', 'TV series and streaming', 'animation and anime', 'actors and directors', 'Oscar and Emmy awards'],
    'Music' => ['Afrobeats', 'global pop and rock', 'hip-hop and R&B', 'music legends', 'instruments and theory', 'Grammy and awards', 'classic hits'],
    'Gaming & Pop Culture' => ['iconic video games', 'PlayStation, Xbox and Nintendo', 'EA FC, GTA and Minecraft', 'esports and streaming', 'viral internet culture', 'superheroes and comics', 'pop culture milestones'],
    'Arts & Literature' => ['painting and painters', 'classic novels and authors', 'African writers and art', 'sculpture and architecture', 'poetry and Shakespeare', 'theatre, dance and photography', 'Nobel and book prizes'],
    'Food & Drinks' => ['world dishes', 'African cuisine', 'spices and ingredients', 'drinks and beverages', 'street food', 'food origins', 'desserts and baking'],
    'Proverbs & Idioms' => ['English idioms', 'world proverbs', 'African proverbs', 'idiom meanings', 'proverb completions', 'famous sayings'],
    'Riddles & Odd Facts' => ['classic riddles', 'lateral thinking puzzles', 'wait-really odd facts', 'common myth-busters', 'hidden everyday details', 'weird world records'],
    'Naija Culture' => ['food and drinks', 'languages and slang', 'tribes and festivals', 'landmarks and traditions', 'states and cities', 'Nigerian pop culture'],
    'Afrobeats & Naija Music' => ['Wizkid, Burna Boy and Davido', 'Rema, Tems, Asake and Ayra Starr', 'Fela Kuti and Afrobeat classics', 'Highlife, Fuji and Juju legends', '2Baba, P-Square and 2000s hits', 'Nigerian gospel stars', 'record labels and awards'],
    'Nollywood' => ['classic Nollywood films', 'modern blockbusters and streaming', 'iconic Nollywood actors', 'Nollywood directors and producers', 'AMVCA awards', 'Nigerian TV series and comedy'],
    'Nigerian History' => ['independence and founding fathers', 'ancient kingdoms and empires', 'amalgamation and colonial era', 'Nigerian republics and leaders', 'national symbols and currency', 'pioneers and milestones']
];

function out($d, $s = 200)
{
    http_response_code($s);
    echo json_encode($d, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    exit;
}
function out_and_defer($d, callable $after, $s = 200)
{
    $json = json_encode($d, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    http_response_code($s);
    header('Content-Length: ' . strlen($json));
    header('Connection: close');
    echo $json;
    if (function_exists('fastcgi_finish_request')) {
        @fastcgi_finish_request();
    } else {
        @ob_end_flush();
        @flush();
    }
    try {
        $after();
    } catch (Throwable $e) { /* best-effort background task */
    }
    exit;
}
function fail($m, $s = 400)
{
    out(['error' => $m], $s);
}

$dataDir = __DIR__ . '/data';
if (!is_dir($dataDir))
    @mkdir($dataDir, 0755, true);
$cfg = [];
if (file_exists("$dataDir/trivia_config.json"))
    $cfg = json_decode(file_get_contents("$dataDir/trivia_config.json"), true) ?: [];
$googleClientId = $cfg['googleClientId'] ?? '42749724266-mk9ko41eesf20ussp8kdupfbsikf6jr4.apps.googleusercontent.com';

try {
    $pdo = new PDO('sqlite:' . $dataDir . '/yesorno.sqlite');
    $pdo->setAttribute(PDO::ATTR_ERRMODE, PDO::ERRMODE_EXCEPTION);
    $pdo->setAttribute(PDO::ATTR_DEFAULT_FETCH_MODE, PDO::FETCH_ASSOC);
    $pdo->exec('PRAGMA journal_mode=WAL; PRAGMA synchronous=NORMAL; PRAGMA busy_timeout=10000;');
} catch (Throwable $e) {
    fail('Database unavailable', 500);
}

$schemaStampFile = $dataDir . '/schema_v30.ok';
if (!file_exists($schemaStampFile)) {
    $pdo->exec("
CREATE TABLE IF NOT EXISTS trivia_users (id TEXT PRIMARY KEY, email TEXT, name TEXT, avatar TEXT, token TEXT, best_level INTEGER DEFAULT 0, total_correct INTEGER DEFAULT 0, last_daily TEXT, created_at INTEGER);
CREATE TABLE IF NOT EXISTS trivia_questions (id INTEGER PRIMARY KEY AUTOINCREMENT, hash TEXT UNIQUE, category TEXT, difficulty INTEGER, question TEXT, options TEXT, answer INTEGER);
CREATE INDEX IF NOT EXISTS idx_tq_cd ON trivia_questions(category, difficulty);
CREATE TABLE IF NOT EXISTS trivia_runs (id INTEGER PRIMARY KEY AUTOINCREMENT, user_id TEXT, level INTEGER DEFAULT 1, status TEXT DEFAULT 'active', cur_qid INTEGER, cur_order TEXT, cur_started INTEGER, cur_removed TEXT, cur_categories TEXT, started_at INTEGER);
CREATE TABLE IF NOT EXISTS trivia_seen (id INTEGER PRIMARY KEY AUTOINCREMENT, user_id TEXT, qid INTEGER, seen_at INTEGER);
CREATE INDEX IF NOT EXISTS idx_ts_u ON trivia_seen(user_id, seen_at);
CREATE TABLE IF NOT EXISTS coin_ledger (id INTEGER PRIMARY KEY AUTOINCREMENT, user_id TEXT, delta INTEGER, reason TEXT, created_at INTEGER);
CREATE INDEX IF NOT EXISTS idx_cl_u ON coin_ledger(user_id);
CREATE TABLE IF NOT EXISTS airtime_requests (id INTEGER PRIMARY KEY AUTOINCREMENT, user_id TEXT, phone TEXT, network TEXT, coins INTEGER, naira INTEGER, status TEXT DEFAULT 'pending', created_at INTEGER, kind TEXT DEFAULT 'coins', week_start TEXT, week_rank INTEGER, challenge_code TEXT);
CREATE INDEX IF NOT EXISTS idx_ar_user ON airtime_requests(user_id, created_at);
CREATE TABLE IF NOT EXISTS daily_sets (day TEXT PRIMARY KEY, qids TEXT, created_at INTEGER);
CREATE TABLE IF NOT EXISTS push_subscriptions (id INTEGER PRIMARY KEY AUTOINCREMENT, user_id TEXT, endpoint TEXT UNIQUE, p256dh TEXT, auth TEXT, created_at INTEGER);
CREATE TABLE IF NOT EXISTS rank_alerts (id INTEGER PRIMARY KEY AUTOINCREMENT, user_id TEXT, kind TEXT DEFAULT 'rank', title TEXT, body TEXT, sent_at INTEGER, read_at INTEGER DEFAULT 0);
CREATE INDEX IF NOT EXISTS idx_ra_user ON rank_alerts(user_id, sent_at);
CREATE TABLE IF NOT EXISTS user_daily_time (user_id TEXT, day TEXT, seconds INTEGER DEFAULT 0, PRIMARY KEY(user_id, day));
CREATE TABLE IF NOT EXISTS trivia_feedback (id INTEGER PRIMARY KEY AUTOINCREMENT, user_id TEXT, category TEXT, message TEXT, status TEXT DEFAULT 'open', created_at INTEGER);
CREATE TABLE IF NOT EXISTS question_reports (id INTEGER PRIMARY KEY AUTOINCREMENT, user_id TEXT, qid INTEGER, reason TEXT, status TEXT DEFAULT 'open', created_at INTEGER);
CREATE INDEX IF NOT EXISTS idx_qr_status ON question_reports(status, created_at);
CREATE TABLE IF NOT EXISTS trivia_category_stats (user_id TEXT NOT NULL, category TEXT NOT NULL, attempts INTEGER DEFAULT 0, correct INTEGER DEFAULT 0, tier INTEGER DEFAULT 0, updated_at INTEGER DEFAULT 0, PRIMARY KEY(user_id, category));
CREATE INDEX IF NOT EXISTS idx_tcs_user ON trivia_category_stats(user_id);
CREATE TABLE IF NOT EXISTS trivia_challenges (code TEXT PRIMARY KEY, creator_id TEXT, qids TEXT, created_at INTEGER, target_id TEXT DEFAULT '', category TEXT DEFAULT '', level INTEGER DEFAULT 0, difficulty INTEGER DEFAULT 0, prize_naira INTEGER DEFAULT 0, winner_id TEXT DEFAULT '', settled_at INTEGER DEFAULT 0);
CREATE TABLE IF NOT EXISTS challenge_attempts (id INTEGER PRIMARY KEY AUTOINCREMENT, code TEXT, user_id TEXT, answers TEXT DEFAULT '[]', current_index INTEGER DEFAULT 0, cur_started INTEGER DEFAULT 0, score INTEGER DEFAULT 0, status TEXT DEFAULT 'in_progress', completed_at INTEGER, created_at INTEGER, UNIQUE(code, user_id));
CREATE TABLE IF NOT EXISTS daily_attempts (id INTEGER PRIMARY KEY AUTOINCREMENT, user_id TEXT, day TEXT, qids TEXT, answers TEXT DEFAULT '[]', current_index INTEGER DEFAULT 0, cur_started INTEGER, status TEXT DEFAULT 'in_progress', correct_count INTEGER DEFAULT 0, earned INTEGER DEFAULT 0, completed_at INTEGER, created_at INTEGER, UNIQUE(user_id, day));
CREATE INDEX IF NOT EXISTS idx_da_user_day ON daily_attempts(user_id, day);
CREATE TABLE IF NOT EXISTS trivia_friendships (id INTEGER PRIMARY KEY AUTOINCREMENT, user_a TEXT NOT NULL, user_b TEXT NOT NULL, requested_by TEXT NOT NULL, status TEXT DEFAULT 'pending', blocked_by TEXT DEFAULT '', created_at INTEGER, updated_at INTEGER, UNIQUE(user_a, user_b));
CREATE INDEX IF NOT EXISTS idx_tf_a ON trivia_friendships(user_a, status);
CREATE INDEX IF NOT EXISTS idx_tf_b ON trivia_friendships(user_b, status);
CREATE TABLE IF NOT EXISTS friend_help_requests (id INTEGER PRIMARY KEY AUTOINCREMENT, requester_id TEXT NOT NULL, helper_id TEXT, run_id INTEGER NOT NULL, qid INTEGER NOT NULL, mode TEXT NOT NULL, status TEXT DEFAULT 'pending', answer_index INTEGER, seconds_added INTEGER DEFAULT 0, order_json TEXT DEFAULT '[]', removed_json TEXT DEFAULT '[]', created_at INTEGER, expires_at INTEGER, answered_at INTEGER, UNIQUE(run_id, qid));
CREATE INDEX IF NOT EXISTS idx_fhr_helper ON friend_help_requests(helper_id, status, created_at);
CREATE INDEX IF NOT EXISTS idx_fhr_requester ON friend_help_requests(requester_id, status, created_at);
CREATE TABLE IF NOT EXISTS live_duels (
    code TEXT PRIMARY KEY,
    creator_id TEXT NOT NULL,
    target_id TEXT NOT NULL,
    category TEXT NOT NULL,
    level INTEGER NOT NULL,
    difficulty INTEGER NOT NULL,
    qids TEXT NOT NULL,
    option_orders TEXT NOT NULL,
    status TEXT DEFAULT 'pending',
    prize_coins INTEGER DEFAULT 200,
    round_index INTEGER DEFAULT 0,
    round_started_at INTEGER DEFAULT 0,
    reveal_until INTEGER DEFAULT 0,
    creator_answers TEXT DEFAULT '{}',
    target_answers TEXT DEFAULT '{}',
    creator_score INTEGER DEFAULT 0,
    target_score INTEGER DEFAULT 0,
    winner_id TEXT DEFAULT '',
    settled INTEGER DEFAULT 0,
    created_at INTEGER NOT NULL,
    accepted_at INTEGER DEFAULT 0,
    completed_at INTEGER DEFAULT 0
);
CREATE INDEX IF NOT EXISTS idx_ld_target ON live_duels(target_id, status, created_at);
CREATE INDEX IF NOT EXISTS idx_ld_creator ON live_duels(creator_id, status, created_at);
CREATE TABLE IF NOT EXISTS player_nudges (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    sender_id TEXT NOT NULL,
    target_id TEXT NOT NULL,
    created_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_nudges_pair ON player_nudges(sender_id, target_id, created_at);
CREATE INDEX IF NOT EXISTS idx_nudges_target ON player_nudges(target_id, created_at);
CREATE TABLE IF NOT EXISTS trivia_sessions (
    token TEXT PRIMARY KEY,
    user_id TEXT NOT NULL,
    created_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_ts_user ON trivia_sessions(user_id, created_at);
CREATE TABLE IF NOT EXISTS trivia_announcements (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    title TEXT NOT NULL,
    body TEXT NOT NULL,
    tone TEXT DEFAULT 'aurora',
    display_mode TEXT DEFAULT 'modal',
    is_visible INTEGER DEFAULT 1,
    pushed_at INTEGER DEFAULT 0,
    pushed_count INTEGER DEFAULT 0,
    created_at INTEGER NOT NULL,
    updated_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_ta_vis ON trivia_announcements(is_visible, created_at);
CREATE TABLE IF NOT EXISTS trivia_announcement_dismissals (
    user_id TEXT NOT NULL,
    announcement_id INTEGER NOT NULL,
    dismissed_at INTEGER NOT NULL,
    PRIMARY KEY(user_id, announcement_id)
);
CREATE TABLE IF NOT EXISTS trivia_meta (
    k TEXT PRIMARY KEY,
    v TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS trivia_country_packs (
    country_code TEXT PRIMARY KEY,
    generated_at INTEGER NOT NULL,
    count INTEGER DEFAULT 0
);
CREATE TABLE IF NOT EXISTS duel_reactions (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    code TEXT NOT NULL,
    sender_id TEXT NOT NULL,
    emoji TEXT NOT NULL,
    message TEXT DEFAULT '',
    created_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_dr_code ON duel_reactions(code, id);
CREATE TABLE IF NOT EXISTS friend_messages (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    sender_id TEXT NOT NULL,
    recipient_id TEXT NOT NULL,
    body TEXT NOT NULL,
    read_at INTEGER DEFAULT 0,
    created_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_fm_pair ON friend_messages(sender_id, recipient_id, id);
CREATE INDEX IF NOT EXISTS idx_fm_recip ON friend_messages(recipient_id, read_at);
CREATE TABLE IF NOT EXISTS player_gifts (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    sender_id TEXT NOT NULL,
    recipient_id TEXT NOT NULL,
    kind TEXT NOT NULL,
    amount INTEGER DEFAULT 0,
    label TEXT DEFAULT '',
    note TEXT DEFAULT '',
    created_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_pg_recip ON player_gifts(recipient_id, created_at);
CREATE INDEX IF NOT EXISTS idx_pg_sender ON player_gifts(sender_id, created_at);
CREATE TABLE IF NOT EXISTS country_events (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    country_code TEXT NOT NULL,
    title TEXT NOT NULL,
    event_date TEXT DEFAULT '',
    status TEXT DEFAULT 'active',
    expires_at INTEGER DEFAULT 0,
    question_count INTEGER DEFAULT 0,
    created_at INTEGER NOT NULL,
    UNIQUE(country_code, title)
);
CREATE INDEX IF NOT EXISTS idx_ce_cc ON country_events(country_code, status, expires_at);
");
    // Lightweight column migrations
    $annCols = array_column($pdo->query('PRAGMA table_info(trivia_announcements)')->fetchAll(), 'name');
    if (!in_array('display_mode', $annCols)) {
        try {
            $pdo->exec("ALTER TABLE trivia_announcements ADD COLUMN display_mode TEXT DEFAULT 'modal'");
        } catch (Throwable $e) { /* concurrent migration */
        }
    }
    $fmCols = array_column($pdo->query('PRAGMA table_info(friend_messages)')->fetchAll(), 'name');
    if (!in_array('is_admin', $fmCols)) {
        try {
            $pdo->exec('ALTER TABLE friend_messages ADD COLUMN is_admin INTEGER DEFAULT 0');
        } catch (Throwable $e) { /* concurrent migration */
        }
    }
    $cols = array_column($pdo->query('PRAGMA table_info(trivia_users)')->fetchAll(), 'name');
    foreach ([
        'app_rating INTEGER DEFAULT 0',
        'total_seconds INTEGER DEFAULT 0',
        'hearts INTEGER DEFAULT 5',
        'hearts_updated_at INTEGER DEFAULT 0',
        'hearts_full_at INTEGER DEFAULT 0',
        'last_heart_push_at INTEGER DEFAULT 0',
        'last_heart_share_day TEXT DEFAULT ""',
        'last_seen INTEGER DEFAULT 0',
        'free_lifelines INTEGER DEFAULT 0',
        'notify_opt_in INTEGER DEFAULT 0',
        'last_share_bonus_day TEXT DEFAULT ""',
        'state TEXT DEFAULT ""',
        'ref_code TEXT',
        'referred_by TEXT',
        'ref_paid INTEGER DEFAULT 0',
        'streak INTEGER DEFAULT 0',
        'daily_streak INTEGER DEFAULT 0',
        'daily_best_streak INTEGER DEFAULT 0',
        'daily_last_completed TEXT',
        'last_admin_login_notify INTEGER DEFAULT 0',
        "country_code TEXT DEFAULT 'NG'",
        "fav_categories TEXT DEFAULT ''",
        'onboarded INTEGER DEFAULT 0'
    ] as $def) {
        if (!in_array(explode(' ', $def)[0], $cols)) {
            try {
                $pdo->exec("ALTER TABLE trivia_users ADD COLUMN $def");
            } catch (Throwable $e) { /* another concurrent request already added it */
            }
        }
    }
    $runCols = array_column($pdo->query('PRAGMA table_info(trivia_runs)')->fetchAll(), 'name');
    if (!in_array('cur_categories', $runCols))
        $pdo->exec('ALTER TABLE trivia_runs ADD COLUMN cur_categories TEXT');
    $qCols = array_column($pdo->query('PRAGMA table_info(trivia_questions)')->fetchAll(), 'name');
    foreach (['explanation TEXT', 'source TEXT', 'source_url TEXT', "image_url TEXT DEFAULT ''", "country_code TEXT DEFAULT ''", "event_tag TEXT DEFAULT ''", 'expires_at INTEGER DEFAULT 0'] as $def) {
        if (!in_array(explode(' ', $def)[0], $qCols)) {
            try {
                $pdo->exec("ALTER TABLE trivia_questions ADD COLUMN $def");
            } catch (Throwable $e) { /* another concurrent request already added it */
            }
        }
    }
    try {
        $pdo->exec('CREATE INDEX IF NOT EXISTS idx_tq_event ON trivia_questions(country_code, event_tag, expires_at)');
    } catch (Throwable $e) {
    }
    // Seed starter neutral civic pack for Nigeria 2027 General Elections (idempotent)
    try {
        $metaEl = $pdo->query("SELECT v FROM trivia_meta WHERE k='ng_elections_2027_v1'")->fetchColumn();
        if ($metaEl !== '1') {
            $evTag = 'Nigeria 2027 Elections';
            $evExp = strtotime('2027-04-30 23:59:59');
            $elQs = [
                ['Politics & Civics', 1, 'Which independent body is constitutionally responsible for conducting general elections in Nigeria?', ['INEC', 'EFCC', 'NPC', 'NCC'], 0, 'The Independent National Electoral Commission (INEC) organises federal and state elections across Nigeria.', '1999 Constitution of Nigeria'],
                ['Politics & Civics', 1, 'What is the minimum legal voting age for citizens in Nigerian general elections?', ['18 years', '16 years', '21 years', '25 years'], 0, 'Under the 1999 Constitution and Electoral Act, Nigerian citizens aged 18 and above may register and vote.', 'Electoral Act 2022'],
                ['Politics & Civics', 1, 'What card must a registered Nigerian voter present at the polling unit to be accredited to vote?', ['Permanent Voter Card (PVC)', 'Driver\'s Licence', 'International Passport', 'Birth Certificate'], 0, 'INEC requires a valid Permanent Voter Card (PVC) verified via BVAS for voter accreditation.', 'INEC Guidelines'],
                ['Politics & Civics', 2, 'In Nigerian elections, what does the INEC acronym BVAS stand for?', ['Bimodal Voter Accreditation System', 'Ballot Verification & Audit Service', 'Biometric Voting Access Software', 'Basic Voter Authentication Scanner'], 0, 'BVAS authenticates voters using fingerprints and facial recognition and uploads polling unit results to IReV.', 'INEC'],
                ['Politics & Civics', 2, 'Which online portal does INEC use to publish scanned polling unit result sheets for public viewing?', ['IReV', 'NIMC', 'TSA', 'CAC'], 0, 'The INEC Result Viewing Portal (IReV) allows citizens to view Form EC8A polling unit results in near real time.', 'INEC'],
                ['Politics & Civics', 2, 'Besides winning the highest votes nationwide, a Nigerian presidential candidate must score at least 25% of votes in how many states?', ['At least two-thirds of the 36 states (24 states) and the FCT', 'At least half of the 36 states (18 states)', 'All 36 states', 'At least 12 states'], 0, 'Section 134 of the 1999 Constitution requires both a plurality of votes and at least 25% in two-thirds of states and the FCT.', '1999 Constitution (Sec. 134)'],
                ['Politics & Civics', 2, 'How many Senators represent Nigeria\'s 36 states and the Federal Capital Territory in the National Assembly?', ['109', '72', '108', '360'], 0, 'Each of Nigeria\'s 36 states elects 3 Senators (108), plus 1 Senator representing the FCT, totaling 109.', '1999 Constitution'],
                ['Politics & Civics', 2, 'How many elected members sit in Nigeria\'s House of Representatives?', ['360', '109', '250', '400'], 0, 'Nigeria\'s House of Representatives comprises 360 federal constituencies allocated by population across the 36 states and FCT.', '1999 Constitution'],
                ['Politics & Civics', 3, 'In Nigeria\'s Fourth Republic (since 1999), how long is a single constitutional term for the President and State Governors?', ['4 years', '5 years', '6 years', '3 years'], 0, 'The President and State Governors serve 4-year terms and may be elected for a maximum of two terms.', '1999 Constitution'],
                ['Politics & Civics', 3, 'On Nigerian election days, which two sets of elections are traditionally held together on the first voting Saturday?', ['Presidential and National Assembly elections', 'Governorship and Local Government elections', 'Presidential and Governorship elections', 'Senate and State Assembly elections'], 0, 'INEC schedules Presidential and National Assembly (Senate & House) elections first, followed two weeks later by Governorship and State Houses of Assembly.', 'INEC Timetable'],
            ];
            $insEl = $pdo->prepare("INSERT OR IGNORE INTO trivia_questions (hash,category,difficulty,question,options,answer,explanation,source,source_url,image_url,country_code,event_tag,expires_at) VALUES (?,?,?,?,?,?,?,?,'','','NG',?,?)");
            $addedEl = 0;
            foreach ($elQs as $eq) {
                $hash = sha1('NG|ev|' . strtolower(preg_replace('/\s+/', ' ', $eq[2])));
                $insEl->execute([$hash, $eq[0], $eq[1], $eq[2], json_encode($eq[3], JSON_UNESCAPED_UNICODE), $eq[4], $eq[5], $eq[6], $evTag, $evExp]);
                if ($insEl->rowCount() > 0)
                    $addedEl++;
            }
            $pdo->prepare("INSERT OR IGNORE INTO country_events (country_code,title,event_date,status,expires_at,question_count,created_at) VALUES ('NG',?, 'Feb–Mar 2027', 'active', ?, ?, ?)")
                ->execute([$evTag, $evExp, max($addedEl, count($elQs)), time()]);
            $pdo->prepare("INSERT OR REPLACE INTO trivia_meta (k,v) VALUES ('ng_elections_2027_v1','1')")->execute();
        }
        $metaEl2 = $pdo->query("SELECT v FROM trivia_meta WHERE k='ng_elections_2027_v3'")->fetchColumn();
        if ($metaEl2 !== '1' && file_exists(__DIR__ . '/trivia-ng-elections-seed.php')) {
            if (!defined('TRIVIA_SEED'))
                define('TRIVIA_SEED', 1);
            $evTag = 'Nigeria 2027 Elections';
            $evExp = strtotime('2027-04-30 23:59:59');
            $extraQs = include __DIR__ . '/trivia-ng-elections-seed.php';
            if (is_array($extraQs)) {
                // Replace previous long-form election seed rows cleanly with tightened versions
                $pdo->prepare("DELETE FROM trivia_questions WHERE country_code='NG' AND event_tag=? AND LENGTH(question)>118")->execute([$evTag]);
                $insEl2 = $pdo->prepare("INSERT OR IGNORE INTO trivia_questions (hash,category,difficulty,question,options,answer,explanation,source,source_url,image_url,country_code,event_tag,expires_at) VALUES (?,?,?,?,?,?,?,?,'','','NG',?,?)");
                foreach ($extraQs as $eq) {
                    $hash = sha1('NG|ev|' . strtolower(preg_replace('/\s+/', ' ', (string) $eq[2])));
                    $insEl2->execute([$hash, $eq[0], (int) $eq[1], $eq[2], json_encode($eq[3], JSON_UNESCAPED_UNICODE), (int) $eq[4], $eq[5], $eq[6], $evTag, $evExp]);
                }
                $totalEl = (int) $pdo->query("SELECT COUNT(*) FROM trivia_questions WHERE country_code='NG' AND event_tag='Nigeria 2027 Elections'")->fetchColumn();
                $pdo->prepare("INSERT INTO country_events (country_code,title,event_date,status,expires_at,question_count,created_at) VALUES ('NG',?,'Feb–Mar 2027','active',?,?,?)
                ON CONFLICT(country_code,title) DO UPDATE SET question_count=excluded.question_count, expires_at=excluded.expires_at, status='active'")
                    ->execute([$evTag, $evExp, $totalEl, time()]);
            }
            $pdo->prepare("INSERT OR REPLACE INTO trivia_meta (k,v) VALUES ('ng_elections_2027_v3','1')")->execute();
        }
        $metaShort = $pdo->query("SELECT v FROM trivia_meta WHERE k='shorten_seed_v1'")->fetchColumn();
        if ($metaShort !== '1' && file_exists(__DIR__ . '/trivia-shorten-map.php')) {
            if (!defined('TRIVIA_SEED'))
                define('TRIVIA_SEED', 1);
            $sMap = include __DIR__ . '/trivia-shorten-map.php';
            if (is_array($sMap)) {
                $updS = $pdo->prepare('UPDATE OR IGNORE trivia_questions SET question=?, options=? WHERE question=?');
                foreach ($sMap as $sm) {
                    if (count($sm) === 3) {
                        $updS->execute([(string) $sm[1], json_encode($sm[2], JSON_UNESCAPED_UNICODE), (string) $sm[0]]);
                    }
                }
            }
            $pdo->prepare("INSERT OR REPLACE INTO trivia_meta (k,v) VALUES ('shorten_seed_v1','1')")->execute();
        }
        $metaAnn = $pdo->query("SELECT v FROM trivia_meta WHERE k='ann_big_update_2026_12_v1'")->fetchColumn();
        if ($metaAnn !== '1') {
            $annTitle = '✨ Big 3VIA-GO Update Is Live!';
            $annBody = "We've rolled out a __massive upgrade__ to make **3VIA-GO** even more fun:\n\n"
                . "• 💎 **25 Precious Stone Ranks** — Climb from Quartz to the mythic **1M-pt Red Diamond**!\n"
                . "• 🌍 **Global & Local Ranks** — Track Total Points, Global & Country rankings on Home.\n"
                . "• 💬 **Quick Chat & 🎁 Gifting** — Message friends & gift free hearts, lifelines, props, or points.\n"
                . "• ⚔️ **Smarter Live Duels** — Auto-pause on invites + post-duel reactions & notes.\n"
                . "• 👥 **Upgraded Ask-a-Friend** — Pauses *both* timers automatically for 15 seconds.\n"
                . "• 🔥 **Trending Event Rounds** — Timely event questions (starting with **Nigeria 2027 Elections**!).\n"
                . "• ⚡ **Faster & Crisper** — Shorter questions for quicker play + smoother speed.\n\n"
                . "*Jump in now and check your new Gemstone Rank!*";
            $pushBody = 'New Precious Stone Ranks (up to Red Diamond!), Quick Chat, Gifting, Smarter Duels & Trending Event rounds are live!';
            $nowAnn = time();
            $pdo->prepare("INSERT INTO trivia_announcements (title,body,tone,display_mode,is_visible,pushed_at,pushed_count,created_at,updated_at) VALUES (?,?,'aurora','modal',1,0,0,?,?)")
                ->execute([$annTitle, $annBody, $nowAnn, $nowAnn]);
            $annId = (int) $pdo->lastInsertId();
            $pdo->prepare("INSERT OR REPLACE INTO trivia_meta (k,v) VALUES ('ann_big_update_2026_12_v1','1')")->execute();
            try {
                $pushed = broadcast_announcement_push($pdo, $annTitle, $pushBody, $dataDir);
                if ($annId > 0)
                    $pdo->prepare('UPDATE trivia_announcements SET pushed_at=?, pushed_count=? WHERE id=?')->execute([$nowAnn, $pushed, $annId]);
            } catch (Throwable $e) { /* best-effort push */
            }
        }
        $metaReopenFb = $pdo->query("SELECT v FROM trivia_meta WHERE k='reopen_last3_feedback_v1'")->fetchColumn();
        if ($metaReopenFb !== '1') {
            $pdo->exec("UPDATE trivia_feedback SET status='open' WHERE id IN (SELECT id FROM trivia_feedback ORDER BY id DESC LIMIT 3)");
            $pdo->prepare("INSERT OR REPLACE INTO trivia_meta (k,v) VALUES ('reopen_last3_feedback_v1','1')")->execute();
        }
        $metaPlayLive = $pdo->query("SELECT v FROM trivia_meta WHERE k='ann_play_store_live_2026_12_v1'")->fetchColumn();
        if ($metaPlayLive !== '1') {
            $annTitle = '📱 3VIA-GO Is Now LIVE on Google Play!';
            $annBody = "**3VIA-GO** is officially __LIVE on the Android Google Play Store!__\n\n"
                . "Play faster, get instant duel & chat alerts, and climb to **Red Diamond** right from your home screen.\n\n"
                . "👉 [Download 3VIA-GO on Google Play Now](https://play.google.com/store/apps/details?id=top.chillon.threevia)\n\n"
                . "*Go download it now and leave us a 5-star review!* ⭐";
            $pushBody = '3VIA-GO is now LIVE on the Android Google Play Store! Go download the app now and climb the ranks!';
            $nowAnn = time();
            $pdo->prepare("INSERT INTO trivia_announcements (title,body,tone,display_mode,is_visible,pushed_at,pushed_count,created_at,updated_at) VALUES (?,?,'emerald','modal',1,0,0,?,?)")
                ->execute([$annTitle, $annBody, $nowAnn, $nowAnn]);
            $annId = (int) $pdo->lastInsertId();
            $pdo->prepare("INSERT OR REPLACE INTO trivia_meta (k,v) VALUES ('ann_play_store_live_2026_12_v1','1')")->execute();
            try {
                $pushed = broadcast_announcement_push($pdo, $annTitle, $pushBody, $dataDir);
                if ($annId > 0)
                    $pdo->prepare('UPDATE trivia_announcements SET pushed_at=?, pushed_count=? WHERE id=?')->execute([$nowAnn, $pushed, $annId]);
            } catch (Throwable $e) { /* best-effort push */
            }
        }
    } catch (Throwable $e) {
    }
    // Tag Nigeria-specific questions across ALL categories as 'NG' (one-time idempotent migration)
    try {
        $metaNg = $pdo->query("SELECT v FROM trivia_meta WHERE k='ng_tag_v2'")->fetchColumn();
        if ($metaNg !== '1') {
            $pdo->exec("UPDATE trivia_questions SET country_code='NG' WHERE category='Naija Culture' AND (country_code IS NULL OR country_code='')");
            $ngPattern = '/\b(nigeri(?:a|an|ans)|naija|lagos|abuja|kano|ibadan|enugu|kaduna|port harcourt|calabar|benin city|abeokuta|owerri|onitsha|aba women|warri|jos plateau|maiduguri|sokoto|zaria|ilorin|akure|asaba|uyo|yenagoa|lokoja|minna|bauchi|gombe|yola|jalingo|makurdi|lafia|abakaliki|awka|osogbo|ado-ekiti|umuahia|damaturu|dutse|birnin kebbi|gusau|katsina|ogun state|oyo state|ondo state|osun state|ekiti state|kwara state|kogi state|delta state|rivers state|edo state|imo state|anambra|ebonyi|abia state|cross river|akwa ibom|bayelsa|taraba|adamawa|borno|yobe|jigawa|zamfara|kebbi|nasarawa|benue state|plateau state|niger state|naira|kobo|inec|efcc|cbn|nysc|jamb|waec|neco|nnpc|ncdc|nafdac|frsc|ncc|nlc|asuu|ndlea|icpc|bvn|nollywood|super eagles|super falcons|npfl|yoruba|igbo|hausa|fulani|pidgin|biafra|lugard|azikiwe|awolowo|ahmadu bello|tafawa balewa|obasanjo|buhari|tinubu|goodluck jonathan|yar\'adua|abacha|babangida|murtala mohammed|yakubu gowon|aguiyi-ironsi|ojukwu|shagari|wole soyinka|chinua achebe|chimamanda|fela kuti|burna boy|wizkid|davido|tiwa savage|asake|don jazzy|2baba|tuface|p-square|olamide|kizz daniel|ayra starr|dangote|elumelu|otedola|adenuga|flutterwave|paystack|zobo|egusi|suya|amala|ewedu|ogbono|banga soup|ofada|moi moi|akara|puff-puff|kilishi|tuwo|afang|edikang|edikaikong|nsala|oha soup|okpa|nkwobi|isi ewu|pepper soup|garri|eba|pounded yam|danfo|okada|keke napep|agbero|owambe|aso ebi|gele|agbada|isiagu|zuma rock|olumo rock|yankari|obudu|erin ijesha|kanem-bornu|oyo empire|benin kingdom|nok culture|igbo-ukwu|ife bronze|benin bronze|third mainland|lekki|victoria island|ikeja|surulere|yaba|balogun market)\b/i';
            $allUntagged = $pdo->query("SELECT id, question, options, explanation FROM trivia_questions WHERE country_code IS NULL OR country_code=''")->fetchAll();
            $updNg = $pdo->prepare("UPDATE trivia_questions SET country_code='NG' WHERE id=?");
            foreach ($allUntagged as $qr) {
                $blob = (string) $qr['question'] . ' ' . (string) $qr['options'] . ' ' . (string) ($qr['explanation'] ?? '');
                if (preg_match($ngPattern, $blob)) {
                    $updNg->execute([(int) $qr['id']]);
                }
            }
            $pdo->prepare("INSERT OR REPLACE INTO trivia_meta (k,v) VALUES ('ng_tag_v2','1')")->execute();
        }
    } catch (Throwable $e) {
    }

    // Seed curated starter country packs (GB, US, CA, GH, KE, ZA) once
    try {
        $metaSeed = $pdo->query("SELECT v FROM trivia_meta WHERE k='country_seeds_v1'")->fetchColumn();
        if ($metaSeed !== '1' && file_exists(__DIR__ . '/trivia-country-seeds.php')) {
            if (!defined('TRIVIA_SEED'))
                define('TRIVIA_SEED', 1);
            $cRows = include __DIR__ . '/trivia-country-seeds.php';
            if (is_array($cRows)) {
                $insC = $pdo->prepare("INSERT OR IGNORE INTO trivia_questions (hash,category,difficulty,question,options,answer,explanation,source,source_url,image_url,country_code) VALUES (?,?,?,?,?,?,?,?,'','',?)");
                foreach ($cRows as $cr) {
                    $cCode = strtoupper(trim((string) $cr[0]));
                    $cCat = (string) $cr[1];
                    $cDiff = max(1, min(5, (int) $cr[2]));
                    $cQ = trim((string) $cr[3]);
                    $cOpts = is_array($cr[4]) ? array_values($cr[4]) : [];
                    $cAns = (int) $cr[5];
                    $cExp = trim((string) ($cr[6] ?? ''));
                    $cSrc = trim((string) ($cr[7] ?? ''));
                    if ($cCode === '' || $cQ === '' || count($cOpts) !== 4)
                        continue;
                    $hash = sha1($cCode . '|' . strtolower(preg_replace('/\s+/', ' ', $cQ)));
                    $insC->execute([$hash, $cCat, $cDiff, $cQ, json_encode($cOpts, JSON_UNESCAPED_UNICODE), $cAns, $cExp, $cSrc, $cCode]);
                }
            }
            $pdo->prepare("INSERT OR REPLACE INTO trivia_meta (k,v) VALUES ('country_seeds_v1','1')")->execute();
        }
    } catch (Throwable $e) {
    }
    // Seed 1,000 easy/simple questions (100 per category across 10 categories) once
    try {
        $metaEasy = $pdo->query("SELECT v FROM trivia_meta WHERE k='easy_pack_1000_v1'")->fetchColumn();
        if ($metaEasy !== '1' && file_exists(__DIR__ . '/trivia-easy-pack-seed.php')) {
            if (!defined('TRIVIA_SEED'))
                define('TRIVIA_SEED', 1);
            $easyRows = include __DIR__ . '/trivia-easy-pack-seed.php';
            if (is_array($easyRows)) {
                $pdo->beginTransaction();
                $insE = $pdo->prepare("INSERT OR IGNORE INTO trivia_questions (hash,category,difficulty,question,options,answer,explanation,source,country_code) VALUES (?,?,?,?,?,?,?,?,?)");
                foreach ($easyRows as $er) {
                    if (!is_array($er) || count($er) < 7)
                        continue;
                    $eCat = trim((string) $er[0]);
                    $eDiff = max(1, min(2, (int) $er[1]));
                    $eQ = trim((string) $er[2]);
                    $eOpts = is_array($er[3]) ? array_values($er[3]) : [];
                    $eAns = max(0, min(3, (int) $er[4]));
                    $eExp = trim((string) ($er[5] ?? ''));
                    $eSrc = trim((string) ($er[6] ?? ''));
                    $eCc = strtoupper(trim((string) ($er[7] ?? '')));
                    if ($eCat === '' || $eQ === '' || count($eOpts) !== 4)
                        continue;
                    $eHash = md5(strtolower($eQ));
                    $insE->execute([$eHash, $eCat, $eDiff, $eQ, json_encode($eOpts, JSON_UNESCAPED_UNICODE), $eAns, $eExp, $eSrc, $eCc]);
                }
                $pdo->prepare("INSERT OR REPLACE INTO trivia_meta (k,v) VALUES ('easy_pack_1000_v1','1')")->execute();
                $pdo->commit();
            }
        }
    } catch (Throwable $e) {
        if ($pdo->inTransaction())
            $pdo->rollBack();
    }
    // Lossless category consolidation & renames (World Facts->General Knowledge, Arts+Literature->Arts & Literature, Science+Nature & Animals->Science & Nature, Movies->Movies & TV, Other Sports->World Sports)
    try {
        $metaCat = $pdo->query("SELECT v FROM trivia_meta WHERE k='cat_consolidate_v1'")->fetchColumn();
        if ($metaCat !== '1') {
            $pdo->beginTransaction();
            foreach (CATEGORY_RENAMES as $oldCat => $newCat) {
                $pdo->prepare('UPDATE trivia_questions SET category=? WHERE category=?')->execute([$newCat, $oldCat]);
                $pdo->prepare('UPDATE country_events SET category=? WHERE category=?')->execute([$newCat, $oldCat]);
                // Merge mastery stats losslessly per user
                $mRows = $pdo->prepare('SELECT user_id, attempts, correct, tier, updated_at FROM trivia_category_stats WHERE category=?');
                $mRows->execute([$oldCat]);
                $upM = $pdo->prepare('INSERT INTO trivia_category_stats (user_id,category,attempts,correct,tier,updated_at) VALUES (?,?,?,?,?,?)
                ON CONFLICT(user_id,category) DO UPDATE SET attempts=trivia_category_stats.attempts+excluded.attempts, correct=trivia_category_stats.correct+excluded.correct, tier=MAX(trivia_category_stats.tier,excluded.tier), updated_at=MAX(trivia_category_stats.updated_at,excluded.updated_at)');
                foreach ($mRows->fetchAll() as $mr) {
                    $upM->execute([(string) $mr['user_id'], $newCat, (int) $mr['attempts'], (int) $mr['correct'], (int) $mr['tier'], (int) $mr['updated_at']]);
                }
                $pdo->prepare('DELETE FROM trivia_category_stats WHERE category=?')->execute([$oldCat]);
            }
            // Remap users' saved fav_categories JSON cleanly
            $uFavRows = $pdo->query("SELECT id, fav_categories FROM trivia_users WHERE fav_categories IS NOT NULL AND fav_categories<>'' AND fav_categories<>'[]'")->fetchAll();
            $upFav = $pdo->prepare('UPDATE trivia_users SET fav_categories=? WHERE id=?');
            foreach ($uFavRows as $uf) {
                $arr = json_decode((string) $uf['fav_categories'], true);
                if (!is_array($arr))
                    continue;
                $mapped = array_values(array_unique(array_intersect(array_map('normalize_category_name', $arr), CATEGORIES)));
                $upFav->execute([json_encode($mapped, JSON_UNESCAPED_UNICODE), (string) $uf['id']]);
            }
            $pdo->prepare("INSERT OR REPLACE INTO trivia_meta (k,v) VALUES ('cat_consolidate_v1','1')")->execute();
            $pdo->commit();
        }
    } catch (Throwable $e) {
        if ($pdo->inTransaction())
            $pdo->rollBack();
    }
    // Seed 300 questions for the 3 new categories (Gaming & Pop Culture, Brands & Logos, Space & Universe) once
    try {
        $metaNewCats = $pdo->query("SELECT v FROM trivia_meta WHERE k='new_cats_300_v1'")->fetchColumn();
        if ($metaNewCats !== '1' && file_exists(__DIR__ . '/trivia-new-cats-seed.php')) {
            if (!defined('TRIVIA_SEED'))
                define('TRIVIA_SEED', 1);
            $ncRows = include __DIR__ . '/trivia-new-cats-seed.php';
            if (is_array($ncRows)) {
                $pdo->beginTransaction();
                $insN = $pdo->prepare("INSERT OR IGNORE INTO trivia_questions (hash,category,difficulty,question,options,answer,explanation,source,country_code) VALUES (?,?,?,?,?,?,?,?,?)");
                foreach ($ncRows as $nr) {
                    if (!is_array($nr) || count($nr) < 7)
                        continue;
                    $nCat = normalize_category_name($nr[0]);
                    $nDiff = max(1, min(5, (int) $nr[1]));
                    $nQ = trim((string) $nr[2]);
                    $nOpts = is_array($nr[3]) ? array_values($nr[3]) : [];
                    $nAns = max(0, min(3, (int) $nr[4]));
                    $nExp = trim((string) ($nr[5] ?? ''));
                    $nSrc = trim((string) ($nr[6] ?? ''));
                    $nCc = strtoupper(trim((string) ($nr[7] ?? '')));
                    if (!in_array($nCat, CATEGORIES, true) || $nQ === '' || count($nOpts) !== 4)
                        continue;
                    $insN->execute([md5(strtolower($nQ)), $nCat, $nDiff, $nQ, json_encode($nOpts, JSON_UNESCAPED_UNICODE), $nAns, $nExp, $nSrc, $nCc]);
                }
                $pdo->prepare("INSERT OR REPLACE INTO trivia_meta (k,v) VALUES ('new_cats_300_v1','1')")->execute();
                $pdo->commit();
            }
        }
    } catch (Throwable $e) {
        if ($pdo->inTransaction())
            $pdo->rollBack();
    }
    // Migrate Nigeria-tagged History questions into dedicated 'Nigerian History' & seed Afrobeats + Nollywood (200 fresh NG questions)
    try {
        $metaNgCats = $pdo->query("SELECT v FROM trivia_meta WHERE k='ng_cats_pack_v1'")->fetchColumn();
        if ($metaNgCats !== '1') {
            $pdo->beginTransaction();
            $pdo->exec("UPDATE trivia_questions SET category='Nigerian History' WHERE category='History' AND country_code='NG'");
            if (file_exists(__DIR__ . '/trivia-ng-cats-seed.php')) {
                if (!defined('TRIVIA_SEED'))
                    define('TRIVIA_SEED', 1);
                $ngRows = include __DIR__ . '/trivia-ng-cats-seed.php';
                if (is_array($ngRows)) {
                    $insNg = $pdo->prepare("INSERT OR IGNORE INTO trivia_questions (hash,category,difficulty,question,options,answer,explanation,source,country_code) VALUES (?,?,?,?,?,?,?,?,?)");
                    foreach ($ngRows as $nr) {
                        if (!is_array($nr) || count($nr) < 7)
                            continue;
                        $nCat = normalize_category_name($nr[0]);
                        $nDiff = max(1, min(5, (int) $nr[1]));
                        $nQ = trim((string) $nr[2]);
                        $nOpts = is_array($nr[3]) ? array_values($nr[3]) : [];
                        $nAns = max(0, min(3, (int) $nr[4]));
                        $nExp = trim((string) ($nr[5] ?? ''));
                        $nSrc = trim((string) ($nr[6] ?? ''));
                        if (!in_array($nCat, CATEGORIES, true) || $nQ === '' || count($nOpts) !== 4)
                            continue;
                        $insNg->execute([md5(strtolower($nQ)), $nCat, $nDiff, $nQ, json_encode($nOpts, JSON_UNESCAPED_UNICODE), $nAns, $nExp, $nSrc, 'NG']);
                    }
                }
            }
            $pdo->prepare("INSERT OR REPLACE INTO trivia_meta (k,v) VALUES ('ng_cats_pack_v1','1')")->execute();
            $pdo->commit();
        }
    } catch (Throwable $e) {
        if ($pdo->inTransaction())
            $pdo->rollBack();
    }
    // Seed 500 self-hosted visual questions (flags, maths/logic SVGs, space/science SVGs, WebP photos) once
    try {
        $metaVis = $pdo->query("SELECT v FROM trivia_meta WHERE k='visual_pack_500_v1'")->fetchColumn();
        if ($metaVis !== '1' && file_exists(__DIR__ . '/trivia-visual-pack-seed.php')) {
            if (!defined('TRIVIA_SEED'))
                define('TRIVIA_SEED', 1);
            $visRows = include __DIR__ . '/trivia-visual-pack-seed.php';
            if (is_array($visRows)) {
                $pdo->beginTransaction();
                $insV = $pdo->prepare("INSERT OR IGNORE INTO trivia_questions (hash,category,difficulty,question,options,answer,explanation,source,image_url,country_code) VALUES (?,?,?,?,?,?,?,?,?,?)");
                foreach ($visRows as $vr) {
                    if (!is_array($vr) || count($vr) < 8)
                        continue;
                    $vCat = normalize_category_name($vr[0]);
                    $vDiff = max(1, min(5, (int) $vr[1]));
                    $vQ = trim((string) $vr[2]);
                    $vOpts = is_array($vr[3]) ? array_values($vr[3]) : [];
                    $vAns = max(0, min(3, (int) $vr[4]));
                    $vExp = trim((string) ($vr[5] ?? ''));
                    $vSrc = trim((string) ($vr[6] ?? ''));
                    $vImg = trim((string) ($vr[7] ?? ''));
                    $vCc = strtoupper(trim((string) ($vr[8] ?? '')));
                    if (!in_array($vCat, CATEGORIES, true) || $vQ === '' || $vImg === '' || count($vOpts) !== 4)
                        continue;
                    // Hash includes image_url so distinct visual questions sharing a prompt (e.g. flag IDs) never collide
                    $vHash = md5(strtolower($vQ . '|' . $vImg));
                    $insV->execute([$vHash, $vCat, $vDiff, $vQ, json_encode($vOpts, JSON_UNESCAPED_UNICODE), $vAns, $vExp, $vSrc, $vImg, $vCc]);
                }
                $pdo->prepare("INSERT OR REPLACE INTO trivia_meta (k,v) VALUES ('visual_pack_500_v1','1')")->execute();
                $pdo->commit();
            }
        }
    } catch (Throwable $e) {
        if ($pdo->inTransaction())
            $pdo->rollBack();
    }
    // Seed 130 Highlighted Map visual questions (93 World Country Maps + 37 Nigeria State Maps) once
    try {
        $metaMaps = $pdo->query("SELECT v FROM trivia_meta WHERE k='maps_pack_130_v1'")->fetchColumn();
        if ($metaMaps !== '1' && file_exists(__DIR__ . '/trivia-maps-seed.php')) {
            if (!defined('TRIVIA_SEED'))
                define('TRIVIA_SEED', 1);
            $mapRows = include __DIR__ . '/trivia-maps-seed.php';
            if (is_array($mapRows)) {
                $pdo->beginTransaction();
                $insM = $pdo->prepare("INSERT OR IGNORE INTO trivia_questions (hash,category,difficulty,question,options,answer,explanation,source,image_url,country_code) VALUES (?,?,?,?,?,?,?,?,?,?)");
                foreach ($mapRows as $mr) {
                    if (!is_array($mr) || count($mr) < 8)
                        continue;
                    $mCat = normalize_category_name($mr[0]);
                    $mDiff = max(1, min(5, (int) $mr[1]));
                    $mQ = trim((string) $mr[2]);
                    $mOpts = is_array($mr[3]) ? array_values($mr[3]) : [];
                    $mAns = max(0, min(3, (int) $mr[4]));
                    $mExp = trim((string) ($mr[5] ?? ''));
                    $mSrc = trim((string) ($mr[6] ?? ''));
                    $mImg = trim((string) ($mr[7] ?? ''));
                    $mCc = strtoupper(trim((string) ($mr[8] ?? '')));
                    if (!in_array($mCat, CATEGORIES, true) || $mQ === '' || $mImg === '' || count($mOpts) !== 4)
                        continue;
                    $mHash = md5(strtolower($mQ . '|' . $mImg));
                    $insM->execute([$mHash, $mCat, $mDiff, $mQ, json_encode($mOpts, JSON_UNESCAPED_UNICODE), $mAns, $mExp, $mSrc, $mImg, $mCc]);
                }
                $pdo->prepare("INSERT OR REPLACE INTO trivia_meta (k,v) VALUES ('maps_pack_130_v1','1')")->execute();
                $pdo->commit();
            }
        }
    } catch (Throwable $e) {
        if ($pdo->inTransaction())
            $pdo->rollBack();
    }
    // Seed 500 fun, quirky 'Wait, Really?!' & Riddles trivia questions (400 Global + 100 Nigeria-only) once
    try {
        $metaQuirky = $pdo->query("SELECT v FROM trivia_meta WHERE k='quirky_pack_500_v1'")->fetchColumn();
        if ($metaQuirky !== '1' && file_exists(__DIR__ . '/trivia-quirky-pack-seed.php')) {
            if (!defined('TRIVIA_SEED'))
                define('TRIVIA_SEED', 1);
            $qRows = include __DIR__ . '/trivia-quirky-pack-seed.php';
            if (is_array($qRows)) {
                $pdo->beginTransaction();
                $insQ = $pdo->prepare("INSERT OR IGNORE INTO trivia_questions (hash,category,difficulty,question,options,answer,explanation,source,country_code) VALUES (?,?,?,?,?,?,?,?,?)");
                foreach ($qRows as $qr) {
                    if (!is_array($qr) || count($qr) < 7)
                        continue;
                    $qCat = normalize_category_name($qr[0]);
                    $qDiff = max(1, min(5, (int) $qr[1]));
                    $qTxt = trim((string) $qr[2]);
                    $qOpts = is_array($qr[3]) ? array_values($qr[3]) : [];
                    $qAns = max(0, min(3, (int) $qr[4]));
                    $qExp = trim((string) ($qr[5] ?? ''));
                    $qSrc = trim((string) ($qr[6] ?? ''));
                    $qCc = strtoupper(trim((string) ($qr[7] ?? '')));
                    if (!in_array($qCat, CATEGORIES, true) || $qTxt === '' || count($qOpts) !== 4)
                        continue;
                    $insQ->execute([md5(strtolower($qTxt)), $qCat, $qDiff, $qTxt, json_encode($qOpts, JSON_UNESCAPED_UNICODE), $qAns, $qExp, $qSrc, $qCc]);
                }
                $pdo->prepare("INSERT OR REPLACE INTO trivia_meta (k,v) VALUES ('quirky_pack_500_v1','1')")->execute();
                $pdo->commit();
            }
        }
    } catch (Throwable $e) {
        if ($pdo->inTransaction())
            $pdo->rollBack();
    }
    // One-time live DB semantic deduplication: remove paraphrased near-duplicate questions (same correct answer + high wording overlap)
    // Keeps the best version (prefers visual/image_url version, then has explanation, then shorter/crisper wording). Never touches distinct visual puzzles with different image_urls.
    try {
        $metaDedup = $pdo->query("SELECT v FROM trivia_meta WHERE k='dedup_semantic_v1'")->fetchColumn();
        if ($metaDedup !== '1') {
            $stop = array_flip(['the','a','an','of','in','on','is','was','are','were','which','what','who','where','when','how','did','does','do','to','and','for','by','with','at','as','from','that','this','these','those','has','have','had','it','its','or','name','following','called','known','be','into','about','most','many','can','you','your','they','their','one','two','three','first','world','country','city','planet','animal','food','famous','used','make','made','found','located','nigeria','nigerian']);
            $allQs = $pdo->query("SELECT id, question, options, answer, explanation, image_url FROM trivia_questions ORDER BY id ASC")->fetchAll();
            $byAns = [];
            foreach ($allQs as $r) {
                $opts = json_decode((string)$r['options'], true);
                if (!is_array($opts) || !isset($opts[(int)$r['answer']])) continue;
                $ansNorm = trim(preg_replace('/[^a-z0-9]+/', ' ', strtolower((string)$opts[(int)$r['answer']])));
                if (strlen($ansNorm) < 3) continue;
                $words = preg_split('/[^a-z0-9]+/', strtolower((string)$r['question']), -1, PREG_SPLIT_NO_EMPTY);
                $toks = [];
                foreach ($words as $w) {
                    if (strlen($w) > 2 && !isset($stop[$w])) $toks[$w] = true;
                }
                $byAns[$ansNorm][] = [
                    'id' => (int)$r['id'],
                    'qlen' => strlen((string)$r['question']),
                    'hasImg' => trim((string)($r['image_url'] ?? '')) !== '' ? 1 : 0,
                    'img' => trim((string)($r['image_url'] ?? '')),
                    'hasExp' => trim((string)($r['explanation'] ?? '')) !== '' ? 1 : 0,
                    'toks' => $toks,
                ];
            }
            $toDelete = [];
            foreach ($byAns as $ansNorm => $group) {
                if (count($group) < 2 || count($group) > 100) continue;
                // Sort best-first: has image > has explanation > crisper length <=120 > smaller id
                usort($group, function($a, $b) {
                    if ($a['hasImg'] !== $b['hasImg']) return $b['hasImg'] - $a['hasImg'];
                    if ($a['hasExp'] !== $b['hasExp']) return $b['hasExp'] - $a['hasExp'];
                    $aShort = $a['qlen'] <= 120 ? 1 : 0;
                    $bShort = $b['qlen'] <= 120 ? 1 : 0;
                    if ($aShort !== $bShort) return $bShort - $aShort;
                    return $a['id'] - $b['id'];
                });
                $kept = [];
                foreach ($group as $cand) {
                    $isDup = false;
                    $cCnt = count($cand['toks']);
                    foreach ($kept as $k) {
                        // Never deduplicate two distinct visual puzzles (e.g. different flags, maps, or balance scales)
                        if ($cand['hasImg'] && $k['hasImg'] && $cand['img'] !== $k['img']) continue;
                        $kCnt = count($k['toks']);
                        if ($cCnt === 0 || $kCnt === 0) continue;
                        $inter = count(array_intersect_key($cand['toks'], $k['toks']));
                        if ($inter === 0) continue;
                        $union = $cCnt + $kCnt - $inter;
                        $jacc = $union > 0 ? ($inter / $union) : 0;
                        $minOv = $inter / min($cCnt, $kCnt);
                        if ($jacc >= 0.45 || ($inter >= 2 && $minOv >= 0.65)) {
                            $isDup = true;
                            break;
                        }
                    }
                    if ($isDup) $toDelete[] = $cand['id'];
                    else $kept[] = $cand;
                }
            }
            $pdo->beginTransaction();
            foreach (array_chunk($toDelete, 200) as $chunk) {
                $ph = implode(',', array_fill(0, count($chunk), '?'));
                $pdo->prepare("DELETE FROM trivia_questions WHERE id IN ($ph)")->execute($chunk);
            }
            $pdo->prepare("INSERT OR REPLACE INTO trivia_meta (k,v) VALUES ('dedup_semantic_v1','1')")->execute();
            $pdo->prepare("INSERT OR REPLACE INTO trivia_meta (k,v) VALUES ('dedup_semantic_v1_removed',?)")->execute([(string)count($toDelete)]);
            $pdo->commit();
        }
    } catch (Throwable $e) {
        if ($pdo->inTransaction())
            $pdo->rollBack();
    }
    // Move niche classical art & ancient architecture visual questions from D1/D2 up to D3 (Medium) so Very Easy & Easy stay genuinely approachable
    try {
        $metaRegrade = $pdo->query("SELECT v FROM trivia_meta WHERE k='regrade_art_hist_visuals_v1'")->fetchColumn();
        if ($metaRegrade !== '1') {
            $harderImgs = [
                '/trivia-media/photos/p2_parthenon.webp',
                '/trivia-media/photos/p2_angkor_wat.webp',
                '/trivia-media/photos/p2_chichen_itza.webp',
                '/trivia-media/photos/p2_brandenburg_gate.webp',
                '/trivia-media/photos/p2_forbidden_city.webp',
                '/trivia-media/photos/p2_arc_de_triomphe.webp',
                '/trivia-media/photos/p2_alhambra.webp',
                '/trivia-media/photos/p2_hagia_sophia.webp',
                '/trivia-media/photos/p2_borobudur.webp',
                '/trivia-media/photos/p2_potala_palace.webp',
                '/trivia-media/photos/p2_acropolis.webp',
                '/trivia-media/photos/p2_trevi_fountain.webp',
                '/trivia-media/photos/p3_pearl_earring.webp',
                '/trivia-media/photos/p3_great_wave.webp',
                '/trivia-media/photos/p3_the_thinker.webp',
                '/trivia-media/photos/p3_birth_of_venus.webp',
                '/trivia-media/photos/p3_american_gothic.webp',
                '/trivia-media/photos/p3_nighthawks.webp',
                '/trivia-media/photos/p3_the_kiss_klimt.webp',
                '/trivia-media/photos/p3_school_of_athens.webp',
                '/trivia-media/photos/p3_night_watch.webp',
                '/trivia-media/photos/p3_liberty_leading.webp',
            ];
            $ph = implode(',', array_fill(0, count($harderImgs), '?'));
            $pdo->prepare("UPDATE trivia_questions SET difficulty=3 WHERE image_url IN ($ph) AND difficulty < 3")->execute($harderImgs);
            $pdo->prepare("INSERT OR REPLACE INTO trivia_meta (k,v) VALUES ('regrade_art_hist_visuals_v1','1')")->execute();
        }
    } catch (Throwable $e) {
    }
    $pdo->exec('CREATE INDEX IF NOT EXISTS idx_tu_ref ON trivia_users(ref_code)');
    $trcols = array_column($pdo->query('PRAGMA table_info(trivia_runs)')->fetchAll(), 'name');
    foreach ([
        'combo INTEGER DEFAULT 0',
        'cur_extra_sec INTEGER DEFAULT 0',
        'cur_help_sec INTEGER DEFAULT 0',
        'cur_pause_started INTEGER DEFAULT 0',
        'cur_paused_sec INTEGER DEFAULT 0',
        'cur_pause_cap INTEGER DEFAULT 30',
        'start_level INTEGER DEFAULT 0',
        'start_best INTEGER DEFAULT 0',
        'run_earned INTEGER DEFAULT 0',
        'run_correct INTEGER DEFAULT 0',
        'run_answered INTEGER DEFAULT 0',
        'run_best_combo INTEGER DEFAULT 0',
        'run_bank_bonus INTEGER DEFAULT 0',
        'run_chest_coins INTEGER DEFAULT 0',
        'ended_at INTEGER DEFAULT 0',
        'checkpoint_ready INTEGER DEFAULT 0',
        'checkpoint_level INTEGER DEFAULT 0',
        'next_mult INTEGER DEFAULT 0',
        'save_available INTEGER DEFAULT 0',
        'save_deadline INTEGER DEFAULT 0',
        'save_used INTEGER DEFAULT 0',
        "chosen_categories TEXT DEFAULT ''",
        'chosen_tier INTEGER DEFAULT 0'
    ] as $def) {
        if (!in_array(explode(' ', $def)[0], $trcols)) {
            try {
                $pdo->exec("ALTER TABLE trivia_runs ADD COLUMN $def");
            } catch (Throwable $e) { /* another concurrent request already added it */
            }
        }
    }
    $fhrCols = array_column($pdo->query('PRAGMA table_info(friend_help_requests)')->fetchAll(), 'name');
    if (!in_array('helper_run_id', $fhrCols)) {
        try {
            $pdo->exec('ALTER TABLE friend_help_requests ADD COLUMN helper_run_id INTEGER DEFAULT 0');
        } catch (Throwable $e) { /* concurrent migration */
        }
    }
    $fcols = array_column($pdo->query('PRAGMA table_info(trivia_feedback)')->fetchAll(), 'name');
    if (!in_array('rating', $fcols))
        $pdo->exec('ALTER TABLE trivia_feedback ADD COLUMN rating INTEGER DEFAULT 0');
    $acols = array_column($pdo->query('PRAGMA table_info(airtime_requests)')->fetchAll(), 'name');
    foreach (['notified INTEGER DEFAULT 0', "kind TEXT DEFAULT 'coins'", 'week_start TEXT', 'week_rank INTEGER', 'challenge_code TEXT'] as $def) {
        if (!in_array(explode(' ', $def)[0], $acols)) {
            try {
                $pdo->exec("ALTER TABLE airtime_requests ADD COLUMN $def");
            } catch (Throwable $e) { /* another concurrent request already added it */
            }
        }
    }
    $pdo->exec("CREATE UNIQUE INDEX IF NOT EXISTS idx_ar_weekly_claim ON airtime_requests(user_id, week_start) WHERE kind='weekly'");
    $pdo->exec("CREATE UNIQUE INDEX IF NOT EXISTS idx_ar_duel_claim ON airtime_requests(challenge_code) WHERE kind='duel' AND challenge_code IS NOT NULL");
    $pdo->exec('CREATE INDEX IF NOT EXISTS idx_ar_user ON airtime_requests(user_id, created_at)');
    $ccols = array_column($pdo->query('PRAGMA table_info(trivia_challenges)')->fetchAll(), 'name');
    foreach (['target_id TEXT DEFAULT ""', 'category TEXT DEFAULT ""', 'level INTEGER DEFAULT 0', 'difficulty INTEGER DEFAULT 0', 'prize_naira INTEGER DEFAULT 0', 'winner_id TEXT DEFAULT ""', 'settled_at INTEGER DEFAULT 0'] as $def) {
        if (!in_array(explode(' ', $def)[0], $ccols)) {
            try {
                $pdo->exec("ALTER TABLE trivia_challenges ADD COLUMN $def");
            } catch (Throwable $e) { /* another concurrent request already added it */
            }
        }
    }
    $pdo->exec('CREATE INDEX IF NOT EXISTS idx_tc_target ON trivia_challenges(target_id, settled_at)');
    $racols = array_column($pdo->query('PRAGMA table_info(rank_alerts)')->fetchAll(), 'name');
    if (!in_array('kind', $racols))
        $pdo->exec("ALTER TABLE rank_alerts ADD COLUMN kind TEXT DEFAULT 'rank'");
    $ldcols = array_column($pdo->query('PRAGMA table_info(live_duels)')->fetchAll(), 'name');
    foreach (['is_random INTEGER DEFAULT 0', 'bot_mode INTEGER DEFAULT 0', "persona_name TEXT DEFAULT ''", "persona_avatar TEXT DEFAULT ''", "persona_state TEXT DEFAULT ''", 'target_run_id INTEGER DEFAULT 0'] as $def) {
        if (!in_array(explode(' ', $def)[0], $ldcols)) {
            try {
                $pdo->exec("ALTER TABLE live_duels ADD COLUMN $def");
            } catch (Throwable $e) { /* concurrent migration */
            }
        }
    }
    @file_put_contents($schemaStampFile, '1');
}


function seed_questions($pdo, $file)
{
    if (!file_exists($file))
        return 0;
    if (!defined('TRIVIA_SEED'))
        define('TRIVIA_SEED', 1);
    $rows = include $file;
    if (!is_array($rows))
        return 0;
    $st = $pdo->prepare("INSERT INTO trivia_questions (hash,category,difficulty,question,options,answer,explanation,source,source_url,image_url) VALUES (?,?,?,?,?,?,?,?,?,?)
        ON CONFLICT(hash) DO UPDATE SET
            explanation=CASE WHEN trivia_questions.explanation IS NULL OR trivia_questions.explanation='' THEN excluded.explanation ELSE trivia_questions.explanation END,
            source=CASE WHEN trivia_questions.source IS NULL OR trivia_questions.source='' THEN excluded.source ELSE trivia_questions.source END,
            source_url=CASE WHEN trivia_questions.source_url IS NULL OR trivia_questions.source_url='' THEN excluded.source_url ELSE trivia_questions.source_url END,
            image_url=CASE WHEN trivia_questions.image_url IS NULL OR trivia_questions.image_url='' THEN excluded.image_url ELSE trivia_questions.image_url END");
    $n = 0;
    foreach ($rows as $r) {
        $n += add_question($st, $r[0], (int) $r[1], $r[2], $r[3], (int) $r[4], (string) ($r[5] ?? ''), (string) ($r[6] ?? ''), (string) ($r[7] ?? ''), (string) ($r[8] ?? ''));
    }
    return $n;
}
function seed_proverb_questions($pdo)
{
    $st = $pdo->prepare("SELECT COUNT(*) total, SUM(CASE WHEN explanation IS NULL OR explanation='' OR source IS NULL OR source='' THEN 1 ELSE 0 END) missing FROM trivia_questions WHERE category=?");
    $st->execute(['Proverbs & Idioms']);
    $row = $st->fetch();
    if ((int) $row['total'] >= 50 && (int) $row['missing'] === 0)
        return 0;
    return seed_questions($pdo, __DIR__ . '/trivia-proverbs-seed.php');
}
function norm_words($q)
{
    static $stop = ['the', 'a', 'an', 'of', 'in', 'on', 'is', 'was', 'which', 'what', 'who', 'where', 'when', 'how', 'did', 'does', 'do', 'to', 'and', 'for', 'by', 'with', 'at', 'as', 'from', 'that', 'this', 'these', 'are', 'were', 'be', 'has', 'have', 'had', 'it', 'its', 'or', 'name', 'following', 'called', 'known'];
    $w = preg_split('/[^a-z0-9]+/', strtolower($q), -1, PREG_SPLIT_NO_EMPTY);
    return array_values(array_unique(array_diff($w, $stop)));
}
function too_similar($words, $pool)
{
    foreach ($pool as $other) {
        $inter = count(array_intersect($words, $other));
        $union = count($words) + count($other) - $inter;
        if ($union > 0 && $inter / $union >= 0.6)
            return true;
    }
    return false;
}
function add_question($st, $cat, $diff, $q, $opts, $ans, $explanation = '', $source = '', $sourceUrl = '', $imageUrl = '')
{
    $cat = normalize_category_name($cat);
    if (!in_array($cat, CATEGORIES) || $diff < 1 || $diff > 5 || count($opts) !== 4 || $ans < 0 || $ans > 3)
        return 0;
    $explanation = substr(trim((string) $explanation), 0, 600);
    $source = substr(trim((string) $source), 0, 200);
    $sourceUrl = trim((string) $sourceUrl);
    if ($sourceUrl !== '' && (!filter_var($sourceUrl, FILTER_VALIDATE_URL) || !preg_match('#^https?://#i', $sourceUrl)))
        $sourceUrl = '';
    if ($source === '' && $sourceUrl !== '')
        $source = parse_url($sourceUrl, PHP_URL_HOST) ?: 'Source';
    $imageUrl = substr(trim((string) $imageUrl), 0, 500);
    $st->execute([md5(strtolower(trim($q))), $cat, $diff, trim($q), json_encode(array_values($opts), JSON_UNESCAPED_UNICODE), $ans, $explanation, $source, substr($sourceUrl, 0, 500), $imageUrl]);
    return $st->rowCount();
}
function parse_json_list($text)
{
    $text = trim((string) $text);
    if ($text === '')
        return null;
    if (preg_match('/^```(?:json)?\s*(.*?)\s*```$/is', $text, $m))
        $text = trim($m[1]);
    $data = json_decode($text, true);
    if (!is_array($data)) {
        $start = strpos($text, '[');
        $end = strrpos($text, ']');
        if ($start !== false && $end !== false && $end > $start) {
            $data = json_decode(substr($text, $start, $end - $start + 1), true);
        }
    }
    if (!is_array($data))
        return null;
    if (isset($data['questions']) && is_array($data['questions']))
        return $data['questions'];
    if (isset($data['results']) && is_array($data['results']))
        return $data['results'];
    return $data;
}
function gemini_json($cfg, $model, $prompt, $temperature = 0.7)
{
    if (empty($cfg['geminiApiKey']))
        fail('geminiApiKey not configured in trivia_config.json', 500);
    if (!preg_match('/^gemini-[a-z0-9.\-]+$/i', $model))
        fail('Bad model');
    $ch = curl_init("https://generativelanguage.googleapis.com/v1beta/models/$model:generateContent?key=" . urlencode($cfg['geminiApiKey']));
    curl_setopt_array($ch, [
        CURLOPT_RETURNTRANSFER => true,
        CURLOPT_POST => true,
        CURLOPT_TIMEOUT => 120,
        CURLOPT_HTTPHEADER => ['Content-Type: application/json'],
        CURLOPT_POSTFIELDS => json_encode(['contents' => [['parts' => [['text' => $prompt]]]], 'generationConfig' => ['temperature' => $temperature, 'responseMimeType' => 'application/json']])
    ]);
    $raw = curl_exec($ch);
    $curlError = curl_error($ch);
    curl_close($ch);
    if ($raw === false)
        fail('Generation failed: ' . ($curlError ?: 'network error'), 502);
    $res = json_decode($raw, true);
    $list = parse_json_list($res['candidates'][0]['content']['parts'][0]['text'] ?? '');
    if (!is_array($list))
        fail('Generation failed: ' . ($res['error']['message'] ?? 'bad response'), 502);
    return array_values($list);
}
function gemini_json_grounded($cfg, $model, $prompt, $temperature = 0.45)
{
    if (empty($cfg['geminiApiKey']))
        fail('geminiApiKey not configured in trivia_config.json', 500);
    if (!preg_match('/^gemini-[a-z0-9.\-]+$/i', $model))
        fail('Bad model');
    $ch = curl_init("https://generativelanguage.googleapis.com/v1beta/models/$model:generateContent?key=" . urlencode($cfg['geminiApiKey']));
    curl_setopt_array($ch, [
        CURLOPT_RETURNTRANSFER => true,
        CURLOPT_POST => true,
        CURLOPT_TIMEOUT => 90,
        CURLOPT_HTTPHEADER => ['Content-Type: application/json'],
        CURLOPT_POSTFIELDS => json_encode([
            'contents' => [['parts' => [['text' => $prompt]]]],
            'tools' => [['google_search' => new stdClass()]],
            'generationConfig' => ['temperature' => $temperature],
        ]),
    ]);
    $raw = curl_exec($ch);
    curl_close($ch);
    if ($raw !== false) {
        $res = json_decode($raw, true);
        $parts = $res['candidates'][0]['content']['parts'] ?? [];
        $txt = '';
        foreach ($parts as $p) {
            if (!empty($p['text']))
                $txt .= $p['text'] . "\n";
        }
        $list = parse_json_list($txt);
        if (is_array($list) && count($list) > 0)
            return array_values($list);
    }
    return gemini_json($cfg, $model, $prompt, $temperature);
}
if ((int) $pdo->query('SELECT COUNT(*) c FROM trivia_questions')->fetch()['c'] === 0)
    seed_questions($pdo, __DIR__ . '/trivia-seed.php');
seed_proverb_questions($pdo);

function balance($pdo, $uid)
{
    $s = $pdo->prepare('SELECT COALESCE(SUM(delta),0) b FROM coin_ledger WHERE user_id=?');
    $s->execute([$uid]);
    return (int) $s->fetch()['b'];
}
function credit($pdo, $uid, $d, $why)
{
    $pdo->prepare('INSERT INTO coin_ledger (user_id,delta,reason,created_at) VALUES (?,?,?,?)')->execute([$uid, $d, $why, time()]);
}

function body()
{
    $j = json_decode(file_get_contents('php://input'), true);
    return is_array($j) ? $j : [];
}

function auth_user($pdo)
{
    $h = $_SERVER['HTTP_AUTHORIZATION'] ?? ($_SERVER['REDIRECT_HTTP_AUTHORIZATION'] ?? '');
    $t = preg_match('/Bearer\s+(\S+)/', $h, $m) ? $m[1] : ($_GET['token'] ?? '');
    if (!$t)
        fail('Not signed in', 401);
    $s = $pdo->prepare('SELECT u.* FROM trivia_sessions s JOIN trivia_users u ON u.id=s.user_id WHERE s.token=?');
    $s->execute([$t]);
    $u = $s->fetch();
    if (!$u) {
        $s2 = $pdo->prepare('SELECT * FROM trivia_users WHERE token=?');
        $s2->execute([$t]);
        $u = $s2->fetch();
    }
    if (!$u)
        fail('Session expired', 401);
    $pdo->prepare('UPDATE trivia_users SET last_seen=? WHERE id=?')->execute([time(), $u['id']]);
    return $u;
}

function optional_user_id($pdo)
{
    $h = $_SERVER['HTTP_AUTHORIZATION'] ?? ($_SERVER['REDIRECT_HTTP_AUTHORIZATION'] ?? '');
    $t = preg_match('/Bearer\s+(\S+)/', $h, $m) ? $m[1] : ($_GET['token'] ?? '');
    if (!$t)
        return '';
    $s = $pdo->prepare('SELECT user_id AS id FROM trivia_sessions WHERE token=?');
    $s->execute([$t]);
    $row = $s->fetch();
    if (!$row) {
        $s2 = $pdo->prepare('SELECT id FROM trivia_users WHERE token=?');
        $s2->execute([$t]);
        $row = $s2->fetch();
    }
    return $row ? (string) $row['id'] : '';
}

function friend_status_map($pdo, $uid)
{
    if ($uid === '')
        return [];
    $st = $pdo->prepare('SELECT user_a, user_b, status, requested_by FROM trivia_friendships WHERE user_a=? OR user_b=?');
    $st->execute([$uid, $uid]);
    $map = [];
    foreach ($st->fetchAll() as $row) {
        $other = (string) $row['user_a'] === (string) $uid ? (string) $row['user_b'] : (string) $row['user_a'];
        if ($row['status'] === 'accepted')
            $map[$other] = 'friends';
        elseif ($row['status'] === 'pending')
            $map[$other] = ((string) $row['requested_by'] === (string) $uid) ? 'pending_out' : 'pending_in';
        elseif ($row['status'] === 'blocked')
            $map[$other] = 'blocked';
    }
    return $map;
}
function ensure_ref_code($pdo, $u)
{
    if (!empty($u['ref_code']))
        return $u['ref_code'];
    for ($i = 0; $i < 10; $i++) {
        $code = strtoupper(substr(bin2hex(random_bytes(4)), 0, 6));
        $c = $pdo->prepare('SELECT 1 FROM trivia_users WHERE ref_code=?');
        $c->execute([$code]);
        if (!$c->fetch()) {
            $pdo->prepare('UPDATE trivia_users SET ref_code=? WHERE id=?')->execute([$code, $u['id']]);
            return $code;
        }
    }
    return '';
}
function user_is_online($lastSeen, $now = null)
{
    $now = $now ?? time();
    return (int) $lastSeen >= $now - ONLINE_WINDOW_SEC;
}
function rank_for_points($totalPoints)
{
    $pts = max(0, (int) $totalPoints);
    static $tiers = [
    ['stone' => 'red_diamond', 'tier' => null, 'title' => 'Red Diamond', 'badge' => '♦️', 'min' => 1000000, 'mythic' => true],
    ['stone' => 'black_diamond', 'tier' => 'III', 'title' => 'Black Diamond III', 'badge' => '🖤', 'min' => 350000, 'mythic' => false],
    ['stone' => 'black_diamond', 'tier' => 'II', 'title' => 'Black Diamond II', 'badge' => '🖤', 'min' => 250000, 'mythic' => false],
    ['stone' => 'black_diamond', 'tier' => 'I', 'title' => 'Black Diamond I', 'badge' => '🖤', 'min' => 185000, 'mythic' => false],
    ['stone' => 'diamond', 'tier' => 'III', 'title' => 'Diamond III', 'badge' => '💎', 'min' => 140000, 'mythic' => false],
    ['stone' => 'diamond', 'tier' => 'II', 'title' => 'Diamond II', 'badge' => '💎', 'min' => 105000, 'mythic' => false],
    ['stone' => 'diamond', 'tier' => 'I', 'title' => 'Diamond I', 'badge' => '💎', 'min' => 80000, 'mythic' => false],
    ['stone' => 'ruby', 'tier' => 'III', 'title' => 'Ruby III', 'badge' => '❤️', 'min' => 62000, 'mythic' => false],
    ['stone' => 'ruby', 'tier' => 'II', 'title' => 'Ruby II', 'badge' => '❤️', 'min' => 47000, 'mythic' => false],
    ['stone' => 'ruby', 'tier' => 'I', 'title' => 'Ruby I', 'badge' => '❤️', 'min' => 35000, 'mythic' => false],
    ['stone' => 'sapphire', 'tier' => 'III', 'title' => 'Sapphire III', 'badge' => '💙', 'min' => 26000, 'mythic' => false],
    ['stone' => 'sapphire', 'tier' => 'II', 'title' => 'Sapphire II', 'badge' => '💙', 'min' => 20000, 'mythic' => false],
    ['stone' => 'sapphire', 'tier' => 'I', 'title' => 'Sapphire I', 'badge' => '💙', 'min' => 15000, 'mythic' => false],
    ['stone' => 'emerald', 'tier' => 'III', 'title' => 'Emerald III', 'badge' => '💚', 'min' => 11500, 'mythic' => false],
    ['stone' => 'emerald', 'tier' => 'II', 'title' => 'Emerald II', 'badge' => '💚', 'min' => 8500, 'mythic' => false],
    ['stone' => 'emerald', 'tier' => 'I', 'title' => 'Emerald I', 'badge' => '💚', 'min' => 6000, 'mythic' => false],
    ['stone' => 'amethyst', 'tier' => 'III', 'title' => 'Amethyst III', 'badge' => '💜', 'min' => 4200, 'mythic' => false],
    ['stone' => 'amethyst', 'tier' => 'II', 'title' => 'Amethyst II', 'badge' => '💜', 'min' => 3000, 'mythic' => false],
    ['stone' => 'amethyst', 'tier' => 'I', 'title' => 'Amethyst I', 'badge' => '💜', 'min' => 2000, 'mythic' => false],
    ['stone' => 'amber', 'tier' => 'III', 'title' => 'Amber III', 'badge' => '🧡', 'min' => 1300, 'mythic' => false],
    ['stone' => 'amber', 'tier' => 'II', 'title' => 'Amber II', 'badge' => '🧡', 'min' => 850, 'mythic' => false],
    ['stone' => 'amber', 'tier' => 'I', 'title' => 'Amber I', 'badge' => '🧡', 'min' => 500, 'mythic' => false],
    ['stone' => 'quartz', 'tier' => 'III', 'title' => 'Quartz III', 'badge' => '🤍', 'min' => 250, 'mythic' => false],
    ['stone' => 'quartz', 'tier' => 'II', 'title' => 'Quartz II', 'badge' => '🤍', 'min' => 100, 'mythic' => false],
    ['stone' => 'quartz', 'tier' => 'I', 'title' => 'Quartz I', 'badge' => '🤍', 'min' => 0, 'mythic' => false],
    ];
    foreach ($tiers as $idx => $t) {
        if ($pts >= $t['min']) {
            $nextMin = $idx > 0 ? $tiers[$idx - 1]['min'] : null;
            return [
                'title' => $t['title'],
                'stone' => $t['stone'],
                'tier' => $t['tier'],
                'badge' => $t['badge'],
                'minPoints' => $t['min'],
                'nextPoints' => $nextMin,
                'isMythic' => $t['mythic'],
            ];
        }
    }
    return ['title' => 'Quartz I', 'stone' => 'quartz', 'tier' => 'I', 'badge' => '🤍', 'minPoints' => 0, 'nextPoints' => 100, 'isMythic' => false];
}
function rank_for($bestLevel, $totalCorrect, $totalPoints = null)
{
    if ($totalPoints !== null)
        return rank_for_points($totalPoints);
    return rank_for_points(max(0, (int) $totalCorrect) * 15);
}
/** Public leaderboard name: first name + last-name initial + dot. */
function short_player_name($name)
{
    $parts = array_values(array_filter(preg_split('/\s+/', trim((string) $name)) ?: [], fn($p) => $p !== ''));
    if (!$parts)
        return 'Player';
    if (count($parts) === 1)
        return $parts[0];
    $last = (string) $parts[count($parts) - 1];
    $initial = function_exists('mb_substr') ? mb_substr($last, 0, 1, 'UTF-8') : substr($last, 0, 1);
    return $parts[0] . ' ' . strtoupper($initial) . '.';
}
function nudge_cooldown_remaining($pdo, $senderId, $targetId)
{
    if ($senderId === '' || $targetId === '' || $senderId === $targetId)
        return 0;
    $st = $pdo->prepare('SELECT MAX(created_at) AS last_at FROM player_nudges WHERE sender_id=? AND target_id=?');
    $st->execute([$senderId, $targetId]);
    $last = (int) ($st->fetch()['last_at'] ?? 0);
    if ($last <= 0)
        return 0;
    $rem = ($last + NUDGE_PAIR_COOLDOWN_SEC) - time();
    return $rem > 0 ? $rem : 0;
}
function user_duel_stats($pdo, $uid)
{
    $st = $pdo->prepare("SELECT
        COUNT(*) AS played,
        SUM(CASE WHEN winner_id=? THEN 1 ELSE 0 END) AS won,
        SUM(CASE WHEN winner_id<>'' AND winner_id<>? THEN 1 ELSE 0 END) AS lost,
        SUM(CASE WHEN winner_id='' THEN 1 ELSE 0 END) AS draws
        FROM live_duels WHERE status='completed' AND (creator_id=? OR target_id=?)");
    $st->execute([$uid, $uid, $uid, $uid]);
    $r = $st->fetch() ?: [];
    return [
        'played' => (int) ($r['played'] ?? 0),
        'won' => (int) ($r['won'] ?? 0),
        'lost' => (int) ($r['lost'] ?? 0),
        'draws' => (int) ($r['draws'] ?? 0),
    ];
}
function user_profile_payload($pdo, $target, $viewerId = '')
{
    $uid = (string) $target['id'];
    $bestLevel = (int) $target['best_level'];
    $totalCorrect = (int) $target['total_correct'];
    $weekStart = week_start();
    $weekEnd = $weekStart + 7 * 86400;
    $st = $pdo->prepare("SELECT COALESCE(SUM(delta),0) s FROM coin_ledger WHERE user_id=? AND (reason LIKE 'correct_L%' OR reason='champion' OR reason='daily_correct') AND created_at>=? AND created_at<?");
    $st->execute([$uid, $weekStart, $weekEnd]);
    $weeklyScore = (int) ($st->fetch()['s'] ?? 0);
    $weeklyRank = 0;
    if ($weeklyScore > 0) {
        $st = $pdo->prepare("SELECT COUNT(*) c FROM (SELECT l.user_id, SUM(l.delta) s FROM coin_ledger l JOIN trivia_users u ON u.id=l.user_id WHERE (l.reason LIKE 'correct_L%' OR l.reason='champion' OR l.reason='daily_correct') AND l.created_at>=? AND l.created_at<? GROUP BY l.user_id HAVING SUM(l.delta)>CAST(? AS INTEGER))");
        $st->execute([$weekStart, $weekEnd, $weeklyScore]);
        $weeklyRank = 1 + (int) ($st->fetch()['c'] ?? 0);
    }
    $allRank = 0;
    if ($bestLevel > 0) {
        $st = $pdo->prepare('SELECT COUNT(*) c FROM trivia_users WHERE best_level>CAST(? AS INTEGER) OR (best_level=CAST(? AS INTEGER) AND total_correct>CAST(? AS INTEGER))');
        $st->execute([$bestLevel, $bestLevel, $totalCorrect]);
        $allRank = 1 + (int) ($st->fetch()['c'] ?? 0);
    }
    $st = $pdo->prepare("SELECT COALESCE(SUM(delta),0) s FROM coin_ledger WHERE user_id=? AND delta>0 AND reason NOT LIKE 'redeem_refund_%'");
    $st->execute([$uid]);
    $coinsEarned = (int) ($st->fetch()['s'] ?? 0);
    $st = $pdo->prepare("SELECT COALESCE(SUM(naira),0) s, COUNT(*) c FROM airtime_requests WHERE user_id=? AND status='paid'");
    $st->execute([$uid]);
    $airtime = $st->fetch() ?: ['s' => 0, 'c' => 0];
    $st = $pdo->prepare('SELECT COALESCE(SUM(seconds),0) s FROM user_daily_time WHERE user_id=?');
    $st->execute([$uid]);
    $dailySeconds = (int) ($st->fetch()['s'] ?? 0);
    $activeSeconds = max((int) ($target['total_seconds'] ?? 0), $dailySeconds);
    $today = date('Y-m-d');
    $st = $pdo->prepare('SELECT COALESCE(seconds,0) s FROM user_daily_time WHERE user_id=? AND day=?');
    $st->execute([$uid, $today]);
    $activeToday = (int) ($st->fetch()['s'] ?? 0);
    $st = $pdo->prepare('SELECT COUNT(*) c FROM trivia_runs WHERE user_id=?');
    $st->execute([$uid]);
    $runsPlayed = (int) ($st->fetch()['c'] ?? 0);
    $st = $pdo->prepare("SELECT COUNT(*) c FROM daily_attempts WHERE user_id=? AND status='completed'");
    $st->execute([$uid]);
    $dailyCompleted = (int) ($st->fetch()['c'] ?? 0);
    $friendStatus = ($viewerId !== '' && $viewerId === $uid) ? 'self' : (friend_status_map($pdo, $viewerId)[$uid] ?? 'none');
    return [
        'id' => $uid,
        'name' => short_player_name($target['name'] ?? ''),
        'avatar' => (string) ($target['avatar'] ?? ''),
        'bestLevel' => $bestLevel,
        'totalCorrect' => $totalCorrect,
        'state' => (string) ($target['state'] ?? ''),
        'countryCode' => user_country_code($target),
        'online' => user_is_online((int) ($target['last_seen'] ?? 0)),
        'lastSeen' => (int) ($target['last_seen'] ?? 0),
        'nudgeCooldownSec' => ($viewerId !== '' && $viewerId !== $uid) ? nudge_cooldown_remaining($pdo, $viewerId, $uid) : 0,
        'rank' => rank_for_points($coinsEarned),
        'weeklyRank' => $weeklyRank,
        'weeklyScore' => $weeklyScore,
        'allRank' => $allRank,
        'coinsEarned' => $coinsEarned,
        'airtimeReceived' => (int) ($airtime['s'] ?? 0),
        'airtimeCount' => (int) ($airtime['c'] ?? 0),
        'activeSeconds' => $activeSeconds,
        'activeTodaySeconds' => $activeToday,
        'streak' => (int) ($target['streak'] ?? 0),
        'memberSince' => (int) ($target['created_at'] ?? 0),
        'runsPlayed' => $runsPlayed,
        'dailyCompleted' => $dailyCompleted,
        'duels' => user_duel_stats($pdo, $uid),
        'friendStatus' => $friendStatus,
        'isSelf' => $viewerId !== '' && $viewerId === $uid,
    ];
}
function mastery_accuracy($attempts, $correct)
{
    return $attempts > 0 ? round(($correct * 100.0) / $attempts, 1) : 0.0;
}
function mastery_accuracy_met($attempts, $correct, $gate)
{
    return $attempts > 0 && ($correct * 100) >= ($gate * $attempts);
}
function mastery_tier_index($attempts, $correct)
{
    $tier = 0;
    foreach (MASTERY_TIERS as $i => $def) {
        if ($attempts >= $def['attempts'] && mastery_accuracy_met($attempts, $correct, $def['accuracy']))
            $tier = $i + 1;
    }
    return $tier;
}
function mastery_tier_payload($tier)
{
    if ($tier < 1 || $tier > count(MASTERY_TIERS))
        return null;
    $def = MASTERY_TIERS[$tier - 1];
    return ['name' => $def['name'], 'badge' => $def['badge'], 'index' => $tier];
}
function mastery_next_payload($tier, $attempts, $correct)
{
    $next = $tier + 1;
    if ($next > count(MASTERY_TIERS))
        return null;
    $def = MASTERY_TIERS[$next - 1];
    $accuracy = mastery_accuracy($attempts, $correct);
    return [
        'name' => $def['name'],
        'badge' => $def['badge'],
        'attemptsRequired' => $def['attempts'],
        'accuracyRequired' => $def['accuracy'],
        'attemptsRemaining' => max(0, $def['attempts'] - $attempts),
        'accuracyMet' => mastery_accuracy_met($attempts, $correct, $def['accuracy']),
        'accuracyRemaining' => max(0, round($def['accuracy'] - $accuracy, 1)),
        'progress' => min(1, $attempts / $def['attempts']),
    ];
}
function update_category_mastery($pdo, $uid, $category, $right)
{
    if (!in_array($category, CATEGORIES, true))
        return null;
    $st = $pdo->prepare('SELECT attempts, correct, tier FROM trivia_category_stats WHERE user_id=? AND category=?');
    $st->execute([$uid, $category]);
    $row = $st->fetch() ?: ['attempts' => 0, 'correct' => 0, 'tier' => 0];
    $attempts = (int) $row['attempts'] + 1;
    $correct = (int) $row['correct'] + ($right ? 1 : 0);
    $oldTier = (int) $row['tier'];
    $newTier = max($oldTier, mastery_tier_index($attempts, $correct));
    $up = $pdo->prepare('INSERT INTO trivia_category_stats (user_id,category,attempts,correct,tier,updated_at) VALUES (?,?,?,?,?,?)
        ON CONFLICT(user_id,category) DO UPDATE SET attempts=excluded.attempts, correct=excluded.correct, tier=MAX(trivia_category_stats.tier,excluded.tier), updated_at=excluded.updated_at');
    $up->execute([$uid, $category, $attempts, $correct, $newTier, time()]);
    if ($newTier <= $oldTier)
        return null;
    return [
        'category' => $category,
        'attempts' => $attempts,
        'correct' => $correct,
        'accuracy' => mastery_accuracy($attempts, $correct),
        'tier' => mastery_tier_payload($newTier),
        'previousTier' => mastery_tier_payload($oldTier),
    ];
}
function is_admin_email($email)
{
    return in_array(strtolower(trim((string) $email)), ADMIN_EMAILS, true);
}
function is_admin_request($pdo, $cfg)
{
    $key = $_GET['key'] ?? '';
    if (!empty($cfg['adminKey']) && $key !== '' && hash_equals($cfg['adminKey'], $key))
        return true;
    $h = $_SERVER['HTTP_AUTHORIZATION'] ?? ($_SERVER['REDIRECT_HTTP_AUTHORIZATION'] ?? '');
    $t = preg_match('/Bearer\s+(\S+)/', $h, $m) ? $m[1] : ($_GET['token'] ?? '');
    if ($t) {
        $st = $pdo->prepare('SELECT email FROM trivia_users WHERE token=?');
        $st->execute([$t]);
        $row = $st->fetch();
        if ($row && is_admin_email($row['email']))
            return true;
    }
    return false;
}
function sync_hearts($pdo, $u)
{
    $h = isset($u['hearts']) && $u['hearts'] !== null ? (int) $u['hearts'] : MAX_HEARTS;
    $upd = (int) ($u['hearts_updated_at'] ?? 0);
    $now = time();
    if ($h >= MAX_HEARTS)
        return ['hearts' => MAX_HEARTS, 'nextHeartIn' => 0];
    if ($upd <= 0) {
        $pdo->prepare('UPDATE trivia_users SET hearts=?, hearts_updated_at=?, hearts_full_at=0 WHERE id=?')->execute([$h, $now, $u['id']]);
        return ['hearts' => $h, 'nextHeartIn' => HEART_REGEN_SEC];
    }
    $elapsed = max(0, $now - $upd);
    $gained = intdiv($elapsed, HEART_REGEN_SEC);
    if ($gained > 0) {
        $newH = min(MAX_HEARTS, $h + $gained);
        $newUpd = ($newH >= MAX_HEARTS) ? 0 : ($upd + $gained * HEART_REGEN_SEC);
        $fullAt = ($newH >= MAX_HEARTS) ? $now : 0;
        $pdo->prepare('UPDATE trivia_users SET hearts=?, hearts_updated_at=?, hearts_full_at=? WHERE id=?')->execute([$newH, $newUpd, $fullAt, $u['id']]);
        $h = $newH;
        $upd = $newUpd;
    }
    $nextIn = ($h >= MAX_HEARTS) ? 0 : max(1, HEART_REGEN_SEC - ($now - $upd));
    return ['hearts' => $h, 'nextHeartIn' => $nextIn];
}
function record_rank_alert($pdo, $userId, $title, $body, $kind = 'alert')
{
    $pdo->prepare('INSERT INTO rank_alerts (user_id,kind,title,body,sent_at) VALUES (?,?,?,?,?)')->execute([$userId, $kind, $title, $body, time()]);
}
function deliver_push_alert($pdo, $userId, $title, $body, $dataDir, $allowEmail = false)
{
    $subs = $pdo->prepare('SELECT endpoint FROM push_subscriptions WHERE user_id=?');
    $subs->execute([$userId]);
    $endpoints = $subs->fetchAll();
    if (!$endpoints && !$allowEmail)
        return false;
    $pushed = false;
    foreach ($endpoints as $endpoint) {
        if (send_vapid_ping($endpoint['endpoint'], $dataDir))
            $pushed = true;
    }
    if (!$pushed && $allowEmail) {
        $user = $pdo->prepare('SELECT email,name FROM trivia_users WHERE id=?');
        $user->execute([$userId]);
        $row = $user->fetch();
        if (!empty($row['email'])) {
            @send_rank_email($row['email'], $row['name'] ?? '', $title, $body, $dataDir);
            return true;
        }
    }
    return $pushed;
}
function send_push_alert($pdo, $userId, $title, $body, $dataDir, $allowEmail = false, $kind = 'alert')
{
    record_rank_alert($pdo, $userId, $title, $body, $kind);
    return deliver_push_alert($pdo, $userId, $title, $body, $dataDir, $allowEmail);
}
function strip_announcement_markup($text)
{
    $s = (string) $text;
    $s = preg_replace('/\*\*(.+?)\*\*/s', '$1', $s);
    $s = preg_replace('/__(.+?)__/s', '$1', $s);
    $s = preg_replace('/\*(.+?)\*/s', '$1', $s);
    return trim(preg_replace('/\s+/', ' ', $s));
}
function broadcast_announcement_push($pdo, $title, $body, $dataDir)
{
    $cleanTitle = strip_announcement_markup($title) ?: '3VIA-GO Announcement';
    $cleanBody = strip_announcement_markup($body);
    if (function_exists('mb_substr'))
        $cleanBody = mb_substr($cleanBody, 0, 180);
    else
        $cleanBody = substr($cleanBody, 0, 180);
    $now = time();
    // Record an in-app alert for every user so both push & notification bell show it
    $allUsers = $pdo->query('SELECT id FROM trivia_users')->fetchAll();
    $ins = $pdo->prepare("INSERT INTO rank_alerts (user_id,kind,title,body,sent_at) VALUES (?,?,?,?,?)");
    foreach ($allUsers as $u) {
        $ins->execute([(string) $u['id'], 'announcement', $cleanTitle, $cleanBody, $now]);
    }
    // Fire VAPID push to every subscribed device
    $subs = $pdo->query('SELECT DISTINCT endpoint FROM push_subscriptions')->fetchAll();
    $pushed = 0;
    foreach ($subs as $sub) {
        if (!empty($sub['endpoint']) && send_vapid_ping($sub['endpoint'], $dataDir))
            $pushed++;
    }
    return $pushed;
}
function admin_user_ids($pdo)
{
    if (empty(ADMIN_EMAILS))
        return [];
    $placeholders = implode(',', array_fill(0, count(ADMIN_EMAILS), '?'));
    $st = $pdo->prepare("SELECT id FROM trivia_users WHERE LOWER(TRIM(email)) IN ($placeholders)");
    $st->execute(ADMIN_EMAILS);
    return array_map('strval', array_column($st->fetchAll(), 'id'));
}
function notify_admin_user_open($pdo, $u, $dataDir)
{
    if (!$u || is_admin_email($u['email'] ?? ''))
        return;
    $now = time();
    $admins = admin_user_ids($pdo);
    if (!$admins)
        return;
    $claim = $pdo->prepare('UPDATE trivia_users SET last_admin_login_notify=? WHERE id=? AND (last_admin_login_notify=0 OR last_admin_login_notify<?)');
    $claim->execute([$now, $u['id'], $now - ADMIN_LOGIN_NOTIFY_COOLDOWN]);
    if ($claim->rowCount() !== 1)
        return;
    $name = trim((string) ($u['name'] ?? '')) ?: 'A player';
    $first = explode(' ', $name)[0] ?: 'A player';
    $bits = [];
    if (!empty($u['state']))
        $bits[] = '📍 ' . $u['state'];
    if (!empty($u['email']))
        $bits[] = $u['email'];
    $bits[] = '🕒 ' . date('g:i A');
    $body = implode(' · ', $bits);
    foreach ($admins as $adminId) {
        if ((string) $adminId === (string) $u['id'])
            continue;
        try {
            send_push_alert($pdo, $adminId, "🔔 {$first} just opened 3VIA-GO", $body, $dataDir, false, 'admin_login');
        } catch (Throwable $e) { /* never block login on a push failure */
        }
    }
}
function maybe_send_hearts_full_push($pdo, $userId, $dataDir, $force = false)
{
    $st = $pdo->prepare('SELECT id,hearts,last_heart_push_at,last_seen,notify_opt_in FROM trivia_users WHERE id=?');
    $st->execute([$userId]);
    $u = $st->fetch();
    if (!$u || (int) $u['hearts'] < MAX_HEARTS || (int) ($u['notify_opt_in'] ?? 0) !== 1)
        return false;
    $now = time();
    if (!$force && (int) ($u['last_seen'] ?? 0) >= $now - HEART_PUSH_OFFLINE_SEC)
        return false;
    if ((int) ($u['last_heart_push_at'] ?? 0) > $now - HEART_PUSH_COOLDOWN)
        return false;
    $sent = send_push_alert($pdo, $userId, '❤️ Your hearts are full on 3VIA-GO!', 'You have 5 hearts waiting. Jump back in and keep your streak alive.', $dataDir, false, 'hearts');
    $pdo->prepare('UPDATE trivia_users SET last_heart_push_at=? WHERE id=?')->execute([$now, $userId]);
    return $sent;
}
function heart_push_tick($pdo, $dataDir)
{
    $lockFile = $dataDir . '/heart_push_tick.lock';
    $existed = file_exists($lockFile);
    $fp = @fopen($lockFile, 'c');
    if (!$fp)
        return;
    if (!flock($fp, LOCK_EX | LOCK_NB)) {
        fclose($fp);
        return;
    }
    clearstatcache(true, $lockFile);
    $now = time();
    $last = $existed ? (int) @filemtime($lockFile) : 0;
    if ($last > 0 && $now - $last < 300) {
        flock($fp, LOCK_UN);
        fclose($fp);
        return;
    }
    @touch($lockFile);
    try {
        $st = $pdo->prepare("SELECT u.id FROM trivia_users u
            WHERE u.notify_opt_in=1 AND u.hearts < ? AND u.hearts_updated_at > 0
              AND (u.hearts_updated_at + (? - u.hearts) * ?) <= ?
              AND u.last_seen < ?
              AND (u.last_heart_push_at=0 OR u.last_heart_push_at < ?)
              AND EXISTS (SELECT 1 FROM push_subscriptions s WHERE s.user_id=u.id)
            LIMIT 5");
        $st->execute([MAX_HEARTS, MAX_HEARTS, HEART_REGEN_SEC, $now, $now - HEART_PUSH_OFFLINE_SEC, $now - HEART_PUSH_COOLDOWN]);
        $ids = array_column($st->fetchAll(), 'id');
        $up = $pdo->prepare('UPDATE trivia_users SET hearts=?, hearts_updated_at=0, hearts_full_at=? WHERE id=? AND hearts < ? AND hearts_updated_at > 0');
        foreach ($ids as $id) {
            try {
                $up->execute([MAX_HEARTS, $now, $id, MAX_HEARTS]);
                if ($up->rowCount() !== 1)
                    continue;
                maybe_send_hearts_full_push($pdo, $id, $dataDir, false);
            } catch (Throwable $e) {
                // Best-effort background job; retry on the next tick.
            }
        }
        week_end_countdown_tick($pdo, $dataDir);
    } catch (Throwable $e) {
        // Never break the API because a background push tick could not run.
    } finally {
        flock($fp, LOCK_UN);
        fclose($fp);
    }
}
function week_end_countdown_tick($pdo, $dataDir)
{
    $now = time();
    $ws = week_start();
    $endsAt = $ws + 7 * 86400;
    $remaining = $endsAt - $now;
    if ($remaining <= 0 || $remaining > 86400)
        return;

    $tier = $remaining <= 3600 ? '1h' : '24h';
    $weekKey = date('Y-m-d', $ws);
    $metaKey = "week_countdown_{$tier}_{$weekKey}";

    $seen = $pdo->prepare('SELECT v FROM trivia_meta WHERE k=?');
    $seen->execute([$metaKey]);
    if ($seen->fetchColumn() === '1')
        return;

    // Atomically claim this weekly countdown milestone so it fires at most once per week
    $pdo->prepare("INSERT OR REPLACE INTO trivia_meta (k,v) VALUES (?,'1')")->execute([$metaKey]);

    $ngTitle = $tier === '1h'
        ? '🔥 Final Hour! Weekly Winners in 1 Hour!'
        : '⏰ 24 Hours Left for Weekly Prizes!';
    $ngBody = $tier === '1h'
        ? 'Last chance! Only 1 hour left to climb into the Top 3 and win ₦2,000, ₦1,000, or ₦500 airtime!'
        : 'Only 24 hours left before this week’s winners are decided! Play now to climb into the Top 3 for weekly airtime prizes.';
    $glTitle = $tier === '1h'
        ? '🔥 Final Hour on This Week’s Leaderboard!'
        : '⏰ 24 Hours Left This Week!';
    $glBody = $tier === '1h'
        ? 'Only 1 hour left before this week’s leaderboard locks! Play one more run to hold your rank.'
        : 'Only 24 hours left before this week’s leaderboard closes! Jump in and climb your National & Global rankings.';
    $kind = "week_countdown_{$tier}";

    // Record in-app notification for all existing users (registered > 60s ago)
    $uSt = $pdo->prepare("SELECT id, COALESCE(NULLIF(country_code,''),'NG') AS cc FROM trivia_users WHERE created_at < ?");
    $uSt->execute([$now - 60]);
    $users = $uSt->fetchAll();
    $ins = $pdo->prepare("INSERT INTO rank_alerts (user_id,kind,title,body,sent_at) VALUES (?,?,?,?,?)");
    foreach ($users as $u) {
        $isNg = strtoupper(trim((string) ($u['cc'] ?? 'NG'))) === 'NG';
        $ins->execute([(string) $u['id'], $kind, $isNg ? $ngTitle : $glTitle, $isNg ? $ngBody : $glBody, $now]);
    }

    // Fire Web Push to every subscribed existing user device
    $subSt = $pdo->prepare("SELECT DISTINCT s.endpoint FROM push_subscriptions s JOIN trivia_users u ON u.id=s.user_id WHERE u.created_at < ?");
    $subSt->execute([$now - 60]);
    foreach ($subSt->fetchAll() as $sub) {
        if (!empty($sub['endpoint'])) {
            try {
                send_vapid_ping($sub['endpoint'], $dataDir);
            } catch (Throwable $e) {
            }
        }
    }
}
function friend_request_count($pdo, $uid)
{
    $st = $pdo->prepare("SELECT COUNT(*) c FROM trivia_friendships WHERE status='pending' AND requested_by<>? AND (user_a=? OR user_b=?)");
    $st->execute([$uid, $uid, $uid]);
    return (int) $st->fetch()['c'];
}
function reward_phone_suggestions($pdo, $uid, $limit = 4)
{
    $limit = max(1, min(10, (int) $limit));
    $st = $pdo->prepare("SELECT phone, network, created_at FROM airtime_requests
        WHERE user_id=? AND phone IS NOT NULL AND phone<>'' AND status<>'rejected'
        ORDER BY created_at DESC, id DESC LIMIT 20");
    $st->execute([$uid]);
    $out = [];
    $seen = [];
    foreach ($st->fetchAll() as $row) {
        $phone = (string) $row['phone'];
        if ($phone === '' || isset($seen[$phone]))
            continue;
        $seen[$phone] = true;
        $out[] = ['phone' => $phone, 'network' => (string) $row['network'], 'lastUsed' => (int) $row['created_at']];
        if (count($out) >= $limit)
            break;
    }
    return $out;
}
function detect_request_country($fallback = 'NG')
{
    foreach (['HTTP_CF_IPCOUNTRY', 'HTTP_X_COUNTRY_CODE', 'GEOIP_COUNTRY_CODE', 'HTTP_X_VERCEL_IP_COUNTRY'] as $k) {
        $v = strtoupper(trim((string) ($_SERVER[$k] ?? '')));
        if (preg_match('/^[A-Z]{2}$/', $v) && $v !== 'XX' && $v !== 'T1')
            return $v;
    }
    $fb = strtoupper(trim((string) $fallback));
    return preg_match('/^[A-Z]{2}$/', $fb) ? $fb : 'NG';
}
function user_country_code($u)
{
    $cc = strtoupper(trim((string) ($u['country_code'] ?? 'NG')));
    return preg_match('/^[A-Z]{2}$/', $cc) ? $cc : 'NG';
}
function total_points_for($pdo, $uid)
{
    $st = $pdo->prepare('SELECT COALESCE(SUM(CASE WHEN delta > 0 THEN delta ELSE 0 END), 0) FROM coin_ledger WHERE user_id=?');
    $st->execute([$uid]);
    return (int) $st->fetchColumn();
}
function total_points_map($pdo, array $uids)
{
    $ids = array_values(array_unique(array_filter(array_map('strval', $uids))));
    if (!$ids)
        return [];
    $ph = implode(',', array_fill(0, count($ids), '?'));
    $st = $pdo->prepare("SELECT user_id, COALESCE(SUM(CASE WHEN delta > 0 THEN delta ELSE 0 END), 0) AS pts FROM coin_ledger WHERE user_id IN ($ph) GROUP BY user_id");
    $st->execute($ids);
    $map = [];
    foreach ($st->fetchAll() as $row)
        $map[(string) $row['user_id']] = (int) $row['pts'];
    return $map;
}
function user_points_ranks($pdo, $uid, $cc, $myTotalPts)
{
    if ($myTotalPts <= 0)
        return ['globalRank' => 0, 'countryRank' => 0];
    $gSt = $pdo->prepare("SELECT COUNT(*) FROM (SELECT l.user_id, SUM(CASE WHEN l.delta > 0 THEN l.delta ELSE 0 END) AS pts FROM coin_ledger l JOIN trivia_users u ON u.id=l.user_id GROUP BY l.user_id HAVING pts > CAST(? AS INTEGER))");
    $gSt->execute([(int) $myTotalPts]);
    $globalRank = 1 + (int) $gSt->fetchColumn();

    $cSt = $pdo->prepare("SELECT COUNT(*) FROM (SELECT l.user_id, SUM(CASE WHEN l.delta > 0 THEN l.delta ELSE 0 END) AS pts FROM coin_ledger l JOIN trivia_users u ON u.id=l.user_id WHERE COALESCE(NULLIF(u.country_code,''),'NG')=? GROUP BY l.user_id HAVING pts > CAST(? AS INTEGER))");
    $cSt->execute([$cc, (int) $myTotalPts]);
    $countryRank = 1 + (int) $cSt->fetchColumn();

    return ['globalRank' => $globalRank, 'countryRank' => $countryRank];
}
function public_user($pdo, $u)
{
    $code = ensure_ref_code($pdo, $u);
    $r = $pdo->prepare('SELECT COUNT(*) c FROM trivia_users WHERE referred_by=? AND ref_paid=1');
    $r->execute([$u['id']]);
    $n = (int) $r->fetch()['c'];
    $favs = json_decode((string) ($u['fav_categories'] ?? '[]'), true);
    if (!is_array($favs))
        $favs = [];
    $favs = array_values(array_intersect($favs, CATEGORIES));
    $cc = user_country_code($u);
    $pts = balance($pdo, $u['id']);
    $totalPts = total_points_for($pdo, $u['id']);
    $ranks = user_points_ranks($pdo, $u['id'], $cc, $totalPts);
    return [
        'id' => $u['id'],
        'name' => $u['name'],
        'avatar' => $u['avatar'],
        'bestLevel' => (int) $u['best_level'],
        'totalCorrect' => (int) $u['total_correct'],
        'coins' => $pts,
        'totalPoints' => $totalPts,
        'globalRank' => $ranks['globalRank'],
        'countryRank' => $ranks['countryRank'],
        'streak' => (int) ($u['streak'] ?? 0),
        'refCode' => $code,
        'referrals' => $n,
        'referralCoins' => $n * REFERRAL_COINS,
        'isAdmin' => is_admin_email($u['email'] ?? ''),
        'appRating' => (int) ($u['app_rating'] ?? 0),
        'freeLifelines' => (int) ($u['free_lifelines'] ?? 0),
        'hearts' => sync_hearts($pdo, $u)['hearts'],
        'maxHearts' => MAX_HEARTS,
        'nextHeartIn' => sync_hearts($pdo, $u)['nextHeartIn'],
        'notifyOptIn' => (int) ($u['notify_opt_in'] ?? 0) === 1,
        'online' => user_is_online((int) ($u['last_seen'] ?? 0)),
        'state' => (string) ($u['state'] ?? ''),
        'countryCode' => $cc,
        'favCategories' => $favs,
        'onboarded' => (int) ($u['onboarded'] ?? 0) === 1,
        'isNewAccount' => (time() - (int) ($u['created_at'] ?? 0)) < 3600,
        'rank' => rank_for_points($totalPts),
        'friendRequests' => friend_request_count($pdo, $u['id']),
        'dailyStreak' => daily_effective_streak($u),
        'dailyBestStreak' => (int) ($u['daily_best_streak'] ?? 0),
        'nextDailyBonus' => min(DAILY_BONUS + STREAK_STEP * (int) ($u['streak'] ?? 0), STREAK_MAX_BONUS),
        'rewardPhones' => reward_phone_suggestions($pdo, $u['id'], 3),
        'paidAlerts' => (function () use ($pdo, $u) {
            $st = $pdo->prepare("SELECT id, naira, network, created_at, kind, week_start, week_rank FROM airtime_requests WHERE user_id=? AND status='paid' AND COALESCE(notified,0)=0 ORDER BY id DESC LIMIT 3");
            $st->execute([$u['id']]);
            return $st->fetchAll();
        })()
    ];
}
function daily_effective_streak($u)
{
    $last = $u['daily_last_completed'] ?? '';
    if ($last === date('Y-m-d') || $last === date('Y-m-d', strtotime('-1 day')))
        return (int) ($u['daily_streak'] ?? 0);
    return 0;
}
function pay_referral_if_due($pdo, $uid)
{
    $s = $pdo->prepare('SELECT * FROM trivia_users WHERE id=?');
    $s->execute([$uid]);
    $u = $s->fetch();
    if (!$u || empty($u['referred_by']) || (int) $u['ref_paid'] === 1 || (int) $u['total_correct'] < REFERRAL_MIN_CORRECT)
        return;
    $dayStart = strtotime('today');
    $cap = $pdo->prepare("SELECT COUNT(*) c FROM coin_ledger WHERE user_id=? AND reason='referral_bonus' AND created_at>=?");
    $cap->execute([$u['referred_by'], $dayStart]);
    $pdo->prepare('UPDATE trivia_users SET ref_paid=1 WHERE id=?')->execute([$uid]);
    credit($pdo, $uid, REFERRAL_COINS, 'referral_welcome');
    if ((int) $cap->fetch()['c'] < REFERRAL_DAILY_CAP)
        credit($pdo, $u['referred_by'], REFERRAL_COINS, 'referral_bonus');
}
function week_start()
{
    return strtotime('monday this week 00:00');
}
function weekly_board_rows($pdo, $start, $end, $limit = 20, $countryCode = '')
{
    $limit = max(1, min(100, (int) $limit));
    $cc = strtoupper(trim((string) $countryCode));
    $whereCc = (preg_match('/^[A-Z]{2}$/', $cc)) ? " AND COALESCE(NULLIF(u.country_code,''),'NG')=?" : '';
    $st = $pdo->prepare("SELECT u.id, u.email, u.name, u.avatar, u.best_level, u.total_correct, u.state, COALESCE(NULLIF(u.country_code,''),'NG') AS country_code, u.last_seen,
        COALESCE(SUM(l.delta),0) AS score, MAX(l.created_at) AS last_score_at
        FROM coin_ledger l JOIN trivia_users u ON u.id=l.user_id
        WHERE (l.reason LIKE 'correct_L%' OR l.reason='champion' OR l.reason='daily_correct') AND l.created_at>=? AND l.created_at<? $whereCc
        GROUP BY l.user_id ORDER BY score DESC, last_score_at ASC, u.id ASC LIMIT $limit");
    $params = [$start, $end];
    if ($whereCc !== '')
        $params[] = $cc;
    $st->execute($params);
    return $st->fetchAll();
}
function weekly_winners_payload($pdo)
{
    $end = week_start();
    $start = $end - 7 * 86400;
    $medals = ['🥇', '🥈', '🥉'];
    $rows = weekly_board_rows($pdo, $start, $end, 3);
    $winners = [];
    foreach ($rows as $i => $row) {
        $score = (int) ($row['score'] ?? 0);
        if ($score <= 0)
            continue;
        $winners[] = [
            'rank' => $i + 1,
            'medal' => $medals[$i] ?? '',
            'id' => (string) $row['id'],
            'name' => short_player_name($row['name'] ?? ''),
            'avatar' => (string) ($row['avatar'] ?? ''),
            'score' => $score,
            'prize' => (int) (WEEKLY_PRIZES[$i] ?? 0),
        ];
    }
    return [
        'weekStart' => date('Y-m-d', $end),
        'weekLabel' => date('M j', $start) . ' – ' . date('M j', $end - 86400),
        'currentWeekLabel' => date('M j', $end) . ' – ' . date('M j', $end + 6 * 86400),
        'endsAt' => $end + 7 * 86400,
        'prizes' => WEEKLY_PRIZES,
        'winners' => $winners,
    ];
}
function weekly_qualified_referrals($pdo, $uid, $sinceTs)
{
    if ($uid === '')
        return 0;
    $st = $pdo->prepare('SELECT COUNT(*) c FROM trivia_users WHERE referred_by=? AND ref_paid=1 AND created_at>=?');
    $st->execute([$uid, (int) $sinceTs]);
    return (int) ($st->fetch()['c'] ?? 0);
}
function weekly_prize_payload($pdo, $uid)
{
    $end = week_start();
    $start = $end - 7 * 86400;
    $weekStart = date('Y-m-d', $start);
    $winners = weekly_board_rows($pdo, $start, $end, 3);
    $rank = 0;
    foreach ($winners as $i => $row) {
        if ((string) $row['id'] === (string) $uid) {
            $rank = $i + 1;
            break;
        }
    }
    if ($rank === 0)
        return ['eligible' => false];
    $st = $pdo->prepare("SELECT id, phone, network, naira, status, created_at FROM airtime_requests
        WHERE user_id=? AND kind='weekly' AND week_start=? ORDER BY id DESC LIMIT 1");
    $st->execute([$uid, $weekStart]);
    $claim = $st->fetch();
    $refRequired = ($weekStart >= WEEKLY_PRIZE_REFERRAL_GATE_START) ? 1 : 0;
    $weeklyRefs = $refRequired > 0 ? weekly_qualified_referrals($pdo, $uid, $start) : 1;
    return [
        'eligible' => true,
        'weekStart' => $weekStart,
        'weekLabel' => date('M j', $start) . ' – ' . date('M j', $end - 86400),
        'rank' => $rank,
        'medal' => ['🥇', '🥈', '🥉'][$rank - 1] ?? '',
        'naira' => (int) WEEKLY_PRIZES[$rank - 1],
        'score' => (int) $winners[$rank - 1]['score'],
        'referralRequired' => $refRequired,
        'weeklyReferrals' => $weeklyRefs,
        'referralMet' => $weeklyRefs >= $refRequired,
        'status' => $claim ? (string) $claim['status'] : 'unclaimed',
        'claim' => $claim ? [
            'id' => (int) $claim['id'],
            'phone' => (string) $claim['phone'],
            'network' => (string) $claim['network'],
            'naira' => (int) $claim['naira'],
            'status' => (string) $claim['status'],
            'createdAt' => (int) $claim['created_at'],
        ] : null,
    ];
}
function checkpoint_floor($level)
{
    return $level > 15 ? 15 : ($level > 10 ? 10 : ($level > 5 ? 5 : 0));
}
function checkpoint_bank_bonus($level)
{
    return $level >= 10 ? 50 : ($level >= 5 ? 25 : 0);
}
function award_checkpoint_chest($pdo, $uid, $level, &$run)
{
    $roll = random_int(1, 100);
    if ($roll <= 55) {
        $amount = random_int(25, 75);
        credit($pdo, $uid, $amount, 'chest_L' . (int) $level);
        $run['run_chest_coins'] = (int) ($run['run_chest_coins'] ?? 0) + $amount;
        return ['type' => 'coins', 'amount' => $amount, 'label' => '+' . $amount . ' pts'];
    }
    if ($roll <= 80) {
        $pdo->prepare('UPDATE trivia_users SET free_lifelines=free_lifelines+1 WHERE id=?')->execute([$uid]);
        return ['type' => 'lifeline', 'amount' => 1, 'label' => '+1 free lifeline'];
    }
    $fresh = reload_user($pdo, $uid);
    $hs = sync_hearts($pdo, $fresh);
    if ((int) $hs['hearts'] < MAX_HEARTS) {
        $pdo->prepare('UPDATE trivia_users SET hearts=?, hearts_updated_at=?, hearts_full_at=0 WHERE id=?')
            ->execute([(int) $hs['hearts'] + 1, time(), $uid]);
        return ['type' => 'heart', 'amount' => 1, 'label' => '+1 heart'];
    }
    $amount = 50;
    credit($pdo, $uid, $amount, 'chest_L' . (int) $level);
    $run['run_chest_coins'] = (int) ($run['run_chest_coins'] ?? 0) + $amount;
    return ['type' => 'coins', 'amount' => $amount, 'label' => '+' . $amount . ' pts'];
}
function question_seconds_for($level)
{
    return $level <= 15 ? QUESTION_SECONDS : ($level <= 20 ? 25 : ($level <= 25 ? 20 : 15));
}
function reward_for($level)
{
    if ($level > 15)
        return 20 + ($level % 5 === 0 ? 50 : 0);
    return $level * 3 + ($level % 5 === 0 ? $level * 5 : 0);
}
function max_unlocked_tier($bestLevel)
{
    return min(5, 1 + intdiv(max(0, (int) $bestLevel), 5));
}
function ladder_tier_meta($tier)
{
    $t = max(1, min(5, (int) $tier));
    $map = [
        1 => ['tier' => 1, 'label' => 'Very Easy', 'minLevel' => 0, 'startLevel' => 1, 'points' => 10, 'diffs' => [1]],
        2 => ['tier' => 2, 'label' => 'Easy', 'minLevel' => 5, 'startLevel' => 6, 'points' => 15, 'diffs' => [1, 1, 2]],
        3 => ['tier' => 3, 'label' => 'Medium', 'minLevel' => 10, 'startLevel' => 11, 'points' => 25, 'diffs' => [1, 2, 2, 3]],
        4 => ['tier' => 4, 'label' => 'Hard', 'minLevel' => 15, 'startLevel' => 16, 'points' => 35, 'diffs' => [2, 2, 3, 3, 4]],
        5 => ['tier' => 5, 'label' => 'Genius', 'minLevel' => 20, 'startLevel' => 21, 'points' => 50, 'diffs' => [2, 3, 3, 4]],
    ];
    return $map[$t];
}
function ladder_tier_for_level($level)
{
    return min(5, 1 + intdiv(max(0, (int) $level - 1), 5));
}
function ladder_tier_points($chosenTier, $level)
{
    $t = (int) $chosenTier;
    if ($t >= 1 && $t <= 5) {
        return (int) ladder_tier_meta($t)['points'];
    }
    return reward_for($level);
}

$action = $_GET['action'] ?? '';

if ($action === 'login') {
    $idToken = body()['idToken'] ?? '';
    if (!$idToken)
        fail('Missing idToken');
    $url = 'https://oauth2.googleapis.com/tokeninfo?id_token=' . urlencode($idToken);
    $raw = false;
    if (function_exists('curl_init')) {
        $ch = curl_init($url);
        curl_setopt_array($ch, [CURLOPT_RETURNTRANSFER => true, CURLOPT_TIMEOUT => 10, CURLOPT_FOLLOWLOCATION => true]);
        $raw = curl_exec($ch);
        curl_close($ch);
    }
    if ($raw === false || $raw === '') {
        $ctx = stream_context_create(['http' => ['timeout' => 10]]);
        $raw = @file_get_contents($url, false, $ctx);
    }
    if ($raw === false || $raw === '')
        fail('Could not reach Google to verify sign-in — please retry', 502);
    $info = json_decode($raw, true);
    $verified = ($info['email_verified'] ?? '') === 'true' || ($info['email_verified'] ?? false) === true;
    if (!$info || empty($info['sub']))
        fail('Google verification failed — please try again', 401);
    if (($info['aud'] ?? '') !== $googleClientId)
        fail('Google sign-in client mismatch — please refresh and retry', 401);
    if (!$verified)
        fail('Google account email is not verified', 401);
    $uid = 'g-' . $info['sub'];
    $token = bin2hex(random_bytes(24));
    $exists = $pdo->prepare('SELECT 1 FROM trivia_users WHERE id=?');
    $exists->execute([$uid]);
    $isNew = !$exists->fetch();
    $now = time();
    $detectedCountry = detect_request_country((string) (body()['countryGuess'] ?? 'NG'));
    $pdo->prepare('INSERT INTO trivia_users (id,email,name,avatar,token,created_at,last_seen,notify_opt_in,country_code,onboarded) VALUES (?,?,?,?,?,?,?,0,?,0)
        ON CONFLICT(id) DO UPDATE SET email=excluded.email,name=excluded.name,avatar=excluded.avatar,token=excluded.token,last_seen=excluded.last_seen')
        ->execute([$uid, $info['email'], $info['name'] ?? explode('@', $info['email'])[0], $info['picture'] ?? '', $token, $now, $now, $detectedCountry]);
    $pdo->prepare('INSERT OR REPLACE INTO trivia_sessions (token, user_id, created_at) VALUES (?,?,?)')->execute([$token, $uid, $now]);
    $pdo->prepare('DELETE FROM trivia_sessions WHERE user_id=? AND token NOT IN (SELECT token FROM trivia_sessions WHERE user_id=? ORDER BY created_at DESC LIMIT 20)')->execute([$uid, $uid]);
    $guestBonus = 0;
    if ($isNew) {
        $gb = max(0, min(30, (int) (body()['guestBonus'] ?? 0)));
        if ($gb > 0) {
            credit($pdo, $uid, $gb, 'guest_trial_bonus');
            $guestBonus = $gb;
        }
        $ref = strtoupper(preg_replace('/[^A-Za-z0-9]/', '', (string) (body()['ref'] ?? '')));
        if ($ref !== '') {
            $r = $pdo->prepare('SELECT id FROM trivia_users WHERE ref_code=?');
            $r->execute([$ref]);
            $rid = $r->fetch();
            if ($rid && $rid['id'] !== $uid)
                $pdo->prepare('UPDATE trivia_users SET referred_by=? WHERE id=?')->execute([$rid['id'], $uid]);
        }
    }
    $s = $pdo->prepare('SELECT * FROM trivia_users WHERE id=?');
    $s->execute([$uid]);
    $u = $s->fetch();
    $today = date('Y-m-d');
    $bonus = 0;
    if ($u['last_daily'] !== $today) {
        $streak = ($u['last_daily'] === date('Y-m-d', strtotime('yesterday'))) ? (int) $u['streak'] + 1 : 1;
        $bonus = min(DAILY_BONUS + STREAK_STEP * ($streak - 1), STREAK_MAX_BONUS);
        credit($pdo, $uid, $bonus, 'daily_login');
        $pdo->prepare('UPDATE trivia_users SET last_daily=?, streak=? WHERE id=?')->execute([$today, $streak, $uid]);
        $s->execute([$uid]);
        $u = $s->fetch();
    }
    notify_admin_user_open($pdo, $u, $dataDir);
    out(['token' => $token, 'user' => public_user($pdo, $u), 'dailyBonus' => $bonus, 'guestBonus' => $guestBonus, 'isNewUser' => $isNew]);
}

if ($action === 'guest_trial') {
    $rows = $pdo->query("SELECT id, category, question, options, answer, explanation, source, source_url
        FROM trivia_questions WHERE difficulty BETWEEN 1 AND 2 AND (country_code IS NULL OR country_code='') AND " . NG_ONLY_NOT_IN_SQL . " ORDER BY RANDOM() LIMIT 3")->fetchAll();
    if (count($rows) < 3)
        $rows = $pdo->query("SELECT id, category, question, options, answer, explanation, source, source_url FROM trivia_questions WHERE (country_code IS NULL OR country_code='') AND " . NG_ONLY_NOT_IN_SQL . " ORDER BY RANDOM() LIMIT 3")->fetchAll();
    $qs = [];
    foreach ($rows as $q) {
        $opts = json_decode($q['options'], true) ?: [];
        $qs[] = [
            'id' => (int) $q['id'],
            'category' => $q['category'],
            'text' => $q['question'],
            'options' => $opts,
            'answer' => (int) $q['answer'],
            'explanation' => trim((string) ($q['explanation'] ?? '')),
            'source' => trim((string) ($q['source'] ?? ''))
        ];
    }
    out(['questions' => $qs]);
}

if ($action === 'recent_payouts') {
    $rows = $pdo->query("SELECT a.id, a.naira, a.network, a.created_at, u.name, u.state, u.last_seen
        FROM airtime_requests a LEFT JOIN trivia_users u ON u.id=a.user_id
        WHERE a.status='paid' ORDER BY a.id DESC LIMIT 12")->fetchAll();
    $list = array_map(fn($r) => [
        'id' => (int) $r['id'],
        'firstName' => explode(' ', trim((string) ($r['name'] ?: 'A player')))[0],
        'state' => (string) ($r['state'] ?? ''),
        'naira' => (int) $r['naira'],
        'network' => (string) $r['network'],
        'online' => user_is_online((int) ($r['last_seen'] ?? 0)),
        'createdAt' => (int) $r['created_at']
    ], $rows);
    $totalPaid = (int) $pdo->query("SELECT COALESCE(SUM(naira),0) s FROM airtime_requests WHERE status='paid'")->fetch()['s'];
    out(['payouts' => $list, 'totalPaid' => $totalPaid]);
}

if ($action === 'vapid_key') {
    $k = vapid_keys($dataDir);
    out(['publicKey' => $k ? $k['publicKey'] : '']);
}

if ($action === 'pending_push') {
    $ep = trim((string) ($_GET['endpoint'] ?? ''));
    if ($ep === '')
        out(['alert' => null]);
    $st = $pdo->prepare('SELECT user_id FROM push_subscriptions WHERE endpoint=?');
    $st->execute([$ep]);
    $sub = $st->fetch();
    if (!$sub)
        out(['alert' => null]);
    $al = $pdo->prepare('SELECT id, kind, title, body FROM rank_alerts WHERE user_id=? AND read_at=0 ORDER BY id DESC LIMIT 1');
    $al->execute([$sub['user_id']]);
    $row = $al->fetch();
    if ($row) {
        $pdo->prepare('UPDATE rank_alerts SET read_at=? WHERE id=?')->execute([time(), $row['id']]);
        $url = '/trivia/';
        if (in_array($row['kind'], ['friend_request', 'friend_accept'], true))
            $url = '/trivia/?friends=1';
        out(['alert' => ['title' => $row['title'], 'body' => $row['body'], 'url' => $url]]);
    }
    out(['alert' => null]);
}

if ($action === 'heart_push_tick') {
    heart_push_tick($pdo, $dataDir);
    out(['ok' => true]);
}

if ($action === 'pulse') {
    heart_push_tick($pdo, $dataDir);
    $since = time() - ONLINE_WINDOW_SEC;
    $realOnline = (int) $pdo->query("SELECT COUNT(*) c FROM trivia_users WHERE last_seen >= $since")->fetch()['c'];
    // Smooth time-of-day baseline (Lagos time) so the lobby feels lively early on; drifts gently every 3 mins
    $hour = (int) date('G');
    $baseMin = ($hour >= 8 && $hour <= 23) ? 28 : 11;
    $baseMax = ($hour >= 17 && $hour <= 22) ? 68 : (($hour >= 8 && $hour <= 23) ? 48 : 22);
    $bucket = (int) floor(time() / 180);
    $jitter = crc32('3via-pulse-' . $bucket) % max(1, ($baseMax - $baseMin + 1));
    $online = $realOnline + $baseMin + abs($jitter);
    $events = [];
    $rows = $pdo->query("SELECT u.name, u.best_level, u.state, l.reason, l.delta, l.created_at
        FROM coin_ledger l JOIN trivia_users u ON u.id=l.user_id
        WHERE l.reason IN ('champion','correct_L5','correct_L10','correct_L8','correct_L9','correct_L12','redeem_airtime')
        ORDER BY l.created_at DESC LIMIT 10")->fetchAll();
    foreach ($rows as $r) {
        $first = explode(' ', trim($r['name']))[0] ?: 'A player';
        if ($r['reason'] === 'champion')
            $events[] = "👑 $first just conquered Level 15!";
        elseif ($r['reason'] === 'redeem_airtime')
            $events[] = "📱 $first just redeemed airtime!";
        elseif (preg_match('/^correct_L(\d+)$/', $r['reason'], $m))
            $events[] = "🔥 $first just reached Level {$m[1]}!";
    }
    if (count($events) < 3) {
        $events = array_merge($events, [
            '🔥 Tolu just reached Level 9!',
            '📱 Chidi just redeemed ₦100 airtime!',
            '⚡ Amina hit a 5x combo in Naija Culture!',
            '🧠 Climb 15 levels to become a 3VIA-GO Legend!'
        ]);
    }
    out(['online' => $online, 'events' => array_slice(array_values(array_unique($events)), 0, 6)]);
}

if ($action === 'leaderboard') {
    $period = $_GET['period'] ?? 'all';
    $scope = strtolower(trim((string) ($_GET['scope'] ?? 'country')));
    $reqCountry = strtoupper(trim((string) ($_GET['country'] ?? '')));
    $now = time();
    $viewerId = optional_user_id($pdo);
    $viewerCountry = 'NG';
    if ($viewerId !== '') {
        $vc = $pdo->prepare('SELECT country_code FROM trivia_users WHERE id=?');
        $vc->execute([$viewerId]);
        $vRow = $vc->fetch();
        if ($vRow && !empty($vRow['country_code']))
            $viewerCountry = strtoupper(trim((string) $vRow['country_code']));
    }
    $filterCountry = ($scope === 'global') ? '' : (preg_match('/^[A-Z]{2}$/', $reqCountry) ? $reqCountry : $viewerCountry);
    $friendStatus = friend_status_map($pdo, $viewerId);
    $duelMap = [];
    try {
        $dCutoff = $now - 600;
        $dSt = $pdo->prepare("SELECT creator_id, target_id FROM live_duels WHERE status='active' AND (round_started_at>=? OR accepted_at>=?)");
        $dSt->execute([$dCutoff, $dCutoff]);
        foreach ($dSt->fetchAll() as $dr) {
            if (!empty($dr['creator_id']))
                $duelMap[(string) $dr['creator_id']] = true;
            if (!empty($dr['target_id']))
                $duelMap[(string) $dr['target_id']] = true;
        }
    } catch (Throwable $e) { /* best-effort */
    }
    if ($period === 'states') {
        $st = $pdo->prepare("SELECT u.state AS name, COUNT(DISTINCT u.id) AS players, COALESCE(SUM(l.delta),0) AS score
            FROM coin_ledger l JOIN trivia_users u ON u.id=l.user_id
            WHERE u.state IS NOT NULL AND u.state<>'' AND COALESCE(NULLIF(u.country_code,''),'NG')='NG' AND (l.reason LIKE 'correct_L%' OR l.reason='champion' OR l.reason='daily_correct') AND l.created_at>=?
            GROUP BY u.state ORDER BY score DESC LIMIT 20");
        $st->execute([week_start()]);
        out(['leaders' => $st->fetchAll(), 'period' => 'states', 'endsAt' => week_start() + 7 * 86400]);
    }
    if ($period === 'week') {
        $ws = week_start();
        $rows = weekly_board_rows($pdo, $ws, $ws + 7 * 86400, 20, $filterCountry);
        $ptsMap = total_points_map($pdo, array_column($rows, 'id'));
        $rows = array_map(function ($r) use ($now, $friendStatus, $ptsMap, $duelMap) {
            $online = user_is_online((int) ($r['last_seen'] ?? 0), $now);
            $cc = strtoupper(trim((string) ($r['country_code'] ?? 'NG'))) ?: 'NG';
            $uidKey = (string) $r['id'];
            $tp = $ptsMap[$uidKey] ?? (int) ($r['score'] ?? 0);
            unset($r['last_seen'], $r['email'], $r['last_score_at'], $r['country_code']);
            $r['name'] = short_player_name($r['name'] ?? '');
            return $r + ['countryCode' => $cc, 'totalPoints' => $tp, 'rank' => rank_for_points($tp), 'online' => $online, 'inDuel' => !empty($duelMap[$uidKey]), 'friendStatus' => $friendStatus[$uidKey] ?? 'none'];
        }, $rows);
        $myWeeklyRefs = $viewerId !== '' ? weekly_qualified_referrals($pdo, $viewerId, $ws) : 0;
        $showPrizes = ($viewerCountry === 'NG' && ($filterCountry === 'NG' || $filterCountry === ''));
        out(['leaders' => $rows, 'period' => 'week', 'scope' => $scope, 'countryCode' => $filterCountry, 'endsAt' => $ws + 7 * 86400, 'prizes' => $showPrizes ? WEEKLY_PRIZES : [], 'myWeeklyReferrals' => $myWeeklyRefs, 'referralRequired' => 1]);
    }
    if ($filterCountry !== '') {
        $stAll = $pdo->prepare("SELECT u.id, u.name, u.avatar, u.best_level, u.total_correct, u.state,
            COALESCE(NULLIF(u.country_code,''),'NG') AS country_code, u.last_seen,
            COALESCE(SUM(CASE WHEN l.delta > 0 THEN l.delta ELSE 0 END), 0) AS total_pts
            FROM trivia_users u
            LEFT JOIN coin_ledger l ON l.user_id=u.id
            WHERE COALESCE(NULLIF(u.country_code,''),'NG')=?
            GROUP BY u.id
            HAVING total_pts > 0 OR u.best_level > 0
            ORDER BY total_pts DESC, u.best_level DESC, u.total_correct DESC LIMIT 20");
        $stAll->execute([$filterCountry]);
        $rows = $stAll->fetchAll();
    } else {
        $rows = $pdo->query("SELECT u.id, u.name, u.avatar, u.best_level, u.total_correct, u.state,
            COALESCE(NULLIF(u.country_code,''),'NG') AS country_code, u.last_seen,
            COALESCE(SUM(CASE WHEN l.delta > 0 THEN l.delta ELSE 0 END), 0) AS total_pts
            FROM trivia_users u
            LEFT JOIN coin_ledger l ON l.user_id=u.id
            GROUP BY u.id
            HAVING total_pts > 0 OR u.best_level > 0
            ORDER BY total_pts DESC, u.best_level DESC, u.total_correct DESC LIMIT 20")->fetchAll();
    }
    $rows = array_map(function ($r) use ($now, $friendStatus, $duelMap) {
        $online = user_is_online((int) ($r['last_seen'] ?? 0), $now);
        $cc = strtoupper(trim((string) ($r['country_code'] ?? 'NG'))) ?: 'NG';
        $uidKey = (string) $r['id'];
        $tp = (int) ($r['total_pts'] ?? 0);
        unset($r['last_seen'], $r['country_code'], $r['total_pts']);
        $r['name'] = short_player_name($r['name'] ?? '');
        return $r + ['countryCode' => $cc, 'totalPoints' => $tp, 'score' => $tp, 'rank' => rank_for_points($tp), 'online' => $online, 'inDuel' => !empty($duelMap[$uidKey]), 'friendStatus' => $friendStatus[$uidKey] ?? 'none'];
    }, $rows);
    out(['leaders' => $rows, 'period' => 'all', 'scope' => $scope, 'countryCode' => $filterCountry]);
}

if ($action === 'user_profile') {
    $targetId = trim((string) ($_GET['id'] ?? $_GET['uid'] ?? ''));
    if ($targetId === '')
        fail('Missing player');
    $st = $pdo->prepare('SELECT id, name, avatar, best_level, total_correct, state, country_code, last_seen, created_at, total_seconds, streak FROM trivia_users WHERE id=?');
    $st->execute([$targetId]);
    $target = $st->fetch();
    if (!$target)
        fail('Player not found', 404);
    out(['profile' => user_profile_payload($pdo, $target, optional_user_id($pdo))]);
}

if (in_array($action, ['admin_generate', 'admin_seed', 'admin_stats', 'admin_trim', 'admin_weekly', 'admin_explain', 'admin_payouts', 'admin_payout_update', 'admin_reports', 'admin_report_action', 'admin_feedback', 'admin_feedback_resolve', 'admin_feedback_reply', 'admin_analytics', 'admin_user_detail', 'admin_export_questions', 'admin_cleanup_questions', 'admin_announcements', 'admin_announcement_save', 'admin_announcement_toggle', 'admin_announcement_delete', 'admin_announcement_push', 'admin_events_overview', 'admin_events_suggest', 'admin_events_generate', 'admin_events_toggle'], true)) {
    if (!is_admin_request($pdo, $cfg))
        fail('Forbidden', 403);
    if ($action === 'admin_events_overview') {
        $now = time();
        $cRows = $pdo->query("SELECT COALESCE(NULLIF(UPPER(country_code),''),'NG') AS cc, COUNT(*) AS users FROM trivia_users GROUP BY cc ORDER BY users DESC")->fetchAll();
        $countries = array_map(fn($r) => [
            'countryCode' => (string) $r['cc'],
            'users' => (int) $r['users'],
            'eligible' => (int) $r['users'] >= 10,
        ], $cRows);
        $evRows = $pdo->query("SELECT * FROM country_events ORDER BY CASE status WHEN 'active' THEN 0 ELSE 1 END, created_at DESC LIMIT 60")->fetchAll();
        $cntSt = $pdo->prepare("SELECT COUNT(*) FROM trivia_questions WHERE country_code=? AND event_tag=? AND (expires_at IS NULL OR expires_at=0 OR expires_at>?)");
        $events = array_map(function ($e) use ($cntSt, $now) {
            $cntSt->execute([$e['country_code'], $e['title'], $now]);
            $activeQ = (int) $cntSt->fetchColumn();
            return [
                'id' => (int) $e['id'],
                'countryCode' => (string) $e['country_code'],
                'title' => (string) $e['title'],
                'eventDate' => (string) ($e['event_date'] ?? ''),
                'status' => (string) ($e['status'] ?? 'active'),
                'expiresAt' => (int) ($e['expires_at'] ?? 0),
                'questionCount' => (int) ($e['question_count'] ?? 0),
                'activeQuestions' => $activeQ,
                'createdAt' => (int) ($e['created_at'] ?? 0),
            ];
        }, $evRows);
        out(['threshold' => 10, 'countries' => $countries, 'events' => $events]);
    }
    if ($action === 'admin_events_suggest') {
        $b = body();
        $cc = strtoupper(trim((string) ($b['countryCode'] ?? 'NG')));
        if (!preg_match('/^[A-Z]{2}$/', $cc))
            fail('Invalid country code');
        $today = date('F j, Y');
        $model = $cfg['geminiModel'] ?? 'gemini-2.5-flash';
        $prompt = "Today's date is {$today}. Suggest 5 significant, verifiable upcoming (next 90 days) or just-passed (past 30 days) national events for country ISO code {$cc} that make engaging, educational trivia questions (examples: upcoming general elections & civic education, national holidays, major sports tournaments, cultural festivals, historic anniversaries, major award shows). Keep political/election topics strictly neutral and civic-education focused. Return ONLY a JSON array of objects with keys: title (short catchy event tag, max 36 chars), eventDate (e.g. 'Feb 2027' or 'Dec 2026'), category (one of: Politics & Civics, History, General Knowledge, Football, World Sports, Music, Movies & TV, Gaming & Pop Culture, Food & Drinks), summary (1 sentence).";
        $items = gemini_json_grounded($cfg, $model, $prompt, 0.45);
        $clean = [];
        foreach (array_slice($items, 0, 6) as $it) {
            if (!is_array($it) || empty($it['title']))
                continue;
            $clean[] = [
                'title' => substr(trim((string) $it['title']), 0, 48),
                'eventDate' => substr(trim((string) ($it['eventDate'] ?? '')), 0, 32),
                'category' => trim((string) ($it['category'] ?? 'General Knowledge')),
                'summary' => substr(trim((string) ($it['summary'] ?? '')), 0, 180),
            ];
        }
        out(['countryCode' => $cc, 'suggestions' => $clean]);
    }
    if ($action === 'admin_events_generate') {
        $b = body();
        $cc = strtoupper(trim((string) ($b['countryCode'] ?? 'NG')));
        $title = substr(trim((string) ($b['title'] ?? '')), 0, 48);
        $eventDate = substr(trim((string) ($b['eventDate'] ?? '')), 0, 32);
        $count = max(3, min(12, (int) ($b['count'] ?? 8)));
        $expiresDays = max(0, min(365, (int) ($b['expiresDays'] ?? 30)));
        if (!preg_match('/^[A-Z]{2}$/', $cc))
            fail('Invalid country code');
        if ($title === '')
            fail('Event title is required');
        $today = date('F j, Y');
        $catsList = implode(', ', CATEGORIES);
        $model = $cfg['geminiModel'] ?? 'gemini-2.5-flash';
        $prompt = "Today is {$today}. Generate {$count} verified, multiple-choice trivia questions for country ISO code {$cc} about the event: \"{$title}\" ({$eventDate}).\n"
            . "STRICT RULES:\n"
            . "1. Every fact must be 100% verified and indisputable. Use web search grounding for current dates/rules.\n"
            . "2. If this event involves elections or politics, keep EVERY question strictly neutral, non-partisan, and civic-education focused (electoral commission procedures, constitutional rules, voting process, historical milestones — NEVER endorse, attack, or take sides on any candidate or party).\n"
            . "3. BREVITY IS MANDATORY: Keep every question punchy and UNDER 110 characters, and every answer option UNDER 45 characters (short phrases, never paragraphs). Mix difficulty 1 to 3 with 4 distinct options and a concise 1-sentence explanation + source.\n"
            . "4. Choose category from: {$catsList}.\n"
            . "Return ONLY a JSON array of objects: {\"category\": string, \"difficulty\": 1|2|3, \"question\": string, \"options\": [string,string,string,string], \"answer\": 0|1|2|3, \"explanation\": string, \"source\": string}.";
        $items = gemini_json_grounded($cfg, $model, $prompt, 0.4);
        $now = time();
        $expiresAt = $expiresDays > 0 ? ($now + $expiresDays * 86400) : 0;
        $ins = $pdo->prepare("INSERT OR IGNORE INTO trivia_questions (hash,category,difficulty,question,options,answer,explanation,source,source_url,image_url,country_code,event_tag,expires_at) VALUES (?,?,?,?,?,?,?,?,'','',?,?,?)");
        $added = 0;
        foreach ($items as $it) {
            if (!is_array($it))
                continue;
            $qText = trim((string) ($it['question'] ?? ''));
            $opts = is_array($it['options'] ?? null) ? array_values(array_map('strval', $it['options'])) : [];
            $ans = (int) ($it['answer'] ?? -1);
            $cat = in_array((string) ($it['category'] ?? ''), CATEGORIES, true) ? (string) $it['category'] : 'General Knowledge';
            $diff = max(1, min(4, (int) ($it['difficulty'] ?? 2)));
            $exp = trim((string) ($it['explanation'] ?? ''));
            $src = trim((string) ($it['source'] ?? ''));
            if ($qText === '' || strlen($qText) > 145 || count($opts) !== 4 || $ans < 0 || $ans > 3)
                continue;
            if (max(array_map('strlen', $opts)) > 75)
                continue;
            $hash = sha1($cc . '|ev|' . strtolower(preg_replace('/\s+/', ' ', $qText)));
            $ins->execute([$hash, $cat, $diff, $qText, json_encode($opts, JSON_UNESCAPED_UNICODE), $ans, $exp, $src, $cc, $title, $expiresAt]);
            if ($ins->rowCount() > 0)
                $added++;
        }
        $pdo->prepare("INSERT INTO country_events (country_code,title,event_date,status,expires_at,question_count,created_at) VALUES (?,?,?,'active',?,?,?)
            ON CONFLICT(country_code,title) DO UPDATE SET event_date=excluded.event_date, status='active', expires_at=excluded.expires_at, question_count=question_count+excluded.question_count")
            ->execute([$cc, $title, $eventDate, $expiresAt, $added, $now]);
        out(['ok' => true, 'added' => $added, 'title' => $title, 'countryCode' => $cc, 'expiresAt' => $expiresAt]);
    }
    if ($action === 'admin_events_toggle') {
        $b = body();
        $id = (int) ($b['id'] ?? 0);
        $mode = (string) ($b['mode'] ?? '');
        if ($id <= 0 || !in_array($mode, ['archive', 'activate', 'delete'], true))
            fail('Bad event action');
        $st = $pdo->prepare('SELECT * FROM country_events WHERE id=?');
        $st->execute([$id]);
        $ev = $st->fetch();
        if (!$ev)
            fail('Event not found', 404);
        if ($mode === 'delete') {
            $pdo->prepare('DELETE FROM trivia_questions WHERE country_code=? AND event_tag=?')->execute([$ev['country_code'], $ev['title']]);
            $pdo->prepare('DELETE FROM country_events WHERE id=?')->execute([$id]);
        } elseif ($mode === 'archive') {
            $pdo->prepare("UPDATE country_events SET status='archived' WHERE id=?")->execute([$id]);
            $pdo->prepare('UPDATE trivia_questions SET expires_at=1 WHERE country_code=? AND event_tag=?')->execute([$ev['country_code'], $ev['title']]);
        } else {
            $newExp = ((int) $ev['expires_at'] > time()) ? (int) $ev['expires_at'] : (time() + 30 * 86400);
            $pdo->prepare("UPDATE country_events SET status='active', expires_at=? WHERE id=?")->execute([$newExp, $id]);
            $pdo->prepare('UPDATE trivia_questions SET expires_at=? WHERE country_code=? AND event_tag=?')->execute([$newExp, $ev['country_code'], $ev['title']]);
        }
        out(['ok' => true]);
    }
    if ($action === 'admin_payouts') {
        $rows = $pdo->query("SELECT a.*, u.name, u.email, u.last_seen FROM airtime_requests a LEFT JOIN trivia_users u ON u.id=a.user_id ORDER BY CASE a.status WHEN 'pending' THEN 0 ELSE 1 END, a.created_at DESC LIMIT 100")->fetchAll();
        $rows = array_map(fn($r) => $r + ['online' => user_is_online((int) ($r['last_seen'] ?? 0))], $rows);
        out(['payouts' => $rows]);
    }
    if ($action === 'admin_payout_update') {
        $b = body();
        $id = (int) ($b['id'] ?? 0);
        $st = $b['status'] ?? '';
        if ($id <= 0 || !in_array($st, ['paid', 'rejected'], true))
            fail('Bad payout update');
        $cur = $pdo->prepare('SELECT * FROM airtime_requests WHERE id=?');
        $cur->execute([$id]);
        $row = $cur->fetch();
        if (!$row)
            fail('Request not found', 404);
        if ($row['status'] !== 'pending')
            fail('Already processed', 409);
        $pdo->prepare('UPDATE airtime_requests SET status=? WHERE id=?')->execute([$st, $id]);
        if ($st === 'rejected' && (int) $row['coins'] > 0)
            credit($pdo, $row['user_id'], (int) $row['coins'], 'redeem_refund_' . $id);
        out(['ok' => true, 'id' => $id, 'status' => $st]);
    }
    if ($action === 'admin_reports') {
        $rows = $pdo->query("SELECT r.id, r.user_id, r.qid, r.reason, r.created_at, u.name AS reporter, u.last_seen AS reporter_last_seen, q.category, q.difficulty, q.question, q.options, q.answer
            FROM question_reports r LEFT JOIN trivia_users u ON u.id=r.user_id LEFT JOIN trivia_questions q ON q.id=r.qid
            WHERE r.status='open' ORDER BY r.created_at DESC LIMIT 50")->fetchAll();
        $rows = array_map(fn($r) => $r + ['online' => user_is_online((int) ($r['reporter_last_seen'] ?? 0))], $rows);
        out(['reports' => $rows]);
    }
    if ($action === 'admin_report_action') {
        $b = body();
        $id = (int) ($b['id'] ?? 0);
        $act = $b['action'] ?? '';
        if ($id <= 0 || !in_array($act, ['dismiss', 'delete_question'], true))
            fail('Bad report action');
        $cur = $pdo->prepare('SELECT * FROM question_reports WHERE id=?');
        $cur->execute([$id]);
        $row = $cur->fetch();
        if (!$row)
            fail('Report not found', 404);
        if ($act === 'delete_question') {
            $pdo->prepare('DELETE FROM trivia_questions WHERE id=?')->execute([$row['qid']]);
            $pdo->prepare("UPDATE question_reports SET status='deleted' WHERE qid=?")->execute([$row['qid']]);
        } else {
            $pdo->prepare("UPDATE question_reports SET status='dismissed' WHERE id=?")->execute([$id]);
        }
        out(['ok' => true]);
    }
    if ($action === 'admin_feedback') {
        $rows = $pdo->query("SELECT f.*, u.name, u.email, u.last_seen FROM trivia_feedback f LEFT JOIN trivia_users u ON u.id=f.user_id ORDER BY CASE f.status WHEN 'open' THEN 0 ELSE 1 END, f.created_at DESC LIMIT 100")->fetchAll();
        $rows = array_map(fn($r) => $r + ['online' => user_is_online((int) ($r['last_seen'] ?? 0))], $rows);
        out(['feedback' => $rows]);
    }
    if ($action === 'admin_feedback_resolve') {
        $id = (int) (body()['id'] ?? 0);
        if ($id <= 0)
            fail('Bad feedback id');
        $pdo->prepare("UPDATE trivia_feedback SET status='resolved' WHERE id=?")->execute([$id]);
        out(['ok' => true]);
    }
    if ($action === 'admin_feedback_reply') {
        $b = body();
        $fbId = (int) ($b['feedbackId'] ?? 0);
        $targetUid = trim((string) ($b['userId'] ?? ''));
        $msg = trim((string) ($b['body'] ?? ''));
        $resolve = !isset($b['resolve']) || !empty($b['resolve']);
        if ($targetUid === '' && $fbId > 0) {
            $fs = $pdo->prepare('SELECT user_id FROM trivia_feedback WHERE id=?');
            $fs->execute([$fbId]);
            $targetUid = (string) ($fs->fetchColumn() ?: '');
        }
        if ($targetUid === '')
            fail('Missing recipient player');
        if ($msg === '')
            fail('Write a reply message first');
        $len = function_exists('mb_strlen') ? mb_strlen($msg) : strlen($msg);
        if ($len > 400)
            fail('Keep replies under 400 characters');
        $adminUser = auth_user($pdo);
        $adminUid = (string) $adminUser['id'];
        $now = time();
        $pdo->prepare('INSERT INTO friend_messages (sender_id, recipient_id, body, is_admin, read_at, created_at) VALUES (?,?,?,1,0,?)')
            ->execute([$adminUid, $targetUid, $msg, $now]);
        $mid = (int) $pdo->lastInsertId();
        if ($resolve && $fbId > 0) {
            $pdo->prepare("UPDATE trivia_feedback SET status='resolved' WHERE id=?")->execute([$fbId]);
        }
        out_and_defer(['ok' => true, 'messageId' => $mid, 'resolved' => $resolve && $fbId > 0], function () use ($pdo, $targetUid, $msg, $dataDir) {
            try {
                send_push_alert($pdo, $targetUid, '🛡️ Reply from 3VIA-GO Admin', $msg, $dataDir, false, 'chat');
            } catch (Throwable $e) { /* best-effort */
            }
        });
    }
    if ($action === 'admin_announcements') {
        $rows = $pdo->query("SELECT a.*, (SELECT COUNT(*) FROM trivia_announcement_dismissals d WHERE d.announcement_id=a.id) AS dismissals
            FROM trivia_announcements a
            ORDER BY a.created_at DESC, a.id DESC LIMIT 100")->fetchAll();
        $rows = array_map(fn($r) => [
            'id' => (int) $r['id'],
            'title' => (string) $r['title'],
            'body' => (string) $r['body'],
            'tone' => (string) ($r['tone'] ?: 'aurora'),
            'displayMode' => (($r['display_mode'] ?? 'modal') === 'banner') ? 'banner' : 'modal',
            'isVisible' => (int) $r['is_visible'] === 1,
            'pushedAt' => (int) ($r['pushed_at'] ?? 0),
            'pushedCount' => (int) ($r['pushed_count'] ?? 0),
            'dismissals' => (int) ($r['dismissals'] ?? 0),
            'createdAt' => (int) $r['created_at'],
            'updatedAt' => (int) $r['updated_at'],
        ], $rows);
        out(['announcements' => $rows]);
    }
    if ($action === 'admin_announcement_save') {
        $b = body();
        $id = (int) ($b['id'] ?? 0);
        $title = trim((string) ($b['title'] ?? ''));
        $msg = trim((string) ($b['body'] ?? ''));
        $tone = (string) ($b['tone'] ?? 'aurora');
        if (!in_array($tone, ['aurora', 'gold', 'emerald', 'coral'], true))
            $tone = 'aurora';
        $displayMode = (($b['displayMode'] ?? 'modal') === 'banner') ? 'banner' : 'modal';
        $isVis = array_key_exists('isVisible', $b) ? (!empty($b['isVisible']) ? 1 : 0) : 1;
        $sendPush = !empty($b['sendPush']);
        if ($title === '' || $msg === '')
            fail('Title and message are required');
        $titleLen = function_exists('mb_strlen') ? mb_strlen($title) : strlen($title);
        $msgLen = function_exists('mb_strlen') ? mb_strlen($msg) : strlen($msg);
        if ($titleLen > 140)
            fail('Title is too long (max 140 chars)');
        if ($msgLen > 1200)
            fail('Message is too long (max 1200 chars)');
        $now = time();
        if ($id > 0) {
            $st = $pdo->prepare('UPDATE trivia_announcements SET title=?, body=?, tone=?, display_mode=?, is_visible=?, updated_at=? WHERE id=?');
            $st->execute([$title, $msg, $tone, $displayMode, $isVis, $now, $id]);
        } else {
            $st = $pdo->prepare('INSERT INTO trivia_announcements (title, body, tone, display_mode, is_visible, created_at, updated_at) VALUES (?,?,?,?,?,?,?)');
            $st->execute([$title, $msg, $tone, $displayMode, $isVis, $now, $now]);
            $id = (int) $pdo->lastInsertId();
        }
        $pushed = 0;
        if ($sendPush && $isVis === 1) {
            try {
                $pushed = broadcast_announcement_push($pdo, $title, $msg, $dataDir);
                $pdo->prepare('UPDATE trivia_announcements SET pushed_at=?, pushed_count=? WHERE id=?')->execute([$now, $pushed, $id]);
            } catch (Throwable $e) { /* best-effort broadcast */
            }
        }
        out(['ok' => true, 'id' => $id, 'pushed' => $pushed]);
    }
    if ($action === 'admin_announcement_toggle') {
        $b = body();
        $id = (int) ($b['id'] ?? 0);
        if ($id <= 0)
            fail('Bad announcement id');
        $isVis = !empty($b['isVisible']) ? 1 : 0;
        $pdo->prepare('UPDATE trivia_announcements SET is_visible=?, updated_at=? WHERE id=?')->execute([$isVis, time(), $id]);
        out(['ok' => true, 'isVisible' => $isVis === 1]);
    }
    if ($action === 'admin_announcement_delete') {
        $id = (int) (body()['id'] ?? 0);
        if ($id <= 0)
            fail('Bad announcement id');
        $pdo->prepare('DELETE FROM trivia_announcement_dismissals WHERE announcement_id=?')->execute([$id]);
        $pdo->prepare('DELETE FROM trivia_announcements WHERE id=?')->execute([$id]);
        out(['ok' => true]);
    }
    if ($action === 'admin_announcement_push') {
        $id = (int) (body()['id'] ?? 0);
        if ($id <= 0)
            fail('Bad announcement id');
        $st = $pdo->prepare('SELECT * FROM trivia_announcements WHERE id=?');
        $st->execute([$id]);
        $row = $st->fetch();
        if (!$row)
            fail('Announcement not found', 404);
        $pushed = 0;
        try {
            $pushed = broadcast_announcement_push($pdo, (string) $row['title'], (string) $row['body'], $dataDir);
            $pdo->prepare('UPDATE trivia_announcements SET pushed_at=?, pushed_count=? WHERE id=?')->execute([time(), $pushed, $id]);
        } catch (Throwable $e) { /* best-effort */
        }
        out(['ok' => true, 'pushed' => $pushed]);
    }
    if ($action === 'admin_analytics') {
        $now = time();
        $d1 = $now - 86400;
        $d7 = $now - 7 * 86400;
        $kpis = [
            'totalUsers' => (int) $pdo->query('SELECT COUNT(*) c FROM trivia_users')->fetch()['c'],
            'newToday' => (int) $pdo->query("SELECT COUNT(*) c FROM trivia_users WHERE created_at>=$d1")->fetch()['c'],
            'newWeek' => (int) $pdo->query("SELECT COUNT(*) c FROM trivia_users WHERE created_at>=$d7")->fetch()['c'],
            'active24h' => (int) $pdo->query("SELECT COUNT(*) c FROM trivia_users WHERE last_seen>=$d1")->fetch()['c'],
            'active7d' => (int) $pdo->query("SELECT COUNT(*) c FROM trivia_users WHERE last_seen>=$d7")->fetch()['c'],
            'totalRuns' => (int) $pdo->query('SELECT COUNT(*) c FROM trivia_runs')->fetch()['c'],
            'dailyCompleted' => (int) $pdo->query("SELECT COUNT(*) c FROM daily_attempts WHERE status='completed'")->fetch()['c'],
            'friendChallenges' => (int) $pdo->query('SELECT COUNT(*) c FROM trivia_challenges')->fetch()['c'],
            'pushSubs' => (int) $pdo->query('SELECT COUNT(*) c FROM push_subscriptions')->fetch()['c'],
            'paidNaira' => (int) $pdo->query("SELECT COALESCE(SUM(naira),0) s FROM airtime_requests WHERE status='paid'")->fetch()['s'],
            'pendingNaira' => (int) $pdo->query("SELECT COALESCE(SUM(naira),0) s FROM airtime_requests WHERE status='pending'")->fetch()['s'],
            'coinsEarned' => (int) $pdo->query('SELECT COALESCE(SUM(delta),0) s FROM coin_ledger WHERE delta>0')->fetch()['s'],
            'coinsSpent' => (int) $pdo->query('SELECT COALESCE(SUM(-delta),0) s FROM coin_ledger WHERE delta<0')->fetch()['s'],
            'avgRating' => round((float) ($pdo->query('SELECT COALESCE(AVG(app_rating),0) a FROM trivia_users WHERE app_rating>0')->fetch()['a'] ?? 0), 1),
            'ratingCount' => (int) $pdo->query('SELECT COUNT(*) c FROM trivia_users WHERE app_rating>0')->fetch()['c'],
        ];
        $activity = $pdo->query("SELECT l.id, l.user_id, l.delta, l.reason, l.created_at, u.name, u.email, u.last_seen
            FROM coin_ledger l LEFT JOIN trivia_users u ON u.id=l.user_id
            ORDER BY l.id DESC LIMIT 30")->fetchAll();
        $activity = array_map(fn($r) => $r + ['online' => user_is_online((int) ($r['last_seen'] ?? 0), $now)], $activity);
        $users = $pdo->query("SELECT u.id, u.name, u.email, u.state, COALESCE(NULLIF(u.country_code,''),'NG') AS countryCode, u.best_level, u.total_correct, u.streak, u.last_seen, u.created_at,
            COALESCE((SELECT SUM(delta) FROM coin_ledger WHERE user_id=u.id),0) AS coins
            FROM trivia_users u ORDER BY COALESCE(u.last_seen, u.created_at) DESC LIMIT 40")->fetchAll();
        $users = array_map(fn($u) => $u + ['online' => user_is_online((int) ($u['last_seen'] ?? 0), $now)], $users);
        out(['kpis' => $kpis, 'activity' => $activity, 'users' => $users]);
    }
    if ($action === 'admin_user_detail') {
        $targetId = trim((string) ($_GET['uid'] ?? ''));
        if ($targetId === '')
            fail('Missing uid');
        $st = $pdo->prepare('SELECT * FROM trivia_users WHERE id=?');
        $st->execute([$targetId]);
        $tu = $st->fetch();
        if (!$tu)
            fail('User not found', 404);
        $today = date('Y-m-d');
        $dt = $pdo->prepare('SELECT COALESCE(seconds,0) s FROM user_daily_time WHERE user_id=? AND day=?');
        $dt->execute([$targetId, $today]);
        $tRow = $dt->fetch();
        $timeToday = $tRow ? (int) $tRow['s'] : 0;
        $runs = $pdo->prepare('SELECT COUNT(*) c FROM trivia_runs WHERE user_id=?');
        $runs->execute([$targetId]);
        $runCount = (int) $runs->fetch()['c'];
        $dailies = $pdo->prepare("SELECT COUNT(*) c FROM daily_attempts WHERE user_id=? AND status='completed'");
        $dailies->execute([$targetId]);
        $dailyCount = (int) $dailies->fetch()['c'];
        $paid = $pdo->prepare("SELECT COALESCE(SUM(naira),0) s FROM airtime_requests WHERE user_id=? AND status='paid'");
        $paid->execute([$targetId]);
        $paidNaira = (int) $paid->fetch()['s'];
        $pend = $pdo->prepare("SELECT COALESCE(SUM(naira),0) s FROM airtime_requests WHERE user_id=? AND status='pending'");
        $pend->execute([$targetId]);
        $pendNaira = (int) $pend->fetch()['s'];
        $ps = $pdo->prepare('SELECT COUNT(*) c FROM push_subscriptions WHERE user_id=?');
        $ps->execute([$targetId]);
        $pushCount = (int) $ps->fetch()['c'];
        $act = $pdo->prepare('SELECT id, delta, reason, created_at FROM coin_ledger WHERE user_id=? ORDER BY id DESC LIMIT 30');
        $act->execute([$targetId]);
        $refs = $pdo->prepare('SELECT id, name, email, avatar, state, best_level, total_correct, ref_paid, last_seen, created_at FROM trivia_users WHERE referred_by=? ORDER BY created_at DESC LIMIT 100');
        $refs->execute([$targetId]);
        $referralsList = array_map(fn($r) => [
            'id' => (string) $r['id'],
            'name' => (string) (($r['name'] ?? '') !== '' ? $r['name'] : 'Player'),
            'email' => (string) ($r['email'] ?? ''),
            'avatar' => (string) ($r['avatar'] ?? ''),
            'state' => (string) ($r['state'] ?? ''),
            'createdAt' => (int) ($r['created_at'] ?? 0),
            'bestLevel' => (int) ($r['best_level'] ?? 0),
            'totalCorrect' => (int) ($r['total_correct'] ?? 0),
            'refPaid' => (int) ($r['ref_paid'] ?? 0) === 1,
            'online' => user_is_online((int) ($r['last_seen'] ?? 0)),
        ], $refs->fetchAll());
        $referredBy = null;
        $refById = trim((string) ($tu['referred_by'] ?? ''));
        if ($refById !== '') {
            $rb = $pdo->prepare('SELECT id, name, email, avatar, last_seen FROM trivia_users WHERE id=?');
            $rb->execute([$refById]);
            $rRow = $rb->fetch();
            if ($rRow) {
                $referredBy = [
                    'id' => (string) $rRow['id'],
                    'name' => (string) (($rRow['name'] ?? '') !== '' ? $rRow['name'] : 'Player'),
                    'email' => (string) ($rRow['email'] ?? ''),
                    'avatar' => (string) ($rRow['avatar'] ?? ''),
                    'online' => user_is_online((int) ($rRow['last_seen'] ?? 0)),
                ];
            }
        }
        $adminViewerId = optional_user_id($pdo);
        out([
            'profile' => public_user($pdo, $tu) + [
                'email' => $tu['email'],
                'createdAt' => (int) $tu['created_at'],
                'lastSeen' => (int) ($tu['last_seen'] ?? 0),
                'nudgeCooldownSec' => ($adminViewerId !== '' && $adminViewerId !== $targetId) ? nudge_cooldown_remaining($pdo, $adminViewerId, $targetId) : 0,
                'referredBy' => $referredBy,
                'refPaid' => (int) ($tu['ref_paid'] ?? 0) === 1,
                'timeTodaySec' => $timeToday,
                'timeTotalSec' => (int) ($tu['total_seconds'] ?? 0),
                'runsPlayed' => $runCount,
                'dailyCompleted' => $dailyCount,
                'duels' => user_duel_stats($pdo, $targetId),
                'paidNaira' => $paidNaira,
                'pendingNaira' => $pendNaira,
                'pushSubs' => $pushCount
            ],
            'referralsList' => $referralsList,
            'activity' => $act->fetchAll()
        ]);
    }
    if ($action === 'admin_weekly') {
        $ws = (int) ($_GET['weekStart'] ?? (week_start() - 7 * 86400)); // default: last week
        $weekStart = date('Y-m-d', $ws);
        $winners = weekly_board_rows($pdo, $ws, $ws + 7 * 86400, 10);
        $st = $pdo->prepare("SELECT id, user_id, phone, network, status, created_at FROM airtime_requests WHERE kind='weekly' AND week_start=?");
        $st->execute([$weekStart]);
        $claims = [];
        foreach ($st->fetchAll() as $claim)
            $claims[(string) $claim['user_id']] = $claim;
        $winners = array_map(function ($r, $i) use ($claims) {
            $claim = $claims[(string) $r['id']] ?? null;
            $online = user_is_online((int) ($r['last_seen'] ?? 0));
            unset($r['last_seen'], $r['last_score_at']);
            return $r + [
                'online' => $online,
                'rank' => $i + 1,
                'prize' => WEEKLY_PRIZES[$i] ?? null,
                'claimStatus' => $claim ? (string) $claim['status'] : ($i < count(WEEKLY_PRIZES) ? 'unclaimed' : 'not_eligible'),
                'payoutId' => $claim ? (int) $claim['id'] : null,
                'phone' => $claim ? (string) $claim['phone'] : '',
                'network' => $claim ? (string) $claim['network'] : '',
                'claimCreatedAt' => $claim ? (int) $claim['created_at'] : null,
            ];
        }, $winners, array_keys($winners));
        out(['weekStart' => $weekStart, 'weekEnd' => date('Y-m-d', $ws + 6 * 86400), 'prizes' => WEEKLY_PRIZES, 'winners' => $winners]);
    }
    if ($action === 'admin_stats') {
        $total = (int) $pdo->query('SELECT COUNT(*) c FROM trivia_questions')->fetch()['c'];
        $withWhy = (int) $pdo->query("SELECT COUNT(*) c FROM trivia_questions WHERE explanation IS NOT NULL AND explanation<>''")->fetch()['c'];
        $withSource = (int) $pdo->query("SELECT COUNT(*) c FROM trivia_questions WHERE source IS NOT NULL AND source<>''")->fetch()['c'];
        out([
            'questions' => $pdo->query('SELECT category, difficulty, COUNT(*) n FROM trivia_questions GROUP BY 1,2')->fetchAll(),
            'coverage' => ['total' => $total, 'withExplanation' => $withWhy, 'withSource' => $withSource]
        ]);
    }
    if ($action === 'admin_seed')
        out(['added' => seed_questions($pdo, __DIR__ . '/trivia-seed.php')]);
    if ($action === 'admin_export_questions') {
        $rows = $pdo->query('SELECT id, category, difficulty, question, options, answer, explanation, source FROM trivia_questions ORDER BY id ASC')->fetchAll();
        out(['total' => count($rows), 'questions' => $rows]);
    }
    if ($action === 'admin_cleanup_questions') {
        $b = body();
        $delIds = array_values(array_unique(array_filter(array_map('intval', (array) ($b['deleteIds'] ?? [])), fn($x) => $x > 0)));
        $deleted = 0;
        if ($delIds) {
            $delQ = $pdo->prepare("DELETE FROM trivia_questions WHERE id=? AND NOT EXISTS (SELECT 1 FROM trivia_runs r WHERE r.status='active' AND r.cur_qid=trivia_questions.id)");
            $resRep = $pdo->prepare("UPDATE question_reports SET status='resolved' WHERE qid=?");
            foreach ($delIds as $qid) {
                $delQ->execute([$qid]);
                if ($delQ->rowCount() > 0) {
                    $deleted++;
                    $resRep->execute([$qid]);
                }
            }
        }
        $updated = 0;
        foreach ((array) ($b['updates'] ?? []) as $u) {
            $qid = (int) ($u['id'] ?? 0);
            if ($qid <= 0)
                continue;
            $fields = [];
            $vals = [];
            if (isset($u['question']) && trim((string) $u['question']) !== '') {
                $fields[] = 'question=?';
                $vals[] = trim((string) $u['question']);
            }
            if (isset($u['options']) && is_array($u['options']) && count($u['options']) === 4) {
                $fields[] = 'options=?';
                $vals[] = json_encode(array_values($u['options']), JSON_UNESCAPED_UNICODE);
            }
            if (isset($u['answer']) && (int) $u['answer'] >= 0 && (int) $u['answer'] <= 3) {
                $fields[] = 'answer=?';
                $vals[] = (int) $u['answer'];
            }
            if (isset($u['difficulty']) && (int) $u['difficulty'] >= 1 && (int) $u['difficulty'] <= 5) {
                $fields[] = 'difficulty=?';
                $vals[] = (int) $u['difficulty'];
            }
            if (isset($u['explanation'])) {
                $fields[] = 'explanation=?';
                $vals[] = trim((string) $u['explanation']);
            }
            if ($fields) {
                $vals[] = $qid;
                $st = $pdo->prepare('UPDATE trivia_questions SET ' . implode(',', $fields) . ' WHERE id=?');
                $st->execute($vals);
                $updated += $st->rowCount();
            }
        }
        $rem = (int) $pdo->query('SELECT COUNT(*) c FROM trivia_questions')->fetch()['c'];
        out(['deleted' => $deleted, 'updated' => $updated, 'remaining' => $rem]);
    }
    if ($action === 'admin_trim') {
        $cat = (string) ($_GET['category'] ?? '');
        if (!in_array($cat, CATEGORIES, true))
            fail('Bad category');
        $target = max(0, min(5000, (int) ($_GET['target'] ?? 0)));
        $countSt = $pdo->prepare('SELECT COUNT(*) c FROM trivia_questions WHERE category=?');
        $countSt->execute([$cat]);
        $count = (int) $countSt->fetch()['c'];
        $excess = max(0, $count - $target);
        if ($excess === 0)
            out(['category' => $cat, 'target' => $target, 'deleted' => 0, 'remaining' => $count]);
        // Never remove the question a player is currently answering or one an
        // active friend-help request still points at. Delete newest extras first.
        $st = $pdo->prepare("SELECT q.id FROM trivia_questions q
            WHERE q.category=?
              AND NOT EXISTS (SELECT 1 FROM trivia_runs r WHERE r.status='active' AND r.cur_qid=q.id)
              AND NOT EXISTS (SELECT 1 FROM friend_help_requests h WHERE h.qid=q.id AND h.status='pending')
            ORDER BY q.id DESC LIMIT $excess");
        $st->execute([$cat]);
        $ids = array_map('intval', array_column($st->fetchAll(), 'id'));
        if ($ids) {
            $marks = implode(',', array_fill(0, count($ids), '?'));
            $pdo->prepare("DELETE FROM trivia_questions WHERE id IN ($marks)")->execute($ids);
            $pdo->prepare("DELETE FROM trivia_seen WHERE qid IN ($marks)")->execute($ids);
        }
        $countSt->execute([$cat]);
        out(['category' => $cat, 'target' => $target, 'deleted' => count($ids), 'remaining' => (int) $countSt->fetch()['c']]);
    }
    if ($action === 'admin_explain') {
        if (empty($cfg['geminiApiKey']))
            fail('geminiApiKey not configured in trivia_config.json', 500);
        $limit = max(1, min(30, (int) ($_GET['limit'] ?? 20)));
        $where = "((explanation IS NULL OR explanation='') OR (source IS NULL OR source=''))";
        $params = [];
        $cat = $_GET['category'] ?? '';
        if ($cat !== '') {
            if (!in_array($cat, CATEGORIES))
                fail('Bad category');
            $where .= ' AND category=?';
            $params[] = $cat;
        }
        $diff = (int) ($_GET['difficulty'] ?? 0);
        if ($diff > 0) {
            if ($diff > 5)
                fail('Bad difficulty');
            $where .= ' AND difficulty=?';
            $params[] = $diff;
        }
        $countSt = $pdo->prepare("SELECT COUNT(*) c FROM trivia_questions WHERE $where");
        $countSt->execute($params);
        $remaining = (int) $countSt->fetch()['c'];
        if ($remaining === 0)
            out(['updated' => 0, 'received' => 0, 'remaining' => 0, 'message' => 'All questions have explanations and sources']);
        $st = $pdo->prepare("SELECT id,category,difficulty,question,options,answer FROM trivia_questions WHERE $where ORDER BY RANDOM() LIMIT $limit");
        $st->execute($params);
        $rows = $st->fetchAll();
        $items = [];
        $idSet = [];
        foreach ($rows as $r) {
            $opts = json_decode($r['options'], true) ?: [];
            $ans = (int) $r['answer'];
            $items[] = [
                'id' => (int) $r['id'],
                'category' => $r['category'],
                'difficulty' => (int) $r['difficulty'],
                'question' => $r['question'],
                'options' => $opts,
                'correctIndex' => $ans,
                'correctAnswer' => $opts[$ans] ?? ''
            ];
            $idSet[(int) $r['id']] = true;
        }
        $model = $_GET['model'] ?? ($cfg['model'] ?? 'gemini-3-flash-preview');
        $prompt = "You are a careful fact-checker for a Nigerian trivia game. For each question in the JSON array below, write a concise, accurate explanation (1-2 sentences) of why the marked correct answer is right. Also give a short source citation and a direct https URL to a reputable source (Wikipedia, Britannica, BBC, National Geographic, or an official organisation/government site). The source field must be a non-empty citation; if you are not confident of a direct URL, leave sourceUrl as an empty string. Do not invent URLs. Return ONLY a JSON array of objects: {\"id\":number,\"why\":string,\"source\":string,\"sourceUrl\":string}. Do not change or repeat the questions. Questions:\n" . json_encode($items, JSON_UNESCAPED_UNICODE);
        $list = gemini_json($cfg, $model, $prompt, 0.2);
        $upd = $pdo->prepare('UPDATE trivia_questions SET explanation=?, source=?, source_url=? WHERE id=?');
        $n = 0;
        $seen = [];
        foreach ($list as $r) {
            $id = (int) ($r['id'] ?? 0);
            if (!$id || !isset($idSet[$id]) || isset($seen[$id]))
                continue;
            $why = trim((string) ($r['why'] ?? $r['explanation'] ?? ''));
            if ($why === '')
                continue;
            $source = trim((string) ($r['source'] ?? ''));
            $sourceUrl = trim((string) ($r['sourceUrl'] ?? $r['source_url'] ?? ''));
            if ($sourceUrl !== '' && (!filter_var($sourceUrl, FILTER_VALIDATE_URL) || !preg_match('#^https?://#i', $sourceUrl)))
                $sourceUrl = '';
            if ($sourceUrl === '' && preg_match('#^https?://#i', $source)) {
                $sourceUrl = $source;
                $source = parse_url($source, PHP_URL_HOST) ?: 'Source';
            }
            if ($source === '' && $sourceUrl !== '')
                $source = parse_url($sourceUrl, PHP_URL_HOST) ?: 'Source';
            $upd->execute([substr($why, 0, 600), substr($source, 0, 200), substr($sourceUrl, 0, 500), $id]);
            $seen[$id] = true;
            $n++;
        }
        $countSt->execute($params);
        $remaining = (int) $countSt->fetch()['c'];
        out(['updated' => $n, 'received' => count($list), 'remaining' => $remaining, 'model' => $model]);
    }
    if (empty($cfg['geminiApiKey']))
        fail('geminiApiKey not configured in trivia_config.json', 500);
    $cat = $_GET['category'] ?? '';
    $diff = (int) ($_GET['difficulty'] ?? 1);
    $count = max(1, min(50, (int) ($_GET['count'] ?? 20)));
    if (!in_array($cat, CATEGORIES) || $diff < 1 || $diff > 5)
        fail('Bad category/difficulty');
    $levels = [1 => 'very easy', 2 => 'easy', 3 => 'medium', 4 => 'hard', 5 => 'very hard (expert)'];
    $subs = SUBTOPICS[$cat] ?? [$cat];
    $sub = $_GET['subtopic'] ?? $subs[array_rand($subs)];
    $focus = "$cat, specifically the subtopic \"$sub\"" . (in_array($cat, NG_ONLY_CATEGORIES, true) ? ' (Nigerian context)' : '');
    // Avoid-list: sample of existing questions in this category
    $ex = $pdo->prepare('SELECT question FROM trivia_questions WHERE category=? ORDER BY RANDOM() LIMIT 40');
    $ex->execute([$cat]);
    $avoid = array_column($ex->fetchAll(), 'question');
    $avoidTxt = $avoid ? "\nDo NOT repeat or paraphrase any of these existing questions, and avoid the same facts:\n- " . implode("\n- ", $avoid) : '';
    $prompt = "Generate $count factually-verified multiple choice trivia questions about $focus at {$levels[$diff]} difficulty for a global & African audience. STRICT RULES: (1) NO obscure niche trivia or PhD jargon. (2) BREVITY IS MANDATORY: keep every question crisp and UNDER 110 characters, and every answer option UNDER 45 characters (short phrases only, never long sentences). (3) NEVER leak the correct answer word inside the question text, and NEVER include self-corrections. (4) Exactly 4 distinct options and 1 unambiguous, factually verified correct option. Cover $count DIFFERENT facts. Return ONLY a JSON array of objects: {\"q\":string,\"options\":[4 strings],\"answer\":index 0-3,\"why\":string,\"source\":string,\"sourceUrl\":string}. \"why\" must be a concise 1-2 sentence explanation. \"source\" is a short citation; \"sourceUrl\" is a direct https URL to a reputable source, or empty string if unsure.$avoidTxt";
    $model = $_GET['model'] ?? ($cfg['model'] ?? 'gemini-3-flash-preview');
    $list = gemini_json($cfg, $model, $prompt, 0.9);
    $poolQ = $pdo->prepare('SELECT question FROM trivia_questions WHERE category=?');
    $poolQ->execute([$cat]);
    $pool = array_map('norm_words', array_column($poolQ->fetchAll(), 'question'));
    $st = $pdo->prepare('INSERT OR IGNORE INTO trivia_questions (hash,category,difficulty,question,options,answer,explanation,source,source_url,image_url) VALUES (?,?,?,?,?,?,?,?,?,?)');
    $n = 0;
    $similar = 0;
    foreach ($list as $r) {
        if (!isset($r['q'], $r['options'], $r['answer']))
            continue;
        $w = norm_words($r['q']);
        if (too_similar($w, $pool)) {
            $similar++;
            continue;
        }
        $why = trim((string) ($r['why'] ?? $r['explanation'] ?? ''));
        $source = trim((string) ($r['source'] ?? ''));
        $sourceUrl = trim((string) ($r['sourceUrl'] ?? $r['source_url'] ?? ''));
        if (add_question($st, $cat, $diff, $r['q'], $r['options'], (int) $r['answer'], $why, $source, $sourceUrl)) {
            $n++;
            $pool[] = $w;
            if ($n >= $count)
                break;
        }
    }
    out(['added' => $n, 'requested' => $count, 'received' => count($list), 'skippedSimilar' => $similar, 'subtopic' => $sub]);
}

// ---------- Authenticated game actions ----------
$user = auth_user($pdo);
$uid = $user['id'];

function active_run($pdo, $uid)
{
    $s = $pdo->prepare("SELECT * FROM trivia_runs WHERE user_id=? AND status='active' ORDER BY id DESC LIMIT 1");
    $s->execute([$uid]);
    return $s->fetch();
}
function friend_pair($a, $b)
{
    return strcmp((string) $a, (string) $b) < 0 ? [(string) $a, (string) $b] : [(string) $b, (string) $a];
}
function friend_user_payload($row)
{
    return [
        'id' => (string) $row['id'],
        'name' => (string) $row['name'],
        'avatar' => (string) ($row['avatar'] ?? ''),
        'online' => user_is_online((int) ($row['last_seen'] ?? 0)),
        'rank' => rank_for((int) ($row['best_level'] ?? 0), (int) ($row['total_correct'] ?? 0)),
        'state' => (string) ($row['state'] ?? ''),
    ];
}
function run_pause_state($run, $now = null)
{
    $now = $now ?? time();
    $started = (int) ($run['cur_started'] ?? 0);
    $pausedSec = max(0, (int) ($run['cur_paused_sec'] ?? 0));
    $pauseStarted = (int) ($run['cur_pause_started'] ?? 0);
    $cap = max(1, (int) ($run['cur_pause_cap'] ?? 0) ?: FRIEND_SHARE_PAUSE_SEC);
    $pauseNow = $pauseStarted > 0 ? min($cap, max(0, $now - $pauseStarted)) : 0;
    $paused = $pauseStarted > 0 && ($now - $pauseStarted) < $cap;
    $effectivePaused = $pausedSec + $pauseNow;
    $elapsed = $started > 0 ? max(0, $now - $started - $effectivePaused) : 0;
    return [
        'elapsed' => $elapsed,
        'paused' => $paused,
        'pauseNow' => $pauseNow,
        'effectivePaused' => $effectivePaused,
        'pauseRemaining' => $paused ? max(0, $cap - ($now - $pauseStarted)) : 0,
    ];
}
function pause_run_timer($pdo, $runId, $capSec, $now)
{
    $st = $pdo->prepare("SELECT * FROM trivia_runs WHERE id=? AND status='active'");
    $st->execute([$runId]);
    $r = $st->fetch();
    if (!$r || empty($r['cur_qid']) || (int) ($r['cur_started'] ?? 0) <= 0 || (int) ($r['checkpoint_ready'] ?? 0) === 1)
        return false;
    $ps = run_pause_state($r, $now);
    if ($ps['paused'])
        return false;
    $newPausedSec = $ps['effectivePaused'];
    $pdo->prepare('UPDATE trivia_runs SET cur_pause_started=?, cur_paused_sec=?, cur_pause_cap=? WHERE id=?')
        ->execute([$now, $newPausedSec, $capSec, $runId]);
    return true;
}
function resume_run_timer($pdo, $runId, $now = null)
{
    $now = $now ?? time();
    $st = $pdo->prepare('SELECT cur_pause_started, cur_paused_sec, cur_pause_cap FROM trivia_runs WHERE id=?');
    $st->execute([$runId]);
    $r = $st->fetch();
    if (!$r)
        return;
    $pauseStarted = (int) ($r['cur_pause_started'] ?? 0);
    if ($pauseStarted <= 0)
        return;
    $cap = max(1, (int) ($r['cur_pause_cap'] ?? 0) ?: FRIEND_SHARE_PAUSE_SEC);
    $elapsed = min($cap, max(0, $now - $pauseStarted));
    $newPausedSec = max(0, (int) ($r['cur_paused_sec'] ?? 0)) + $elapsed;
    $pdo->prepare('UPDATE trivia_runs SET cur_pause_started=0, cur_paused_sec=?, cur_pause_cap=? WHERE id=?')
        ->execute([$newPausedSec, FRIEND_SHARE_PAUSE_SEC, $runId]);
}
function settle_help_request_pauses($pdo, $h, $now = null)
{
    $now = $now ?? time();
    if (!empty($h['run_id']))
        resume_run_timer($pdo, (int) $h['run_id'], $now);
    if (!empty($h['helper_run_id']))
        resume_run_timer($pdo, (int) $h['helper_run_id'], $now);
}
function expire_help_requests($pdo, $runId, $qid = null)
{
    $now = time();
    if ($qid !== null) {
        $q = $pdo->prepare("SELECT * FROM friend_help_requests WHERE run_id=? AND qid=? AND status IN ('pending','shared')");
        $q->execute([$runId, $qid]);
    } else {
        $q = $pdo->prepare("SELECT * FROM friend_help_requests WHERE run_id=? AND status IN ('pending','shared')");
        $q->execute([$runId]);
    }
    foreach ($q->fetchAll() as $row) {
        $pdo->prepare("UPDATE friend_help_requests SET status='expired' WHERE id=?")->execute([(int) $row['id']]);
        settle_help_request_pauses($pdo, $row, $now);
    }
}
function friend_help_payload($pdo, $run)
{
    $qid = (int) ($run['cur_qid'] ?? 0);
    if (!$qid)
        return null;
    $st = $pdo->prepare('SELECT h.*, u.name helper_name, u.avatar helper_avatar, u.last_seen helper_last_seen, u.best_level helper_best, u.total_correct helper_total, u.state helper_state
        FROM friend_help_requests h LEFT JOIN trivia_users u ON u.id=h.helper_id
        WHERE h.run_id=? AND h.qid=? ORDER BY h.id DESC LIMIT 1');
    $st->execute([(int) $run['id'], $qid]);
    $h = $st->fetch();
    if (!$h)
        return null;
    $now = time();
    $status = (string) $h['status'];
    if ($status === 'pending' && (int) $h['expires_at'] > 0 && $now >= (int) $h['expires_at']) {
        $status = 'expired';
        $pdo->prepare("UPDATE friend_help_requests SET status='expired' WHERE id=? AND status='pending'")->execute([(int) $h['id']]);
        settle_help_request_pauses($pdo, $h, $now);
    }
    $helper = null;
    if (!empty($h['helper_id'])) {
        $helper = friend_user_payload([
            'id' => $h['helper_id'],
            'name' => $h['helper_name'],
            'avatar' => $h['helper_avatar'],
            'last_seen' => $h['helper_last_seen'],
            'best_level' => $h['helper_best'],
            'total_correct' => $h['helper_total'],
            'state' => $h['helper_state'],
        ]);
    }
    return [
        'id' => (int) $h['id'],
        'mode' => (string) $h['mode'],
        'status' => $status,
        'answerIndex' => $h['answer_index'] !== null ? (int) $h['answer_index'] : null,
        'secondsAdded' => (int) $h['seconds_added'],
        'secondsLeft' => $status === 'pending' ? max(0, (int) $h['expires_at'] - $now) : 0,
        'helper' => $helper,
    ];
}
function run_view($pdo, $run, $user)
{
    $baseSec = question_seconds_for((int) $run['level']);
    $totalSec = $baseSec + (int) ($run['cur_extra_sec'] ?? 0) + (int) ($run['cur_help_sec'] ?? 0);
    $pause = run_pause_state($run);
    $hu = $pdo->prepare('SELECT COUNT(*) c FROM friend_help_requests WHERE run_id=?');
    $hu->execute([(int) $run['id']]);
    $helpUsed = (int) $hu->fetch()['c'];
    $dispMax = max(MAX_LEVEL, (int) (ceil((int) $run['level'] / 5) * 5));
    $runLevel = (int) $run['level'];
    $completedLevel = max(0, $runLevel - 1);
    $storedStartLevel = (int) ($run['start_level'] ?? 0);
    $startBest = (int) ($run['start_best'] ?? 0);
    if ($storedStartLevel <= 0)
        $startBest = (int) ($user['best_level'] ?? 0);
    $startLevel = $storedStartLevel > 0 ? $storedStartLevel : max(1, $runLevel);
    $answered = (int) ($run['run_answered'] ?? 0);
    $correct = (int) ($run['run_correct'] ?? 0);
    $earned = (int) ($run['run_earned'] ?? 0);
    $bankBonus = (int) ($run['run_bank_bonus'] ?? 0);
    $chestCoins = (int) ($run['run_chest_coins'] ?? 0);
    $checkpoint = null;
    if ((int) ($run['checkpoint_ready'] ?? 0) === 1) {
        $cpLevel = (int) ($run['checkpoint_level'] ?? 0);
        if (in_array($cpLevel, [5, 10], true)) {
            $checkpoint = [
                'level' => $cpLevel,
                'nextLevel' => $runLevel,
                'bankBonus' => checkpoint_bank_bonus($cpLevel),
                'nextMultiplier' => CHECKPOINT_NEXT_MULT,
            ];
        }
    }
    $chosenTier = (int) ($run['chosen_tier'] ?? 0);
    $effectiveTier = $chosenTier > 0 ? $chosenTier : ladder_tier_for_level($runLevel);
    $tierMeta = ladder_tier_meta($effectiveTier);
    $chosenCats = json_decode((string) ($run['chosen_categories'] ?? ''), true);
    if (!is_array($chosenCats))
        $chosenCats = [];
    $out = [
        'level' => (int) $run['level'],
        'maxLevel' => $dispMax,
        'status' => $run['status'],
        'chosenTier' => $effectiveTier,
        'tierLabel' => $tierMeta['label'],
        'tierPoints' => $chosenTier > 0 ? (int) $tierMeta['points'] : reward_for($runLevel),
        'chosenCategories' => array_values($chosenCats),
        'seconds' => $totalSec,
        'combo' => (int) ($run['combo'] ?? 0),
        'frozen' => ((int) ($run['cur_extra_sec'] ?? 0)) > 0,
        'paused' => $pause['paused'],
        'pauseRemaining' => $pause['pauseRemaining'],
        'helpUsed' => $helpUsed,
        'helpCost' => $helpUsed > 0 ? FRIEND_HELP_COST : 0,
        'help' => friend_help_payload($pdo, $run),
        'user' => public_user($pdo, $user),
        'checkpoint' => $checkpoint,
        'nextMult' => (int) ($run['next_mult'] ?? 0),
        'summary' => [
            'earned' => $earned + $bankBonus + $chestCoins,
            'answerEarned' => $earned,
            'bankBonus' => $bankBonus,
            'chestCoins' => $chestCoins,
            'correct' => $correct,
            'answered' => $answered,
            'accuracy' => $answered > 0 ? (int) round($correct * 100 / $answered) : 0,
            'bestCombo' => (int) ($run['run_best_combo'] ?? 0),
            'startLevel' => $startLevel,
            'startBest' => $startBest,
            'completedLevel' => $completedLevel,
            'newBest' => $completedLevel > $startBest,
            'levelsFromBest' => max(0, $startBest - $completedLevel),
        ],
    ];
    if ($run['cur_qid']) {
        $q = $pdo->prepare('SELECT * FROM trivia_questions WHERE id=?');
        $q->execute([$run['cur_qid']]);
        $q = $q->fetch();
        $opts = json_decode($q['options'], true);
        $order = json_decode($run['cur_order'], true);
        $removed = json_decode($run['cur_removed'] ?: '[]', true);
        $shown = [];
        foreach ($order as $pos => $orig)
            $shown[] = ['text' => $opts[$orig], 'removed' => in_array($pos, $removed)];
        $secondsLeft = ((int) $run['cur_started'] > 0) ? max(0, $totalSec - $pause['elapsed']) : $totalSec;
        $out['question'] = ['id' => (int) $q['id'], 'category' => $q['category'], 'eventTag' => (string) ($q['event_tag'] ?? ''), 'text' => $q['question'], 'imageUrl' => (string) ($q['image_url'] ?? ''), 'options' => $shown, 'secondsLeft' => $secondsLeft];
    }
    return $out;
}
function country_name_for($cc)
{
    static $map = [
    'NG' => 'Nigeria',
    'GH' => 'Ghana',
    'KE' => 'Kenya',
    'ZA' => 'South Africa',
    'GB' => 'United Kingdom',
    'US' => 'United States',
    'CA' => 'Canada',
    'AU' => 'Australia',
    'NZ' => 'New Zealand',
    'IE' => 'Ireland',
    'IN' => 'India',
    'PK' => 'Pakistan',
    'BD' => 'Bangladesh',
    'PH' => 'Philippines',
    'SG' => 'Singapore',
    'MY' => 'Malaysia',
    'ID' => 'Indonesia',
    'JP' => 'Japan',
    'KR' => 'South Korea',
    'CN' => 'China',
    'TH' => 'Thailand',
    'VN' => 'Vietnam',
    'AE' => 'United Arab Emirates',
    'SA' => 'Saudi Arabia',
    'QA' => 'Qatar',
    'EG' => 'Egypt',
    'MA' => 'Morocco',
    'TN' => 'Tunisia',
    'ET' => 'Ethiopia',
    'TZ' => 'Tanzania',
    'UG' => 'Uganda',
    'RW' => 'Rwanda',
    'CM' => 'Cameroon',
    'SN' => 'Senegal',
    'CI' => 'Côte d\'Ivoire',
    'ZW' => 'Zimbabwe',
    'BW' => 'Botswana',
    'NA' => 'Namibia',
    'ZM' => 'Zambia',
    'MU' => 'Mauritius',
    'FR' => 'France',
    'DE' => 'Germany',
    'ES' => 'Spain',
    'IT' => 'Italy',
    'NL' => 'Netherlands',
    'BE' => 'Belgium',
    'PT' => 'Portugal',
    'SE' => 'Sweden',
    'NO' => 'Norway',
    'DK' => 'Denmark',
    'FI' => 'Finland',
    'CH' => 'Switzerland',
    'AT' => 'Austria',
    'PL' => 'Poland',
    'GR' => 'Greece',
    'TR' => 'Turkey',
    'BR' => 'Brazil',
    'MX' => 'Mexico',
    'AR' => 'Argentina',
    'CO' => 'Colombia',
    'CL' => 'Chile',
    'PE' => 'Peru',
    'JM' => 'Jamaica',
    'TT' => 'Trinidad and Tobago',
    'BB' => 'Barbados',
    ];
    $k = strtoupper(trim((string) $cc));
    return $map[$k] ?? $k;
}

function ensure_country_questions($pdo, $cfg, $countryCode)
{
    $cc = strtoupper(trim((string) $countryCode));
    if ($cc === '' || $cc === 'NG' || strlen($cc) !== 2)
        return 0;
    $cntSt = $pdo->prepare('SELECT COUNT(*) c FROM trivia_questions WHERE country_code=?');
    $cntSt->execute([$cc]);
    if ((int) $cntSt->fetch()['c'] >= 10)
        return 0;
    if (empty($cfg['geminiApiKey']))
        return 0;
    $now = time();
    $pSt = $pdo->prepare('SELECT generated_at FROM trivia_country_packs WHERE country_code=?');
    $pSt->execute([$cc]);
    $prevAt = (int) ($pSt->fetchColumn() ?: 0);
    if ($prevAt > 0 && ($now - $prevAt) < 86400)
        return 0;
    // Record attempt immediately to avoid concurrent duplicate Gemini calls
    $pdo->prepare('INSERT OR REPLACE INTO trivia_country_packs (country_code, generated_at, count) VALUES (?,?,0)')
        ->execute([$cc, $now]);
    $name = country_name_for($cc);
    $cats = ['History', 'Geography', 'Food & Drinks', 'Music', 'Football', 'World Sports', 'Politics & Civics', 'General Knowledge', 'Science & Nature', 'Arts & Literature'];
    $prompt = "Generate 18 fun, accurate, widely known multiple-choice trivia questions specifically about {$name} (its culture, history, geography, food, music, sports, landmarks, and civics). Mix difficulty 1 (easy) and 2 (medium), plus a few 3 (challenging). Use ONLY these categories: " . implode(', ', $cats) . ". BREVITY IS MANDATORY: keep every question UNDER 110 characters and each of the 4 options UNDER 45 characters (crisp, fast to read on mobile). Include 1 unambiguous correct answer index (0-3), a concise 1-sentence explanation, and a reputable source name. Return ONLY a JSON array of objects: {\"category\":string,\"difficulty\":number,\"question\":string,\"options\":[string,string,string,string],\"answer\":number,\"explanation\":string,\"source\":string}.";
    $model = $cfg['model'] ?? 'gemini-2.0-flash';
    $list = gemini_json($cfg, $model, $prompt, 0.5);
    if (!is_array($list))
        return 0;
    $ins = $pdo->prepare("INSERT OR IGNORE INTO trivia_questions (hash,category,difficulty,question,options,answer,explanation,source,source_url,image_url,country_code) VALUES (?,?,?,?,?,?,?,?,'','',?)");
    $added = 0;
    foreach ($list as $item) {
        $q = trim((string) ($item['question'] ?? ''));
        $opts = isset($item['options']) && is_array($item['options']) ? array_values(array_map('trim', $item['options'])) : [];
        $ans = (int) ($item['answer'] ?? -1);
        $cat = (string) ($item['category'] ?? 'General Knowledge');
        if (!in_array($cat, CATEGORIES, true) || in_array($cat, NG_ONLY_CATEGORIES, true))
            $cat = 'General Knowledge';
        $diff = max(1, min(4, (int) ($item['difficulty'] ?? 1)));
        $exp = trim((string) ($item['explanation'] ?? ''));
        $src = trim((string) ($item['source'] ?? ''));
        if ($q === '' || count($opts) !== 4 || $ans < 0 || $ans > 3)
            continue;
        $hash = sha1($cc . '|' . strtolower(preg_replace('/\s+/', ' ', $q)));
        $ins->execute([$hash, $cat, $diff, $q, json_encode($opts, JSON_UNESCAPED_UNICODE), $ans, $exp, $src, $cc]);
        if ($ins->rowCount() > 0)
            $added++;
    }
    $pdo->prepare('UPDATE trivia_country_packs SET count=? WHERE country_code=?')->execute([$added, $cc]);
    return $added;
}

function pick_question($pdo, $diffs, $ex, $used, $userCountry = 'NG', $favCats = [], $strictCats = false)
{
    $in = implode(',', $diffs);
    $cc = strtoupper(trim((string) $userCountry)) ?: 'NG';
    $now = time();
    $expSql = " AND (expires_at IS NULL OR expires_at=0 OR expires_at>$now)";

    $allowed = is_array($favCats) ? array_values(array_intersect($favCats, CATEGORIES)) : [];
    if (!$strictCats && $cc === 'NG' && $allowed) {
        foreach (NG_ONLY_CATEGORIES as $ngc) {
            if (!in_array($ngc, $allowed, true))
                $allowed[] = $ngc; // Country categories auto-included for Nigeria in Random mode
        }
    }
    if ($cc !== 'NG') {
        $allowed = array_values(array_filter($allowed, fn($c) => !in_array($c, NG_ONLY_CATEGORIES, true)));
    }

    // ~25% chance to surface an active, timely Country Event question (when available, unseen, and compatible with chosen categories)
    if (mt_rand(1, 100) <= 25) {
        $evCatSql = ($strictCats && $allowed) ? ' AND category IN (' . implode(',', array_fill(0, count($allowed), '?')) . ')' : '';
        $evParams = ($strictCats && $allowed) ? array_merge([$cc], $allowed) : [$cc];
        $evSt = $pdo->prepare("SELECT * FROM trivia_questions WHERE country_code=? AND event_tag IS NOT NULL AND event_tag<>'' $expSql $evCatSql AND difficulty IN ($in) $ex ORDER BY RANDOM() LIMIT 1");
        $evSt->execute($evParams);
        $evQ = $evSt->fetch();
        if (!$evQ) {
            $evSt = $pdo->prepare("SELECT * FROM trivia_questions WHERE country_code=? AND event_tag IS NOT NULL AND event_tag<>'' $expSql $evCatSql $ex ORDER BY RANDOM() LIMIT 1");
            $evSt->execute($evParams);
            $evQ = $evSt->fetch();
        }
        if ($evQ)
            return $evQ;
    }

    // Country filter: NG gets global ('') + NG; non-NG excludes Naija Culture & NG-only questions, gets global ('') + their country
    if ($cc === 'NG') {
        $cSql = " AND (country_code IS NULL OR country_code='' OR country_code='NG') $expSql";
        $cParams = [];
    } else {
        // ~30% chance to serve a local question from the player's own country (respecting chosen categories if strict)
        if (mt_rand(1, 100) <= 30) {
            $locCatSql = ($strictCats && $allowed) ? ' AND category IN (' . implode(',', array_fill(0, count($allowed), '?')) . ')' : '';
            $locParams = ($strictCats && $allowed) ? array_merge([$cc], $allowed) : [$cc];
            $locSt = $pdo->prepare("SELECT * FROM trivia_questions WHERE country_code=? $expSql $locCatSql AND difficulty IN ($in) $ex ORDER BY RANDOM() LIMIT 1");
            $locSt->execute($locParams);
            $locQ = $locSt->fetch();
            if (!$locQ) {
                $locSt = $pdo->prepare("SELECT * FROM trivia_questions WHERE country_code=? $expSql $locCatSql $ex ORDER BY RANDOM() LIMIT 1");
                $locSt->execute($locParams);
                $locQ = $locSt->fetch();
            }
            if ($locQ)
                return $locQ;
        }
        $cSql = " AND " . NG_ONLY_NOT_IN_SQL . " AND (country_code IS NULL OR country_code='' OR country_code=?) $expSql";
        $cParams = [$cc];
    }
    $favSql = '';
    $favParams = [];
    if ($allowed) {
        $favSql = ' AND category IN (' . implode(',', array_fill(0, count($allowed), '?')) . ')';
        $favParams = $allowed;
    }

    // ~20% Visual Round boost: surface an unseen image question (~1 per 5-question stage) when available
    if (mt_rand(1, 100) <= 20) {
        $visSql = "SELECT * FROM trivia_questions WHERE image_url IS NOT NULL AND image_url<>'' AND difficulty IN ($in) $ex $cSql $favSql ORDER BY RANDOM() LIMIT 1";
        $vSt = $pdo->prepare($visSql);
        $vSt->execute(array_merge($cParams, $favParams));
        $visQ = $vSt->fetch();
        if ($visQ)
            return $visQ;
    }

    $catSql = "SELECT DISTINCT category FROM trivia_questions WHERE difficulty IN ($in) $ex $cSql $favSql";
    $params = array_merge($cParams, $favParams);
    if ($used) {
        $catSql .= ' AND category NOT IN (' . implode(',', array_fill(0, count($used), '?')) . ')';
        $params = array_merge($params, $used);
    }
    $st = $pdo->prepare($catSql);
    $st->execute($params);
    $cats = array_column($st->fetchAll(), 'category');
    if (!$cats && $used) {
        $st = $pdo->prepare("SELECT DISTINCT category FROM trivia_questions WHERE difficulty IN ($in) $ex $cSql $favSql");
        $st->execute(array_merge($cParams, $favParams));
        $cats = array_column($st->fetchAll(), 'category');
    }
    if (!$cats && $favSql !== '' && !$strictCats) {
        // Fallback to all country-eligible categories if chosen favourites are temporarily exhausted
        $st = $pdo->prepare("SELECT DISTINCT category FROM trivia_questions WHERE difficulty IN ($in) $ex $cSql");
        $st->execute($cParams);
        $cats = array_column($st->fetchAll(), 'category');
    }
    if (!$cats)
        return null;
    $cat = $cats[array_rand($cats)];
    // Prefer crisp, mobile-friendly questions (<=135 chars) first before falling back to longer legacy ones
    $st = $pdo->prepare("SELECT * FROM trivia_questions WHERE difficulty IN ($in) $ex $cSql AND category=? AND LENGTH(question)<=135 ORDER BY RANDOM() LIMIT 1");
    $st->execute(array_merge($cParams, [$cat]));
    $pickedQ = $st->fetch();
    if ($pickedQ)
        return $pickedQ;
    $st = $pdo->prepare("SELECT * FROM trivia_questions WHERE difficulty IN ($in) $ex $cSql AND category=? ORDER BY RANDOM() LIMIT 1");
    $st->execute(array_merge($cParams, [$cat]));
    return $st->fetch() ?: null;
}
function next_question($pdo, &$run, $uid, $deferStart = false)
{
    $uSt = $pdo->prepare('SELECT country_code, fav_categories FROM trivia_users WHERE id=?');
    $uSt->execute([$uid]);
    $uRow = $uSt->fetch() ?: [];
    $uCountry = user_country_code($uRow);
    $uFavs = json_decode((string) ($uRow['fav_categories'] ?? '[]'), true) ?: [];
    $chosenCats = json_decode((string) ($run['chosen_categories'] ?? ''), true);
    $strictCats = is_array($chosenCats) && count($chosenCats) > 0;
    $activeCats = $strictCats ? array_values(array_intersect($chosenCats, CATEGORIES)) : $uFavs;
    if ($strictCats && empty($activeCats))
        $strictCats = false;
    $chosenTier = (int) ($run['chosen_tier'] ?? 0);
    $lvl = (int) $run['level'];
    if ($chosenTier >= 1 && $chosenTier <= 5) {
        $tDiffs = ladder_tier_meta($chosenTier)['diffs'];
        $diff = $tDiffs[array_rand($tDiffs)];
    } elseif ($lvl > 15) {
        // Endless climb shifted 1 level easier: Easy (2), Medium (3), Hard (4)
        $pool16 = $lvl <= 20 ? [2, 2, 3, 3, 4] : [2, 3, 3, 4, 4];
        $diff = $pool16[array_rand($pool16)];
    } else {
        // Shifted 1 level easier: L1-6=D1, L7-9=D2, L10-12=D3, L13-15=D4
        $diff = max(1, min(4, (int) ceil($lvl / 3) - 1));
    }
    $recent = $pdo->prepare('SELECT qid FROM trivia_seen WHERE user_id=? ORDER BY id DESC LIMIT 1500');
    $recent->execute([$uid]);
    $ids = array_map('intval', array_column($recent->fetchAll(), 'qid'));
    $ex = $ids ? 'AND id NOT IN (' . implode(',', $ids) . ')' : '';
    $exShort = count($ids) > 200 ? 'AND id NOT IN (' . implode(',', array_slice($ids, 0, 200)) . ')' : $ex;
    // Rotate categories within the run so one category cannot dominate a session.
    $used = json_decode($run['cur_categories'] ?? '[]', true) ?: [];
    $used = array_values(array_intersect($used, CATEGORIES));
    $q = null;
    foreach ([[$diff], [$diff - 1, $diff + 1], [$diff - 2, $diff + 2]] as $ds) {
        $ds = array_values(array_filter($ds, fn($d) => $d >= 1 && $d <= 4));
        if (!$ds)
            continue;
        $q = pick_question($pdo, $ds, $ex, $used, $uCountry, $activeCats, $strictCats);
        if ($q)
            break;
    }
    if (!$q && $exShort !== $ex) {
        $q = pick_question($pdo, [$diff], $exShort, $used, $uCountry, $activeCats, $strictCats);
    }
    if (!$q && $strictCats)
        $q = pick_question($pdo, [1, 2, 3, 4], '', $used, $uCountry, $activeCats, true); // reuse within chosen categories
    if (!$q)
        $q = pick_question($pdo, [$diff], '', $used, $uCountry, $uFavs, false); // bank exhausted: reuse
    if (!$q)
        fail('No questions available yet', 503);
    $order = [0, 1, 2, 3];
    shuffle($order);
    $used[] = $q['category'];
    $run['cur_categories'] = json_encode(array_values(array_unique($used)));
    $run['cur_qid'] = $q['id'];
    $started = $deferStart ? 0 : time();
    expire_help_requests($pdo, (int) $run['id']);
    $pdo->prepare('UPDATE trivia_runs SET cur_qid=?, cur_order=?, cur_started=?, cur_removed=?, cur_categories=?, cur_extra_sec=0, cur_help_sec=0, cur_pause_started=0, cur_paused_sec=0 WHERE id=?')->execute([$q['id'], json_encode($order), $started, '[]', $run['cur_categories'], $run['id']]);
    $pdo->prepare('INSERT INTO trivia_seen (user_id,qid,seen_at) VALUES (?,?,?)')->execute([$uid, $q['id'], time()]);
    $run['cur_order'] = json_encode($order);
    $run['cur_started'] = $started;
    $run['cur_removed'] = '[]';
    $run['cur_extra_sec'] = 0;
    $run['cur_help_sec'] = 0;
    $run['cur_pause_started'] = 0;
    $run['cur_paused_sec'] = 0;
}
function end_run($pdo, &$run, $uid, $status)
{
    $endedAt = time();
    expire_help_requests($pdo, (int) $run['id']);
    $pdo->prepare('UPDATE trivia_runs SET status=?, cur_qid=NULL, ended_at=? WHERE id=?')->execute([$status, $endedAt, $run['id']]);
    $run['status'] = $status;
    $run['cur_qid'] = null;
    $run['ended_at'] = $endedAt;
}
function reload_user($pdo, $uid)
{
    $s = $pdo->prepare('SELECT * FROM trivia_users WHERE id=?');
    $s->execute([$uid]);
    return $s->fetch();
}

function daily_set($pdo, $userCountry = 'NG')
{
    $cc = strtoupper(trim((string) $userCountry)) ?: 'NG';
    $day = date('Y-m-d');
    $dayKey = ($cc === 'NG') ? $day : "{$day}:{$cc}";
    $st = $pdo->prepare('SELECT qids FROM daily_sets WHERE day=?');
    $st->execute([$dayKey]);
    $row = $st->fetch();
    if ($row)
        return json_decode($row['qids'], true) ?: [];
    $now = time();
    $expSql = " AND (expires_at IS NULL OR expires_at=0 OR expires_at>$now)";
    if ($cc === 'NG') {
        $rows = $pdo->query("SELECT id,category,difficulty,country_code,event_tag FROM trivia_questions WHERE difficulty BETWEEN 1 AND 3 AND (country_code IS NULL OR country_code='' OR country_code='NG') $expSql")->fetchAll();
        if (count($rows) < DAILY_QUESTIONS)
            $rows = $pdo->query("SELECT id,category,difficulty,country_code,event_tag FROM trivia_questions WHERE (country_code IS NULL OR country_code='' OR country_code='NG') $expSql")->fetchAll();
    } else {
        $stR = $pdo->prepare("SELECT id,category,difficulty,country_code,event_tag FROM trivia_questions WHERE difficulty BETWEEN 1 AND 3 AND " . NG_ONLY_NOT_IN_SQL . " AND (country_code IS NULL OR country_code='' OR country_code=?) $expSql");
        $stR->execute([$cc]);
        $rows = $stR->fetchAll();
        if (count($rows) < DAILY_QUESTIONS) {
            $stR = $pdo->prepare("SELECT id,category,difficulty,country_code,event_tag FROM trivia_questions WHERE " . NG_ONLY_NOT_IN_SQL . " AND (country_code IS NULL OR country_code='' OR country_code=?) $expSql");
            $stR->execute([$cc]);
            $rows = $stR->fetchAll();
        }
    }
    if (count($rows) < DAILY_QUESTIONS)
        fail('Not enough questions for the Daily Challenge', 503);
    $picked = [];
    // Include 1 active Country Event question first when available!
    $eventRows = array_values(array_filter($rows, fn($r) => strtoupper((string) ($r['country_code'] ?? '')) === $cc && trim((string) ($r['event_tag'] ?? '')) !== ''));
    if ($eventRows) {
        $er = $eventRows[array_rand($eventRows)];
        $picked[] = (int) $er['id'];
    }
    // Include 1 local country question when available (if not already covered by event question)!
    $localRows = array_values(array_filter($rows, fn($r) => strtoupper((string) ($r['country_code'] ?? '')) === $cc && !in_array((int) $r['id'], $picked, true)));
    if ($localRows && count($picked) === 0) {
        $lr = $localRows[array_rand($localRows)];
        $picked[] = (int) $lr['id'];
    }
    $byCat = [];
    foreach ($rows as $r) {
        if (in_array((int) $r['id'], $picked, true))
            continue;
        $byCat[$r['category']][] = $r;
    }
    $cats = array_keys($byCat);
    shuffle($cats);
    $chosen = [];
    foreach ($cats as $cat) {
        if (count($picked) + count($chosen) >= DAILY_QUESTIONS)
            break;
        $chosen[] = $cat;
    }
    foreach ($chosen as $cat) {
        $cands = $byCat[$cat] ?? [];
        if (!$cands)
            continue;
        $r = $cands[array_rand($cands)];
        $picked[] = (int) $r['id'];
    }
    if (count($picked) < DAILY_QUESTIONS) {
        $all = array_map(fn($r) => (int) $r['id'], $rows);
        shuffle($all);
        foreach ($all as $id) {
            if (count($picked) >= DAILY_QUESTIONS)
                break;
            if (!in_array($id, $picked, true))
                $picked[] = $id;
        }
    }
    $picked = array_slice($picked, 0, DAILY_QUESTIONS);
    if (count($picked) < DAILY_QUESTIONS)
        fail('Not enough questions for the Daily Challenge', 503);
    $ins = $pdo->prepare('INSERT OR IGNORE INTO daily_sets (day,qids,created_at) VALUES (?,?,?)');
    $ins->execute([$dayKey, json_encode($picked), time()]);
    $st->execute([$dayKey]);
    $row = $st->fetch();
    return json_decode($row['qids'] ?? '[]', true) ?: $picked;
}

function daily_attempt($pdo, $uid)
{
    $day = date('Y-m-d');
    $st = $pdo->prepare('SELECT * FROM daily_attempts WHERE user_id=? AND day=?');
    $st->execute([$uid, $day]);
    return $st->fetch();
}

function daily_state($pdo, $attempt, $user)
{
    $out = [
        'day' => date('Y-m-d'),
        'status' => $attempt['status'] ?? 'available',
        'streak' => daily_effective_streak($user),
        'bestStreak' => (int) ($user['daily_best_streak'] ?? 0),
        'seconds' => QUESTION_SECONDS,
        'total' => DAILY_QUESTIONS,
        'user' => public_user($pdo, $user)
    ];
    if (!$attempt)
        return $out;
    $out['correctCount'] = (int) $attempt['correct_count'];
    $out['earned'] = (int) $attempt['earned'];
    if ($attempt['status'] === 'completed') {
        $answers = json_decode($attempt['answers'] ?: '[]', true) ?: [];
        $out['result'] = [
            'grid' => array_map(fn($a) => !empty($a['correct']), $answers),
            'correctCount' => (int) $attempt['correct_count'],
            'earned' => (int) $attempt['earned'],
            'completedAt' => (int) $attempt['completed_at']
        ];
        return $out;
    }
    $qids = json_decode($attempt['qids'], true) ?: [];
    $idx = max(0, min(DAILY_QUESTIONS - 1, (int) $attempt['current_index']));
    $qid = (int) ($qids[$idx] ?? 0);
    if (!$qid) {
        $out['status'] = 'completed';
        return $out;
    }
    $st = $pdo->prepare('SELECT id,category,event_tag,question,options,answer,image_url FROM trivia_questions WHERE id=?');
    $st->execute([$qid]);
    $q = $st->fetch();
    if (!$q)
        fail('Daily Challenge question unavailable', 503);
    $opts = json_decode($q['options'], true) ?: [];
    $started = (int) $attempt['cur_started'];
    $out['question'] = [
        'index' => $idx,
        'category' => $q['category'],
        'eventTag' => (string) ($q['event_tag'] ?? ''),
        'text' => $q['question'],
        'imageUrl' => (string) ($q['image_url'] ?? ''),
        'options' => array_map(fn($t) => ['text' => $t, 'removed' => false], $opts),
        'secondsLeft' => $started > 0 ? max(0, QUESTION_SECONDS - (time() - $started)) : QUESTION_SECONDS
    ];
    return $out;
}

function daily_streak_update($pdo, $uid)
{
    $s = $pdo->prepare('SELECT daily_last_completed,daily_streak,daily_best_streak FROM trivia_users WHERE id=?');
    $s->execute([$uid]);
    $u = $s->fetch();
    if (!$u)
        return;
    $today = date('Y-m-d');
    $yesterday = date('Y-m-d', strtotime('-1 day'));
    if (($u['daily_last_completed'] ?? '') === $today)
        return;
    $streak = (($u['daily_last_completed'] ?? '') === $yesterday) ? ((int) $u['daily_streak'] + 1) : 1;
    $best = max((int) ($u['daily_best_streak'] ?? 0), $streak);
    $pdo->prepare('UPDATE trivia_users SET daily_streak=?, daily_best_streak=?, daily_last_completed=? WHERE id=?')->execute([$streak, $best, $today, $uid]);
}

if ($action === 'nudge_player') {
    $b = body();
    $targetId = trim((string) ($b['targetId'] ?? $b['userId'] ?? ''));
    if ($targetId === '')
        fail('Missing player');
    if ($targetId === $uid)
        fail("You can't nudge yourself!");
    $st = $pdo->prepare('SELECT id, name, last_seen FROM trivia_users WHERE id=?');
    $st->execute([$targetId]);
    $target = $st->fetch();
    if (!$target)
        fail('Player not found', 404);
    if (user_is_online((int) ($target['last_seen'] ?? 0))) {
        fail("They're online right now — challenge them to a live duel instead!", 409);
    }
    $now = time();
    $rem = nudge_cooldown_remaining($pdo, $uid, $targetId);
    if ($rem > 0) {
        $hrs = intdiv($rem, 3600);
        $mins = max(1, intdiv($rem % 3600, 60));
        $wait = $hrs > 0 ? "{$hrs}h {$mins}m" : "{$mins}m";
        out(['error' => "Already nudged recently. Try again in {$wait}.", 'cooldownSec' => $rem], 429);
    }
    $isAdminSender = is_admin_email($user['email'] ?? '');
    if (!$isAdminSender) {
        $glob = $pdo->prepare('SELECT MAX(created_at) AS last_at FROM player_nudges WHERE target_id=?');
        $glob->execute([$targetId]);
        $lastGlob = (int) ($glob->fetch()['last_at'] ?? 0);
        if ($lastGlob > 0 && ($now - $lastGlob) < NUDGE_TARGET_GLOBAL_COOLDOWN_SEC) {
            fail('Someone just nudged them recently — give them a bit to hop back in!', 429);
        }
    }
    $pdo->prepare('INSERT INTO player_nudges (sender_id, target_id, created_at) VALUES (?,?,?)')->execute([$uid, $targetId, $now]);
    $asAdmin = $isAdminSender && !empty($b['asAdmin']);
    if ($asAdmin) {
        $title = '👋 3VIA-GO misses you!';
        $msg = 'Hop back into 3VIA-GO — your daily bonus & fresh trivia questions are waiting! 🔥';
    } else {
        $senderShort = short_player_name($user['name'] ?? 'A player');
        $variants = [
            ["👋 {$senderShort} nudged you!", 'Hop back into 3VIA-GO — the leaderboard is heating up and fresh points are waiting! 🔥'],
            ["👋 {$senderShort} is calling you back!", "Don't lose your spot on 3VIA-GO! Come answer a few questions & stack points."],
            ["⚡ {$senderShort} nudged you on 3VIA-GO!", "Come back and play — your leaderboard rank won't defend itself! 🏆"],
        ];
        [$title, $msg] = $variants[$now % count($variants)];
    }
    $pushed = send_push_alert($pdo, $targetId, $title, $msg, $dataDir, false, 'nudge');
    out(['ok' => true, 'pushed' => (bool) $pushed, 'cooldownSec' => NUDGE_PAIR_COOLDOWN_SEC]);
}

if ($action === 'push_subscribe') {
    $b = body();
    $ep = trim((string) ($b['endpoint'] ?? ''));
    $p256 = trim((string) ($b['keys']['p256dh'] ?? ''));
    $auth = trim((string) ($b['keys']['auth'] ?? ''));
    if ($ep === '')
        fail('Missing push endpoint');
    $pdo->prepare('INSERT INTO push_subscriptions (user_id,endpoint,p256dh,auth,created_at) VALUES (?,?,?,?,?)
        ON CONFLICT(endpoint) DO UPDATE SET user_id=excluded.user_id, p256dh=excluded.p256dh, auth=excluded.auth')
        ->execute([$uid, $ep, $p256, $auth, time()]);
    $pdo->prepare('UPDATE trivia_users SET notify_opt_in=1 WHERE id=?')->execute([$uid]);
    out(['ok' => true]);
}

if ($action === 'heartbeat') {
    $sec = max(5, min(90, (int) (body()['seconds'] ?? 60)));
    $today = date('Y-m-d');
    $pdo->prepare('INSERT INTO user_daily_time (user_id,day,seconds) VALUES (?,?,?) ON CONFLICT(user_id,day) DO UPDATE SET seconds=seconds+excluded.seconds')->execute([$uid, $today, $sec]);
    $pdo->prepare('UPDATE trivia_users SET total_seconds=COALESCE(total_seconds,0)+? WHERE id=?')->execute([$sec, $uid]);
    out(['ok' => true]);
}

if ($action === 'set_notify') {
    $on = !empty(body()['enabled']) ? 1 : 0;
    $pdo->prepare('UPDATE trivia_users SET notify_opt_in=? WHERE id=?')->execute([$on, $uid]);
    if (!$on) {
        $pdo->prepare('DELETE FROM push_subscriptions WHERE user_id=?')->execute([$uid]);
        $pdo->prepare("DELETE FROM rank_alerts WHERE user_id=? AND read_at=0 AND kind IN ('hearts','rank','friend_help')")->execute([$uid]);
    }
    out(['user' => public_user($pdo, reload_user($pdo, $uid))]);
}

if ($action === 'refill_hearts') {
    $method = body()['method'] ?? 'coins';
    $hs = sync_hearts($pdo, $user);
    if ($hs['hearts'] >= MAX_HEARTS)
        out(['user' => public_user($pdo, $user), 'alreadyFull' => true]);
    if ($method === 'share') {
        $today = date('Y-m-d');
        if (($user['last_heart_share_day'] ?? '') === $today)
            fail('Share refill already used today', 409);
        $newH = min(MAX_HEARTS, $hs['hearts'] + 2);
        $now = time();
        $pdo->prepare('UPDATE trivia_users SET hearts=?, hearts_updated_at=?, hearts_full_at=?, last_heart_share_day=? WHERE id=?')
            ->execute([$newH, $newH >= MAX_HEARTS ? 0 : $now, $newH >= MAX_HEARTS ? $now : 0, $today, $uid]);
        if ($newH >= MAX_HEARTS) {
            try {
                maybe_send_hearts_full_push($pdo, $uid, $dataDir, true);
            } catch (Throwable $e) { /* refill already succeeded */
            }
        }
        out(['ok' => true, 'added' => $newH - $hs['hearts'], 'user' => public_user($pdo, reload_user($pdo, $uid))]);
    } else {
        if (balance($pdo, $uid) < COST_REFILL_HEARTS)
            fail('Not enough coins (need ' . COST_REFILL_HEARTS . ')', 402);
        credit($pdo, $uid, -COST_REFILL_HEARTS, 'refill_hearts');
        $now = time();
        $pdo->prepare('UPDATE trivia_users SET hearts=?, hearts_updated_at=0, hearts_full_at=? WHERE id=?')->execute([MAX_HEARTS, $now, $uid]);
        try {
            maybe_send_hearts_full_push($pdo, $uid, $dataDir, true);
        } catch (Throwable $e) { /* refill already succeeded */
        }
        out(['ok' => true, 'user' => public_user($pdo, reload_user($pdo, $uid))]);
    }
}

if ($action === 'claim_milestone_share') {
    $today = date('Y-m-d');
    if (($user['last_share_bonus_day'] ?? '') === $today)
        out(['alreadyClaimed' => true, 'user' => public_user($pdo, $user)]);
    $pdo->prepare('UPDATE trivia_users SET free_lifelines=free_lifelines+1, last_share_bonus_day=? WHERE id=?')->execute([$today, $uid]);
    out(['granted' => true, 'user' => public_user($pdo, reload_user($pdo, $uid))]);
}

if ($action === 'ack_paid_alert') {
    $id = (int) (body()['id'] ?? 0);
    if ($id > 0)
        $pdo->prepare('UPDATE airtime_requests SET notified=1 WHERE id=? AND user_id=?')->execute([$id, $uid]);
    out(['user' => public_user($pdo, reload_user($pdo, $uid))]);
}

if ($action === 'notifications') {
    $st = $pdo->prepare("SELECT f.id AS request_id, f.created_at AS requested_at, u.*
        FROM trivia_friendships f
        JOIN trivia_users u ON u.id = CASE WHEN f.user_a=? THEN f.user_b ELSE f.user_a END
        WHERE (f.user_a=? OR f.user_b=?) AND f.status='pending' AND f.requested_by<>?
        ORDER BY f.id DESC LIMIT 6");
    $st->execute([$uid, $uid, $uid, $uid]);
    $requests = array_map(fn($r) => ['requestId' => (int) $r['request_id'], 'user' => friend_user_payload($r), 'createdAt' => (int) $r['requested_at']], $st->fetchAll());

    $weekly = weekly_prize_payload($pdo, $uid);
    $weeklyItem = null;
    if (!empty($weekly['eligible']) && ($weekly['status'] ?? '') !== 'paid') {
        $weeklyItem = $weekly + ['needsAction' => in_array($weekly['status'] ?? '', ['unclaimed', 'rejected'], true)];
    }

    $st = $pdo->prepare("SELECT id, naira, network, created_at, kind, week_start, week_rank FROM airtime_requests
        WHERE user_id=? AND status='paid' AND COALESCE(notified,0)=0 ORDER BY id DESC LIMIT 5");
    $st->execute([$uid]);
    $paid = $st->fetchAll();

    $st = $pdo->prepare("SELECT id, kind, title, body, sent_at FROM rank_alerts
        WHERE user_id=? AND read_at=0 AND kind NOT IN ('friend_request','friend_help','chat')
        ORDER BY id DESC LIMIT 8");
    $st->execute([$uid]);
    $alerts = $st->fetchAll();

    $chatMsgs = [];
    try {
        $mSt = $pdo->prepare("SELECT m.id, m.sender_id, m.body, COALESCE(m.is_admin,0) AS is_admin, m.created_at, u.name, u.avatar, u.last_seen
            FROM friend_messages m
            JOIN trivia_users u ON u.id=m.sender_id
            WHERE m.recipient_id=? AND m.read_at=0
            ORDER BY m.id DESC LIMIT 8");
        $mSt->execute([$uid]);
        $seenSenders = [];
        foreach ($mSt->fetchAll() as $mr) {
            $sid = (string) $mr['sender_id'];
            if (isset($seenSenders[$sid]))
                continue; // show latest unread per friend
            $seenSenders[$sid] = true;
            $isAdm = (int) ($mr['is_admin'] ?? 0) === 1;
            $chatMsgs[] = [
                'id' => (int) $mr['id'],
                'senderId' => $sid,
                'senderName' => $isAdm ? '3VIA-GO Admin' : short_player_name($mr['name'] ?? 'Friend'),
                'senderAvatar' => (string) ($mr['avatar'] ?? ''),
                'senderOnline' => user_is_online((int) ($mr['last_seen'] ?? 0)),
                'isAdmin' => $isAdm,
                'body' => (string) $mr['body'],
                'createdAt' => (int) $mr['created_at'],
            ];
        }
    } catch (Throwable $e) { /* best-effort */
    }

    out([
        'requests' => $requests,
        'friendRequestsTotal' => friend_request_count($pdo, $uid),
        'duels' => duel_notifications_payload($pdo, $uid),
        'weekly' => $weeklyItem,
        'paid' => $paid,
        'alerts' => $alerts,
        'messages' => $chatMsgs,
    ]);
}

if ($action === 'set_preferences') {
    $b = body();
    $fields = [];
    $vals = [];
    if (isset($b['countryCode'])) {
        $cc = strtoupper(trim((string) $b['countryCode']));
        if (!preg_match('/^[A-Z]{2}$/', $cc))
            fail('Pick a valid country');
        $fields[] = 'country_code=?';
        $vals[] = $cc;
    }
    if (isset($b['favCategories']) && is_array($b['favCategories'])) {
        $favs = array_values(array_unique(array_intersect($b['favCategories'], CATEGORIES)));
        $fields[] = 'fav_categories=?';
        $vals[] = json_encode($favs);
    }
    if (array_key_exists('onboarded', $b)) {
        $fields[] = 'onboarded=?';
        $vals[] = !empty($b['onboarded']) ? 1 : 0;
    }
    if ($fields) {
        $vals[] = $uid;
        $pdo->prepare('UPDATE trivia_users SET ' . implode(',', $fields) . ' WHERE id=?')->execute($vals);
    }
    $freshUser = reload_user($pdo, $uid);
    $newCc = user_country_code($freshUser);
    if ($newCc !== 'NG') {
        try {
            ensure_country_questions($pdo, $cfg, $newCc);
        } catch (Throwable $e) { /* best effort */
        }
    }
    out(['user' => public_user($pdo, $freshUser)]);
}

if ($action === 'announcements') {
    $st = $pdo->prepare("SELECT a.id, a.title, a.body, a.tone, a.display_mode, a.created_at
        FROM trivia_announcements a
        LEFT JOIN trivia_announcement_dismissals d ON d.announcement_id=a.id AND d.user_id=?
        WHERE a.is_visible=1 AND d.announcement_id IS NULL
        ORDER BY a.created_at DESC, a.id DESC
        LIMIT 10");
    $st->execute([$uid]);
    $rows = array_map(fn($r) => [
        'id' => (int) $r['id'],
        'title' => (string) $r['title'],
        'body' => (string) $r['body'],
        'tone' => (string) ($r['tone'] ?: 'aurora'),
        'displayMode' => (($r['display_mode'] ?? 'modal') === 'banner') ? 'banner' : 'modal',
        'createdAt' => (int) $r['created_at'],
    ], $st->fetchAll());
    out(['announcements' => $rows]);
}

if ($action === 'dismiss_announcement') {
    $id = (int) (body()['id'] ?? 0);
    if ($id <= 0)
        fail('Bad announcement id');
    $pdo->prepare('INSERT OR REPLACE INTO trivia_announcement_dismissals (user_id, announcement_id, dismissed_at) VALUES (?,?,?)')
        ->execute([$uid, $id, time()]);
    out(['ok' => true]);
}

if ($action === 'notifications_clear') {
    $pdo->prepare('DELETE FROM rank_alerts WHERE user_id=?')->execute([$uid]);
    $pdo->prepare("UPDATE airtime_requests SET notified=1 WHERE user_id=? AND status='paid' AND notified=0")->execute([$uid]);
    // Also clear any stale legacy async duel notifications so they never stay stuck
    $pdo->prepare("UPDATE trivia_challenges SET settled_at=1 WHERE target_id<>'' AND (creator_id=? OR target_id=?) AND (settled_at=0 OR settled_at>1)")
        ->execute([$uid, $uid]);
    out(['ok' => true]);
}

if ($action === 'notifications_read') {
    $ids = body()['ids'] ?? [];
    if (!is_array($ids))
        fail('Bad notification ids');
    $ids = array_values(array_unique(array_filter(array_map('intval', $ids), fn($id) => $id > 0)));
    $updated = 0;
    if ($ids) {
        $placeholders = implode(',', array_fill(0, count($ids), '?'));
        $st = $pdo->prepare("UPDATE rank_alerts SET read_at=? WHERE user_id=? AND read_at=0 AND id IN ($placeholders)");
        $st->execute(array_merge([time(), $uid], $ids));
        $updated = $st->rowCount();
    }
    out(['ok' => true, 'updated' => $updated]);
}

if ($action === 'my_rewards') {
    $st = $pdo->prepare('SELECT id, phone, network, coins, naira, status, created_at, kind, week_start, week_rank FROM airtime_requests WHERE user_id=? ORDER BY created_at DESC LIMIT 30');
    $st->execute([$uid]);
    out(['rewards' => $st->fetchAll()]);
}

if ($action === 'submit_feedback') {
    $b = body();
    $cat = trim((string) ($b['category'] ?? 'Suggestion'));
    if (!in_array($cat, ['Suggestion', 'Commendation', 'Complaint', 'Enquiry', 'Rating'], true))
        $cat = 'Suggestion';
    $rating = max(0, min(5, (int) ($b['rating'] ?? 0)));
    $msg = trim((string) ($b['message'] ?? ''));
    if ($rating === 0 && strlen($msg) < 3)
        fail('Please select a star rating or write a short message');
    if (strlen($msg) > 1000)
        $msg = substr($msg, 0, 1000);
    if ($rating > 0)
        $pdo->prepare('UPDATE trivia_users SET app_rating=? WHERE id=?')->execute([$rating, $uid]);
    $pdo->prepare('INSERT INTO trivia_feedback (user_id,category,message,rating,created_at) VALUES (?,?,?,?,?)')->execute([$uid, $cat, $msg ?: ($rating . '-star rating'), $rating, time()]);
    out(['ok' => true, 'user' => public_user($pdo, reload_user($pdo, $uid))]);
}

if ($action === 'report_question') {
    $b = body();
    $qid = (int) ($b['qid'] ?? 0);
    $reason = trim(substr((string) ($b['reason'] ?? 'Incorrect or unclear'), 0, 200));
    if ($qid <= 0)
        fail('Missing question id');
    $ex = $pdo->prepare("SELECT 1 FROM question_reports WHERE user_id=? AND qid=? AND status='open'");
    $ex->execute([$uid, $qid]);
    if (!$ex->fetch()) {
        $pdo->prepare('INSERT INTO question_reports (user_id,qid,reason,created_at) VALUES (?,?,?,?)')->execute([$uid, $qid, $reason ?: 'Incorrect answer', time()]);
    }
    out(['ok' => true]);
}

if ($action === 'set_state') {
    $st = trim((string) (body()['state'] ?? ''));
    if ($st !== '' && !in_array($st, NG_STATES, true))
        fail('Invalid state');
    $pdo->prepare('UPDATE trivia_users SET state=? WHERE id=?')->execute([$st, $uid]);
    out(['user' => public_user($pdo, reload_user($pdo, $uid))]);
}

// ---------- Head-to-head Friend Challenges ----------
function duel_level_difficulty($level)
{
    $level = max(1, min(15, (int) $level));
    return max(1, min(4, (int) ceil($level / 3) - 1));
}
function duel_question_ids($pdo, $category, $difficulty, $userCountry = 'NG')
{
    $ids = [];
    $seen = [];
    $cc = strtoupper(trim((string) $userCountry)) ?: 'NG';
    $cSql = $cc === 'NG'
        ? " AND (country_code IS NULL OR country_code='' OR country_code='NG')"
        : " AND " . NG_ONLY_NOT_IN_SQL . " AND (country_code IS NULL OR country_code='' OR country_code=?)";
    $cParams = $cc === 'NG' ? [] : [$cc];
    $add = function ($rows) use (&$ids, &$seen) {
        foreach ($rows as $r) {
            $id = (int) $r['id'];
            if (!isset($seen[$id])) {
                $seen[$id] = true;
                $ids[] = $id;
            }
            if (count($ids) >= CHALLENGE_QUESTIONS)
                return;
        }
    };
    $near = array_values(array_unique(array_filter(
        [(int) $difficulty, (int) $difficulty - 1, (int) $difficulty + 1, 1, 2, 3, 4],
        fn($d) => $d >= 1 && $d <= 4
    )));
    $in = implode(',', $near);
    $st = $pdo->prepare("SELECT id FROM trivia_questions WHERE category=? AND difficulty IN ($in) $cSql ORDER BY RANDOM() LIMIT " . CHALLENGE_QUESTIONS);
    $st->execute(array_merge([$category], $cParams));
    $add($st->fetchAll());
    if (count($ids) < CHALLENGE_QUESTIONS) {
        $st = $pdo->prepare("SELECT id FROM trivia_questions WHERE difficulty IN ($in) $cSql ORDER BY RANDOM() LIMIT " . CHALLENGE_QUESTIONS);
        $st->execute($cParams);
        $add($st->fetchAll());
    }
    if (count($ids) < CHALLENGE_QUESTIONS) {
        $st = $pdo->prepare("SELECT id FROM trivia_questions WHERE 1=1 $cSql ORDER BY RANDOM() LIMIT " . CHALLENGE_QUESTIONS);
        $st->execute($cParams);
        $add($st->fetchAll());
    }
    return array_slice($ids, 0, CHALLENGE_QUESTIONS);
}
function challenge_claim_row($pdo, $code)
{
    $st = $pdo->prepare("SELECT id, phone, network, naira, status, created_at FROM airtime_requests WHERE kind='duel' AND challenge_code=? ORDER BY id DESC LIMIT 1");
    $st->execute([$code]);
    $row = $st->fetch();
    if (!$row)
        return null;
    return [
        'id' => (int) $row['id'],
        'phone' => (string) $row['phone'],
        'network' => (string) $row['network'],
        'naira' => (int) $row['naira'],
        'status' => (string) $row['status'],
        'createdAt' => (int) $row['created_at'],
    ];
}
function duel_notifications_payload($pdo, $uid, $limit = 5)
{
    $limit = max(1, min(10, (int) $limit));
    $now = time();
    $st = $pdo->prepare("SELECT c.*, cu.name AS creator_name, cu.avatar AS creator_avatar, tu.name AS target_name, tu.avatar AS target_avatar,
            mine.score AS my_score, mine.status AS my_status, opp.score AS opp_score, opp.status AS opp_status
        FROM trivia_challenges c
        LEFT JOIN trivia_users cu ON cu.id=c.creator_id
        LEFT JOIN trivia_users tu ON tu.id=c.target_id
        LEFT JOIN challenge_attempts mine ON mine.code=c.code AND mine.user_id=?
        LEFT JOIN challenge_attempts opp ON opp.code=c.code AND opp.user_id<>?
        WHERE c.target_id<>'' AND (c.creator_id=? OR c.target_id=?)
          AND c.created_at>=?
          AND (c.settled_at=0 OR c.settled_at>=?)
        ORDER BY c.created_at DESC LIMIT $limit");
    $st->execute([$uid, $uid, $uid, $uid, $now - 86400, $now - 86400]);
    $out = [];
    foreach ($st->fetchAll() as $c) {
        $isTarget = (string) $c['target_id'] === (string) $uid;
        $settled = (int) $c['settled_at'] > 0;
        $myCompleted = ($c['my_status'] ?? '') === 'completed';
        $oppCompleted = ($c['opp_status'] ?? '') === 'completed';
        $winnerId = (string) ($c['winner_id'] ?? '');
        $claim = challenge_claim_row($pdo, (string) $c['code']);
        $status = '';
        if ($settled) {
            if ($winnerId === (string) $uid) {
                if ($claim && in_array($claim['status'], ['pending', 'paid'], true))
                    continue;
                $status = 'won';
            } elseif ($winnerId === '') {
                if ((int) $c['settled_at'] < $now - 86400)
                    continue;
                $status = 'draw';
            } else {
                if ((int) $c['settled_at'] < $now - 86400)
                    continue;
                $status = 'lost';
            }
        } elseif ($isTarget && !$myCompleted) {
            $status = 'invite';
        } elseif ($myCompleted && !$oppCompleted) {
            $status = 'waiting';
        } else {
            continue;
        }
        $opponentName = $isTarget ? ($c['creator_name'] ?: 'A player') : ($c['target_name'] ?: 'A player');
        $out[] = [
            'code' => (string) $c['code'],
            'status' => $status,
            'opponentId' => $isTarget ? (string) $c['creator_id'] : (string) $c['target_id'],
            'opponentName' => short_player_name($opponentName),
            'opponentAvatar' => $isTarget ? (string) ($c['creator_avatar'] ?? '') : (string) ($c['target_avatar'] ?? ''),
            'category' => (string) $c['category'],
            'level' => (int) $c['level'],
            'prizeNaira' => (int) $c['prize_naira'],
            'createdAt' => (int) $c['created_at'],
            'myScore' => (int) ($c['my_score'] ?? 0),
            'opponentScore' => (int) ($c['opp_score'] ?? 0),
            'winnerId' => $winnerId,
            'canClaim' => $status === 'won' && (!$claim || $claim['status'] === 'rejected'),
            'claimStatus' => $claim['status'] ?? '',
        ];
    }
    return $out;
}
function challenge_settle($pdo, $ch, $dataDir)
{
    if (empty($ch['target_id']) || (int) ($ch['settled_at'] ?? 0) > 0)
        return;
    $code = (string) $ch['code'];
    $creatorId = (string) $ch['creator_id'];
    $targetId = (string) $ch['target_id'];
    $st = $pdo->prepare('SELECT user_id, score, status FROM challenge_attempts WHERE code=? AND user_id IN (?,?)');
    $st->execute([$code, $creatorId, $targetId]);
    $by = [];
    foreach ($st->fetchAll() as $row)
        $by[(string) $row['user_id']] = $row;
    $creator = $by[$creatorId] ?? null;
    $target = $by[$targetId] ?? null;
    if (!$creator || !$target || $creator['status'] !== 'completed' || $target['status'] !== 'completed')
        return;
    $creatorScore = (int) $creator['score'];
    $targetScore = (int) $target['score'];
    $winner = $creatorScore > $targetScore ? $creatorId : ($targetScore > $creatorScore ? $targetId : '');
    $now = time();
    $upd = $pdo->prepare('UPDATE trivia_challenges SET winner_id=?, settled_at=? WHERE code=? AND settled_at=0');
    $upd->execute([$winner, $now, $code]);
    if ($upd->rowCount() !== 1)
        return;

    $ns = $pdo->prepare('SELECT id, name FROM trivia_users WHERE id IN (?,?)');
    $ns->execute([$creatorId, $targetId]);
    $names = [];
    foreach ($ns->fetchAll() as $row)
        $names[(string) $row['id']] = (string) ($row['name'] ?: 'Player');
    $messages = [];
    if ($winner === '') {
        $messages[$creatorId] = ['🤝 Duel ended in a draw', 'No airtime was awarded. Rematch anytime.'];
        $messages[$targetId] = ['🤝 Duel ended in a draw', 'No airtime was awarded. Rematch anytime.'];
    } else {
        $loserId = $winner === $creatorId ? $targetId : $creatorId;
        $winnerName = $names[$winner] ?? 'Player';
        $messages[$winner] = ['🏆 You won your 3VIA-GO duel!', 'Claim your ₦' . DUEL_PRIZE_NAIRA . ' airtime in 3VIA-GO.'];
        $messages[$loserId] = ['⚔️ Duel complete', $winnerName . ' won the ₦' . DUEL_PRIZE_NAIRA . ' airtime duel.'];
    }
    foreach ($messages as $recipient => $msg) {
        if (!$recipient)
            continue;
        try {
            deliver_push_alert($pdo, $recipient, $msg[0], $msg[1], $dataDir, false);
        } catch (Throwable $e) { /* best effort */
        }
    }
}
function challenge_view($pdo, $code, $uid, $dataDir = null)
{
    $cs = $pdo->prepare('SELECT c.*, u.name AS creator_name, u.avatar AS creator_avatar, t.name AS target_name, t.avatar AS target_avatar
        FROM trivia_challenges c
        LEFT JOIN trivia_users u ON u.id=c.creator_id
        LEFT JOIN trivia_users t ON t.id=c.target_id
        WHERE c.code=?');
    $cs->execute([$code]);
    $ch = $cs->fetch();
    if (!$ch)
        fail('Challenge not found', 404);
    if (!empty($ch['target_id'])) {
        challenge_settle($pdo, $ch, $dataDir);
        $cs->execute([$code]);
        $ch = $cs->fetch();
    }
    $at = $pdo->prepare('SELECT * FROM challenge_attempts WHERE code=? AND user_id=?');
    $at->execute([$code, $uid]);
    $mine = $at->fetch();
    $opps = $pdo->prepare('SELECT a.user_id, u.name, u.avatar, u.last_seen, a.score, a.status, a.answers FROM challenge_attempts a LEFT JOIN trivia_users u ON u.id=a.user_id WHERE a.code=? ORDER BY a.score DESC, a.completed_at ASC');
    $opps->execute([$code]);
    $players = $opps->fetchAll();
    $friendStatus = friend_status_map($pdo, $uid);
    $qids = json_decode($ch['qids'], true) ?: [];
    $out = [
        'code' => $code,
        'creatorName' => $ch['creator_name'] ?: 'A friend',
        'total' => count($qids),
        'seconds' => QUESTION_SECONDS,
        'players' => array_map(fn($p) => ['id' => $p['user_id'], 'name' => $p['name'], 'avatar' => $p['avatar'], 'online' => user_is_online((int) ($p['last_seen'] ?? 0)), 'score' => (int) $p['score'], 'status' => $p['status'], 'isMe' => $p['user_id'] === $uid, 'friendStatus' => $p['user_id'] === $uid ? 'self' : ($friendStatus[(string) $p['user_id']] ?? 'none')], $players)
    ];
    if (!empty($ch['target_id'])) {
        $creatorId = (string) $ch['creator_id'];
        $targetId = (string) $ch['target_id'];
        $byId = [];
        foreach ($players as $p)
            $byId[(string) $p['user_id']] = $p;
        $creatorAttempt = $byId[$creatorId] ?? null;
        $targetAttempt = $byId[$targetId] ?? null;
        $bothCompleted = $creatorAttempt && $targetAttempt && $creatorAttempt['status'] === 'completed' && $targetAttempt['status'] === 'completed';
        $winnerId = (string) ($ch['winner_id'] ?? '');
        $settled = (int) ($ch['settled_at'] ?? 0) > 0;
        $claim = challenge_claim_row($pdo, $code);
        $isCreator = (string) $uid === $creatorId;
        $isTarget = (string) $uid === $targetId;
        $opponentName = $isCreator ? ($ch['target_name'] ?: 'Player') : ($ch['creator_name'] ?: 'A friend');
        $out['duel'] = [
            'creatorId' => $creatorId,
            'creatorName' => short_player_name($ch['creator_name'] ?: 'A friend'),
            'targetId' => $targetId,
            'targetName' => short_player_name($ch['target_name'] ?: 'Player'),
            'opponentId' => $isCreator ? $targetId : $creatorId,
            'opponentName' => short_player_name($opponentName),
            'category' => (string) $ch['category'],
            'level' => (int) $ch['level'],
            'difficulty' => (int) $ch['difficulty'],
            'prizeNaira' => (int) $ch['prize_naira'],
            'settled' => $settled,
            'bothCompleted' => (bool) $bothCompleted,
            'winnerId' => $winnerId,
            'winnerName' => $winnerId !== '' && isset($byId[$winnerId]) ? short_player_name($byId[$winnerId]['name'] ?: 'Player') : '',
            'tie' => $settled && $winnerId === '',
            'canClaim' => $settled && $winnerId === (string) $uid && (!$claim || $claim['status'] === 'rejected'),
            'claim' => $claim,
        ];
    }
    if ($mine) {
        $out['status'] = $mine['status'];
        $out['score'] = (int) $mine['score'];
        $out['answers'] = json_decode($mine['answers'] ?: '[]', true) ?: [];
        if ($mine['status'] === 'in_progress') {
            $idx = (int) $mine['current_index'];
            if (isset($qids[$idx])) {
                $qs = $pdo->prepare('SELECT id,category,question,options,image_url FROM trivia_questions WHERE id=?');
                $qs->execute([$qids[$idx]]);
                $q = $qs->fetch();
                if ($q) {
                    $opts = json_decode($q['options'], true) ?: [];
                    $started = (int) $mine['cur_started'];
                    $out['question'] = [
                        'id' => (int) $q['id'],
                        'index' => $idx,
                        'category' => $q['category'],
                        'text' => $q['question'],
                        'imageUrl' => (string) ($q['image_url'] ?? ''),
                        'options' => array_map(fn($t) => ['text' => $t, 'removed' => false], $opts),
                        'secondsLeft' => $started > 0 ? max(0, QUESTION_SECONDS - (time() - $started)) : QUESTION_SECONDS
                    ];
                }
            }
        }
    }
    return $out;
}

const LIVE_DUEL_PRIZE_COINS = 200;
const LIVE_DUEL_ROUND_SEC = 20;
const LIVE_DUEL_REVEAL_SEC = 3;
const LIVE_DUEL_INVITE_TTL = 120;
const LIVE_DUEL_RANDOM_BOT_SEC = 60;

function random_duel_persona()
{
    $maleNames = ['Chinedu O.', 'Tobi A.', 'Ibrahim S.', 'Emeka N.', 'Femi B.', 'Kelechi U.', 'Sadiq M.', 'Babatunde K.', 'Obinna E.', 'Yusuf D.', 'Damilola O.', 'Uche C.', 'Gbenga A.', 'Musa B.', 'Chidi K.', 'Segun T.', 'Nnamdi I.', 'Abdul R.'];
    $femaleNames = ['Amaka C.', 'Zainab M.', 'Funke A.', 'Ngozi E.', 'Aisha B.', 'Titi O.', 'Chidinma K.', 'Hauwa S.', 'Bukola F.', 'Ifeoma N.', 'Sade L.', 'Kemi D.', 'Adaeze O.', 'Fatima U.', 'Lola B.', 'Nneka I.', 'Mariam A.', 'Ejiro E.'];
    $states = ['Lagos', 'FCT Abuja', 'Rivers', 'Oyo', 'Kano', 'Enugu', 'Delta', 'Ogun', 'Kaduna', 'Anambra', 'Edo', 'Akwa Ibom', 'Ondo', 'Osun', 'Plateau', 'Cross River', 'Imo', 'Kwara', 'Abia', 'Benue'];
    $isFemale = random_int(0, 1) === 1;
    $avatar = $isFemale ? ('/trivia-media/avatars/f' . random_int(1, 7) . '.webp') : ('/trivia-media/avatars/m' . random_int(1, 6) . '.webp');
    $name = $isFemale ? $femaleNames[array_rand($femaleNames)] : $maleNames[array_rand($maleNames)];
    $state = $states[array_rand($states)];
    return ['name' => $name, 'avatar' => $avatar, 'state' => $state];
}

function live_duel_sync($pdo, $code)
{
    $st = $pdo->prepare('SELECT * FROM live_duels WHERE code=?');
    $st->execute([$code]);
    $d = $st->fetch();
    if (!$d)
        return null;
    $now = time();

    if ($d['status'] === 'pending') {
        $age = $now - (int) $d['created_at'];
        $ttl = (int) ($d['is_random'] ?? 0) === 1 ? LIVE_DUEL_RANDOM_BOT_SEC : LIVE_DUEL_INVITE_TTL;
        if ($age >= $ttl) {
            $pdo->prepare("UPDATE live_duels SET status='expired' WHERE code=? AND status='pending'")->execute([$code]);
            $d['status'] = 'expired';
            return $d;
        }
        return $d;
    }

    if ($d['status'] !== 'active')
        return $d;

    $qids = json_decode((string) $d['qids'], true) ?: [];
    $orders = json_decode((string) $d['option_orders'], true) ?: [];
    $total = count($qids);
    $rIdx = (int) $d['round_index'];
    $rStart = (int) $d['round_started_at'];
    $revealUntil = (int) $d['reveal_until'];
    $cAns = json_decode((string) $d['creator_answers'], true) ?: [];
    $tAns = json_decode((string) $d['target_answers'], true) ?: [];

    // Still in pre-battle 3-2-1 countdown?
    if ($rStart > $now)
        return $d;

    // Simulated opponent answers naturally after 3-9s when bot_mode=1
    if ((int) ($d['bot_mode'] ?? 0) === 1 && $revealUntil === 0 && !isset($tAns[(string) $rIdx]) && isset($qids[$rIdx])) {
        $botDelay = 3 + (abs(crc32($code . '_d_' . $rIdx)) % 7);
        if ($now >= $rStart + $botDelay) {
            $qs = $pdo->prepare('SELECT answer FROM trivia_questions WHERE id=?');
            $qs->execute([$qids[$rIdx]]);
            $qRow = $qs->fetch();
            $ord = $orders[$rIdx] ?? [0, 1, 2, 3];
            $mappedCorrect = 0;
            if ($qRow) {
                foreach ($ord as $pos => $origIdx) {
                    if ((int) $origIdx === (int) $qRow['answer']) {
                        $mappedCorrect = $pos;
                        break;
                    }
                }
            }
            $botCorrect = (abs(crc32($code . '_a_' . $rIdx)) % 100) < 70;
            if ($botCorrect) {
                $botChoice = $mappedCorrect;
            } else {
                $wrongs = array_values(array_diff([0, 1, 2, 3], [$mappedCorrect]));
                $botChoice = $wrongs[abs(crc32($code . '_w_' . $rIdx)) % count($wrongs)];
            }
            $tAns[(string) $rIdx] = ['choice' => $botChoice, 'correct' => $botCorrect, 'at' => $now];
            $tScore = (int) $d['target_score'] + ($botCorrect ? 1 : 0);
            $pdo->prepare('UPDATE live_duels SET target_answers=?, target_score=? WHERE code=? AND round_index=?')
                ->execute([json_encode($tAns), $tScore, $code, $rIdx]);
            $d['target_answers'] = json_encode($tAns);
            $d['target_score'] = $tScore;
        }
    }

    $bothAnswered = isset($cAns[(string) $rIdx]) && isset($tAns[(string) $rIdx]);
    $timedOut = ($now >= $rStart + LIVE_DUEL_ROUND_SEC);

    // Enter 3-second synchronized reveal when BOTH answered OR timer ran out
    if ($revealUntil === 0 && ($bothAnswered || $timedOut)) {
        $revealUntil = $now + LIVE_DUEL_REVEAL_SEC;
        $pdo->prepare('UPDATE live_duels SET reveal_until=? WHERE code=? AND round_index=? AND reveal_until=0')
            ->execute([$revealUntil, $code, $rIdx]);
        $d['reveal_until'] = $revealUntil;
    }

    // Advance to next round (or finish duel) once reveal window finishes
    if ($revealUntil > 0 && $now >= $revealUntil) {
        if ($rIdx + 1 < $total) {
            $nextIdx = $rIdx + 1;
            $pdo->prepare('UPDATE live_duels SET round_index=?, round_started_at=?, reveal_until=0 WHERE code=? AND round_index=?')
                ->execute([$nextIdx, $now, $code, $rIdx]);
            $st->execute([$code]);
            $d = $st->fetch();
        } else {
            $cScore = (int) $d['creator_score'];
            $tScore = (int) $d['target_score'];
            $winnerId = $cScore > $tScore ? (string) $d['creator_id'] : ($tScore > $cScore ? (string) $d['target_id'] : '');
            $upd = $pdo->prepare("UPDATE live_duels SET status='completed', winner_id=?, completed_at=?, settled=1 WHERE code=? AND settled=0");
            $upd->execute([$winnerId, $now, $code]);
            $isBotWin = (int) ($d['bot_mode'] ?? 0) === 1 && $winnerId === (string) $d['target_id'];
            if ($upd->rowCount() > 0 && $winnerId !== '' && !$isBotWin) {
                credit($pdo, $winnerId, (int) $d['prize_coins'], 'duel_win');
            }
            $st->execute([$code]);
            $d = $st->fetch();
        }
    }
    return $d;
}

function live_duel_payload($pdo, $d, $uid)
{
    $now = time();
    $isCreator = (string) $uid === (string) $d['creator_id'];
    $myId = (string) $uid;
    $oppId = $isCreator ? (string) $d['target_id'] : (string) $d['creator_id'];

    $uSt = $pdo->prepare('SELECT id, name, avatar, last_seen FROM trivia_users WHERE id IN (?,?)');
    $uSt->execute([$myId, $oppId]);
    $uMap = [];
    foreach ($uSt->fetchAll() as $row)
        $uMap[(string) $row['id']] = $row;
    $meRow = $uMap[$myId] ?? ['id' => $myId, 'name' => 'You', 'avatar' => '', 'last_seen' => $now];
    $oppRow = $uMap[$oppId] ?? ['id' => $oppId, 'name' => 'Opponent', 'avatar' => '', 'last_seen' => 0];

    $qids = json_decode((string) $d['qids'], true) ?: [];
    $orders = json_decode((string) $d['option_orders'], true) ?: [];
    $rIdx = (int) $d['round_index'];
    $rStart = (int) $d['round_started_at'];
    $revealUntil = (int) $d['reveal_until'];
    $inReveal = $d['status'] === 'active' && $revealUntil > 0;
    $startsIn = $d['status'] === 'active' && $rStart > $now ? ($rStart - $now) : 0;
    $secondsLeft = $d['status'] === 'active' && !$inReveal
        ? ($startsIn > 0 ? LIVE_DUEL_ROUND_SEC : max(0, ($rStart + LIVE_DUEL_ROUND_SEC) - $now))
        : 0;
    $revealLeft = $inReveal ? max(0, $revealUntil - $now) : 0;

    $cAns = json_decode((string) $d['creator_answers'], true) ?: [];
    $tAns = json_decode((string) $d['target_answers'], true) ?: [];
    $myAnsMap = $isCreator ? $cAns : $tAns;
    $oppAnsMap = $isCreator ? $tAns : $cAns;
    $myRound = $myAnsMap[(string) $rIdx] ?? null;
    $oppRound = $oppAnsMap[(string) $rIdx] ?? null;

    $qPayload = null;
    if (($d['status'] === 'active' || $d['status'] === 'completed') && isset($qids[$rIdx])) {
        $qs = $pdo->prepare('SELECT id, category, question, options, answer, explanation, image_url FROM trivia_questions WHERE id=?');
        $qs->execute([$qids[$rIdx]]);
        $qRow = $qs->fetch();
        if ($qRow) {
            $rawOpts = json_decode((string) $qRow['options'], true) ?: [];
            $ord = $orders[$rIdx] ?? [0, 1, 2, 3];
            $orderedOpts = [];
            $mappedCorrect = 0;
            foreach ($ord as $pos => $origIdx) {
                $orderedOpts[] = (string) ($rawOpts[$origIdx] ?? '');
                if ((int) $origIdx === (int) $qRow['answer'])
                    $mappedCorrect = $pos;
            }
            $showAnswer = $inReveal || $d['status'] === 'completed';
            $qPayload = [
                'id' => (int) $qRow['id'],
                'category' => (string) $qRow['category'],
                'text' => (string) $qRow['question'],
                'imageUrl' => (string) ($qRow['image_url'] ?? ''),
                'options' => $orderedOpts,
                'correctIndex' => $showAnswer ? $mappedCorrect : null,
                'explanation' => $showAnswer ? (string) ($qRow['explanation'] ?? '') : '',
            ];
        }
    }

    $showOppDetail = $inReveal || $d['status'] === 'completed';
    $winnerId = (string) ($d['winner_id'] ?? '');
    $isRandom = (int) ($d['is_random'] ?? 0) === 1;
    $maskOpp = $isRandom && $isCreator && !empty($d['persona_name']);
    $maskMe = $isRandom && !$isCreator && !empty($d['persona_name']);
    $meRealFirst = explode(' ', trim((string) ($meRow['name'] ?: 'Admin')))[0] ?: 'Admin';
    $ttl = $isRandom ? LIVE_DUEL_RANDOM_BOT_SEC : LIVE_DUEL_INVITE_TTL;
    $out = [
        'code' => (string) $d['code'],
        'status' => (string) $d['status'],
        'category' => (string) $d['category'],
        'level' => (int) $d['level'],
        'prizeCoins' => (int) $d['prize_coins'],
        'isRandom' => $isRandom,
        'playingAs' => $maskMe ? [
            'name' => (string) $d['persona_name'],
            'avatar' => (string) ($d['persona_avatar'] ?? ''),
            'state' => (string) ($d['persona_state'] ?? ''),
            'realName' => $meRealFirst,
        ] : null,
        'totalRounds' => count($qids),
        'roundIndex' => $rIdx,
        'roundSeconds' => LIVE_DUEL_ROUND_SEC,
        'startsIn' => $startsIn,
        'secondsLeft' => $secondsLeft,
        'inReveal' => $inReveal,
        'revealLeft' => $revealLeft,
        'isCreator' => $isCreator,
        'expiresIn' => $d['status'] === 'pending' ? max(0, ((int) $d['created_at'] + $ttl) - $now) : 0,
        'me' => [
            'id' => $myId,
            'name' => $maskMe ? (string) $d['persona_name'] : short_player_name($meRow['name'] ?: 'You'),
            'avatar' => $maskMe ? (string) ($d['persona_avatar'] ?? '') : (string) ($meRow['avatar'] ?? ''),
            'state' => $maskMe ? (string) ($d['persona_state'] ?? '') : '',
            'score' => $isCreator ? (int) $d['creator_score'] : (int) $d['target_score'],
            'answered' => $myRound !== null,
            'choice' => $myRound !== null ? (int) $myRound['choice'] : null,
            'correct' => $myRound !== null ? (bool) $myRound['correct'] : null,
        ],
        'opponent' => [
            'id' => $maskOpp ? ('match_' . (string) $d['code']) : $oppId,
            'name' => $maskOpp ? (string) $d['persona_name'] : short_player_name($oppRow['name'] ?: 'Opponent'),
            'avatar' => $maskOpp ? (string) ($d['persona_avatar'] ?? '') : (string) ($oppRow['avatar'] ?? ''),
            'state' => $maskOpp ? (string) ($d['persona_state'] ?? '') : '',
            'online' => $maskOpp ? true : user_is_online((int) ($oppRow['last_seen'] ?? 0)),
            'score' => $isCreator ? (int) $d['target_score'] : (int) $d['creator_score'],
            'answered' => $oppRound !== null,
            'choice' => $showOppDetail && $oppRound !== null ? (int) $oppRound['choice'] : null,
            'correct' => $showOppDetail && $oppRound !== null ? (bool) $oppRound['correct'] : null,
        ],
        'question' => $qPayload,
        'winnerId' => $winnerId,
        'isWinner' => $d['status'] === 'completed' && $winnerId === $myId,
        'isTie' => $d['status'] === 'completed' && $winnerId === '',
    ];
    if ($d['status'] === 'completed') {
        $out['user'] = public_user($pdo, reload_user($pdo, $uid));
        $rSt = $pdo->prepare('SELECT id, sender_id, emoji, message, created_at FROM duel_reactions WHERE code=? ORDER BY id ASC LIMIT 12');
        $rSt->execute([(string) $d['code']]);
        $out['reactions'] = array_map(fn($r) => [
            'id' => (int) $r['id'],
            'isMe' => (string) $r['sender_id'] === $myId,
            'emoji' => (string) $r['emoji'],
            'message' => (string) $r['message'],
            'createdAt' => (int) $r['created_at'],
        ], $rSt->fetchAll());
    }
    return $out;
}

if ($action === 'live_duel_react') {
    $b = body();
    $code = strtoupper(preg_replace('/[^A-Za-z0-9]/', '', (string) ($b['code'] ?? '')));
    $emoji = trim((string) ($b['emoji'] ?? ''));
    $msg = trim((string) ($b['message'] ?? ''));
    if (!$code)
        fail('Missing duel code');
    if ($emoji === '' && $msg === '')
        fail('Pick an emoji or write a short note');
    if (function_exists('mb_substr')) {
        $emoji = mb_substr($emoji, 0, 8);
        $msg = mb_substr($msg, 0, 80);
    } else {
        $emoji = substr($emoji, 0, 16);
        $msg = substr($msg, 0, 80);
    }
    $d = live_duel_sync($pdo, $code);
    if (!$d)
        fail('Duel not found', 404);
    $isCreator = (string) $uid === (string) $d['creator_id'];
    $isTarget = (string) $uid === (string) $d['target_id'];
    if (!$isCreator && !$isTarget)
        fail('Not your duel', 403);
    if ($d['status'] !== 'completed')
        fail('Reactions are available after the duel finishes', 409);
    $cSt = $pdo->prepare('SELECT COUNT(*) FROM duel_reactions WHERE code=? AND sender_id=?');
    $cSt->execute([$code, $uid]);
    if ((int) $cSt->fetchColumn() >= 3)
        fail('You already sent your post-duel reactions!', 429);
    $now = time();
    $pdo->prepare('INSERT INTO duel_reactions (code, sender_id, emoji, message, created_at) VALUES (?,?,?,?,?)')
        ->execute([$code, $uid, $emoji ?: '🔥', $msg, $now]);
    $oppId = $isCreator ? (string) $d['target_id'] : (string) $d['creator_id'];
    $usePersonaSender = $isTarget && (int) ($d['is_random'] ?? 0) === 1 && !empty($d['persona_name']);
    $senderDisplay = $usePersonaSender ? (string) $d['persona_name'] : (string) ($user['name'] ?? '');
    $first = explode(' ', trim($senderDisplay))[0] ?: 'Your opponent';
    $pTitle = trim(($emoji ?: '⚔️') . " $first reacted to your duel");
    $pBody = $msg !== '' ? "\"$msg\"" : "$first sent $emoji after your 1v1 duel!";
    $payload = live_duel_payload($pdo, $d, $uid);
    out_and_defer($payload, function () use ($pdo, $oppId, $pTitle, $pBody, $dataDir) {
        send_push_alert($pdo, $oppId, $pTitle, $pBody, $dataDir, false, 'duel_react');
    });
}

if ($action === 'live_duel_invite') {
    $b = body();
    $isRandom = !empty($b['random']) || (($b['mode'] ?? '') === 'random');
    $targetId = trim((string) ($b['targetId'] ?? ''));
    $category = trim((string) ($b['category'] ?? 'Random'));
    if ($category === '')
        $category = 'Random';
    $level = (int) ($b['level'] ?? 2); // Default simple/easy
    if ($level < 1 || $level > 15)
        $level = 2;

    $persona = ['name' => '', 'avatar' => '', 'state' => ''];
    $botMode = 0;
    $status = 'pending';
    $now = time();
    $acceptedAt = 0;
    $roundStartedAt = 0;
    $activeCutoff = $now - 600;

    // Collect everyone currently engaged in an active live duel
    $busySt = $pdo->prepare("SELECT code, creator_id, target_id, status FROM live_duels WHERE status IN ('active','accepted_waiting') AND (round_started_at>=? OR accepted_at>=?)");
    $busySt->execute([$activeCutoff, $activeCutoff]);
    $activeRows = $busySt->fetchAll();
    $busyIds = [];
    $myActiveWith = [];
    $myAnyActive = null;
    foreach ($activeRows as $ar) {
        $cid = (string) $ar['creator_id'];
        $tid = (string) $ar['target_id'];
        $busyIds[$cid] = true;
        $busyIds[$tid] = true;
        if ($cid === (string) $uid || $tid === (string) $uid) {
            $other = ($cid === (string) $uid) ? $tid : $cid;
            $myActiveWith[$other] = (string) $ar['code'];
            $myAnyActive = (string) $ar['code'];
        }
    }

    if ($isRandom) {
        if ($myAnyActive !== null) {
            $d = live_duel_sync($pdo, $myAnyActive);
            if ($d && in_array((string) $d['status'], ['active', 'accepted_waiting'], true)) {
                out(live_duel_payload($pdo, $d, $uid) + ['rejoined' => true]);
            }
        }
        $exclude = array_values(array_unique(array_filter(array_map('strval', (array) ($b['excludeIds'] ?? [])))));
        $friendsMap = friend_status_map($pdo, $uid);
        $blockedIds = array_keys(array_filter($friendsMap, fn($st) => $st === 'blocked'));
        $skip = array_values(array_unique(array_merge([(string) $uid], $exclude, $blockedIds, array_keys($busyIds))));
        $ph = implode(',', array_fill(0, count($skip), '?'));
        $onlineCutoff = $now - ONLINE_WINDOW_SEC;
        $onSt = $pdo->prepare("SELECT id, name FROM trivia_users WHERE last_seen>=? AND id NOT IN ($ph) ORDER BY RANDOM() LIMIT 1");
        $onSt->execute(array_merge([$onlineCutoff], $skip));
        $onlineMatch = $onSt->fetch();

        if ($onlineMatch) {
            // Real online user matched (could be Admin if online, or any other online player!)
            $targetId = (string) $onlineMatch['id'];
        } else {
            // Nobody online -> route to Admin with a fresh randomized Black persona
            $persona = random_duel_persona();
            $admins = admin_user_ids($pdo);
            $adminId = (string) ($admins[0] ?? '');
            if ($adminId === '' || $adminId === (string) $uid) {
                fail('No other players are online right now — try again in a moment or challenge a friend!', 409);
            }
            if (!empty($busyIds[$adminId])) {
                fail('Players are currently busy in live duels — try again in a moment!', 409);
            }
            $targetId = $adminId;
        }
    } else {
        if ($targetId === '' || $targetId === (string) $uid)
            fail('Pick another player');
        $ts = $pdo->prepare('SELECT id, name, last_seen FROM trivia_users WHERE id=?');
        $ts->execute([$targetId]);
        $target = $ts->fetch();
        if (!$target)
            fail('Player not found', 404);
        $friends = friend_status_map($pdo, $uid);
        if (($friends[$targetId] ?? '') === 'blocked')
            fail('You cannot challenge this player');

        // 1) Already in an active duel with THIS exact friend -> switch straight to it!
        if (!empty($myActiveWith[$targetId])) {
            $d = live_duel_sync($pdo, $myActiveWith[$targetId]);
            if ($d && in_array((string) $d['status'], ['active', 'accepted_waiting'], true)) {
                out(live_duel_payload($pdo, $d, $uid) + ['rejoined' => true]);
            }
        }
        // 2) Target friend is currently in a live duel with ANOTHER player -> notify target quietly & tell initiator!
        if (!empty($busyIds[$targetId])) {
            try {
                $mKind = 'duel_missed:' . (string) $uid;
                $recentM = $pdo->prepare('SELECT 1 FROM rank_alerts WHERE user_id=? AND kind=? AND sent_at>=? LIMIT 1');
                $recentM->execute([$targetId, $mKind, $now - 300]);
                if (!$recentM->fetchColumn()) {
                    $callerName = short_player_name($user['name'] ?? 'A player');
                    record_rank_alert(
                        $pdo,
                        $targetId,
                        "⚔️ {$callerName} tried dueling with you",
                        'They challenged you while you were in another duel — tap below to send a duel request back!',
                        $mKind
                    );
                }
            } catch (Throwable $e) { /* best-effort */
            }
            fail(short_player_name($target['name']) . ' is currently in a live duel with another player. Try again in a moment!', 409);
        }
        // 3) Initiator is already in an active duel with someone else
        if ($myAnyActive !== null) {
            $d = live_duel_sync($pdo, $myAnyActive);
            if ($d && in_array((string) $d['status'], ['active', 'accepted_waiting'], true)) {
                fail('You are already in an active duel — finish it first!', 409);
            }
        }
    }

    // Cancel any old pending invites created by this user
    $pdo->prepare("UPDATE live_duels SET status='cancelled' WHERE creator_id=? AND status='pending'")->execute([$uid]);

    $difficulty = duel_level_difficulty($level);
    $creatorCc = user_country_code($user);
    if ($category === 'Random' || $category === 'Random Mix') {
        $category = 'Random Mix';
        if ($creatorCc === 'NG') {
            $qSt = $pdo->prepare("SELECT id FROM trivia_questions WHERE difficulty IN (1, 2) AND (country_code IS NULL OR country_code='' OR country_code='NG') ORDER BY RANDOM() LIMIT " . CHALLENGE_QUESTIONS);
            $qSt->execute();
        } else {
            $qSt = $pdo->prepare("SELECT id FROM trivia_questions WHERE difficulty IN (1, 2) AND " . NG_ONLY_NOT_IN_SQL . " AND (country_code IS NULL OR country_code='' OR country_code=?) ORDER BY RANDOM() LIMIT " . CHALLENGE_QUESTIONS);
            $qSt->execute([$creatorCc]);
        }
        $qids = array_map('intval', array_column($qSt->fetchAll(), 'id'));
    } else {
        if (!in_array($category, CATEGORIES, true))
            fail('Pick a valid category');
        $qids = duel_question_ids($pdo, $category, $difficulty, $creatorCc);
    }
    if (count($qids) < CHALLENGE_QUESTIONS)
        fail('Not enough questions in that category yet', 503);

    $orders = [];
    foreach ($qids as $_) {
        $o = [0, 1, 2, 3];
        shuffle($o);
        $orders[] = $o;
    }
    $code = strtoupper(substr(bin2hex(random_bytes(4)), 0, 6));
    $pdo->prepare('INSERT INTO live_duels (code,creator_id,target_id,category,level,difficulty,qids,option_orders,status,prize_coins,created_at,accepted_at,round_started_at,is_random,bot_mode,persona_name,persona_avatar,persona_state) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)')
        ->execute([$code, $uid, $targetId, $category, $level, $difficulty, json_encode($qids), json_encode($orders), $status, LIVE_DUEL_PRIZE_COINS, $now, $acceptedAt, $roundStartedAt, $isRandom ? 1 : 0, $botMode, $persona['name'], $persona['avatar'], $persona['state']]);

    if ($botMode === 0) {
        $first = explode(' ', trim((string) ($user['name'] ?? '')))[0] ?: 'A player';
        if ($isRandom && !empty($persona['name'])) {
            $pTitle = '⚔️ ' . $first . ' wants a Quick Match! (⭐' . LIVE_DUEL_PRIZE_COINS . ' pts)';
            $pBody = 'Accept within 60s to play live as ' . $persona['name'] . ' (' . $persona['state'] . ') · ' . $category . '.';
        } elseif ($isRandom) {
            $pTitle = '⚔️ ' . $first . ' matched with you for a Quick Match! (⭐' . LIVE_DUEL_PRIZE_COINS . ' pts)';
            $pBody = 'Accept within 60s to battle live · ' . $category . ' · Winner gets ⭐' . LIVE_DUEL_PRIZE_COINS . ' points!';
        } else {
            $pTitle = '⚔️ ' . $first . ' challenged you to a live 3VIA-GO duel!';
            $pBody = '5 live rounds of ' . $category . ' · Winner gets ⭐' . LIVE_DUEL_PRIZE_COINS . ' instant points!';
        }
        // Always record in-app notification + fire Web Push regardless of online status
        try {
            send_push_alert($pdo, $targetId, $pTitle, $pBody, $dataDir, false, 'duel_invite');
        } catch (Throwable $e) { /* best effort */
        }
    }

    $d = live_duel_sync($pdo, $code);
    out(live_duel_payload($pdo, $d, $uid));
}

if ($action === 'live_duel_incoming') {
    $now = time();
    // Never interrupt or flash incoming invites if this player is already in an active live duel
    $inActSt = $pdo->prepare("SELECT 1 FROM live_duels WHERE (creator_id=? OR target_id=?) AND status='active' AND (round_started_at>=? OR accepted_at>=?) LIMIT 1");
    $inActSt->execute([$uid, $uid, $now - 600, $now - 600]);
    if ($inActSt->fetchColumn()) {
        out(['incoming' => null, 'queued' => null, 'run' => null]);
    }
    // Expire stale pending invites & resume any runs they had paused
    $expDuels = $pdo->prepare("SELECT code, target_run_id FROM live_duels WHERE status='pending' AND is_random=0 AND created_at<?");
    $expDuels->execute([$now - LIVE_DUEL_INVITE_TTL]);
    foreach ($expDuels->fetchAll() as $ed) {
        $pdo->prepare("UPDATE live_duels SET status='expired' WHERE code=? AND status='pending'")->execute([(string) $ed['code']]);
        if (!empty($ed['target_run_id']))
            resume_run_timer($pdo, (int) $ed['target_run_id'], $now);
    }
    $st = $pdo->prepare("SELECT d.*, u.name AS creator_name, u.avatar AS creator_avatar, u.last_seen AS creator_last_seen
        FROM live_duels d LEFT JOIN trivia_users u ON u.id=d.creator_id
        WHERE d.target_id=? AND d.status='pending' ORDER BY d.created_at DESC LIMIT 1");
    $st->execute([$uid]);
    $inv = $st->fetch();
    if ($inv && (int) ($inv['is_random'] ?? 0) === 1 && ($now - (int) $inv['created_at']) >= LIVE_DUEL_RANDOM_BOT_SEC) {
        live_duel_sync($pdo, (string) $inv['code']);
        if (!empty($inv['target_run_id']))
            resume_run_timer($pdo, (int) $inv['target_run_id'], $now);
        $inv = null;
    }
    $targetRun = active_run($pdo, $uid);
    $incoming = null;
    if ($inv) {
        $isRnd = (int) ($inv['is_random'] ?? 0) === 1;
        $ttl = $isRnd ? LIVE_DUEL_RANDOM_BOT_SEC : LIVE_DUEL_INVITE_TTL;
        $expiresIn = max(0, ((int) $inv['created_at'] + $ttl) - $now);
        // Auto-pause target's active question timer while the incoming duel modal is on screen!
        if ($targetRun && empty($inv['target_run_id']) && $expiresIn > 0) {
            if (pause_run_timer($pdo, (int) $targetRun['id'], max(5, $expiresIn), $now)) {
                $pdo->prepare('UPDATE live_duels SET target_run_id=? WHERE code=?')->execute([(int) $targetRun['id'], (string) $inv['code']]);
                $targetRun = active_run($pdo, $uid);
            }
        }
        $meFirstInv = explode(' ', trim((string) ($user['name'] ?? '')))[0] ?: 'Admin';
        $incoming = [
            'code' => (string) $inv['code'],
            'category' => (string) $inv['category'],
            'level' => (int) $inv['level'],
            'prizeCoins' => (int) $inv['prize_coins'],
            'isRandom' => $isRnd,
            'playingAs' => ($isRnd && !empty($inv['persona_name'])) ? [
                'name' => (string) $inv['persona_name'],
                'avatar' => (string) ($inv['persona_avatar'] ?? ''),
                'state' => (string) ($inv['persona_state'] ?? ''),
                'realName' => $meFirstInv,
            ] : null,
            'expiresIn' => $expiresIn,
            'challenger' => [
                'id' => (string) $inv['creator_id'],
                'name' => short_player_name($inv['creator_name'] ?: 'A player'),
                'avatar' => (string) ($inv['creator_avatar'] ?? ''),
                'online' => user_is_online((int) ($inv['creator_last_seen'] ?? 0)),
            ],
        ];
    }
    // Also check for any accepted_waiting duel queued for this player
    $qSt = $pdo->prepare("SELECT d.*, u.name AS creator_name, u.avatar AS creator_avatar, u.last_seen AS creator_last_seen
        FROM live_duels d LEFT JOIN trivia_users u ON u.id=d.creator_id
        WHERE d.target_id=? AND d.status='accepted_waiting' ORDER BY d.accepted_at DESC LIMIT 1");
    $qSt->execute([$uid]);
    $qRow = $qSt->fetch();
    $queued = null;
    if ($qRow) {
        $qIsRnd = (int) ($qRow['is_random'] ?? 0) === 1;
        $meFirstQ = explode(' ', trim((string) ($user['name'] ?? '')))[0] ?: 'Admin';
        $queued = [
            'code' => (string) $qRow['code'],
            'category' => (string) $qRow['category'],
            'level' => (int) $qRow['level'],
            'prizeCoins' => (int) $qRow['prize_coins'],
            'playingAs' => ($qIsRnd && !empty($qRow['persona_name'])) ? [
                'name' => (string) $qRow['persona_name'],
                'avatar' => (string) ($qRow['persona_avatar'] ?? ''),
                'state' => (string) ($qRow['persona_state'] ?? ''),
                'realName' => $meFirstQ,
            ] : null,
            'challenger' => [
                'id' => (string) $qRow['creator_id'],
                'name' => short_player_name($qRow['creator_name'] ?: 'A player'),
                'avatar' => (string) ($qRow['creator_avatar'] ?? ''),
                'online' => user_is_online((int) ($qRow['creator_last_seen'] ?? 0)),
            ],
        ];
    }
    $runView = $targetRun ? run_view($pdo, $targetRun, reload_user($pdo, $uid)) : null;
    out(['incoming' => $incoming, 'queued' => $queued, 'run' => $runView]);
}

if ($action === 'live_duel_respond') {
    $b = body();
    $code = strtoupper(preg_replace('/[^A-Za-z0-9]/', '', (string) ($b['code'] ?? '')));
    $resp = (string) ($b['action'] ?? '');
    $defer = !empty($b['defer']);
    if (!$code || !in_array($resp, ['accept', 'start', 'decline', 'cancel'], true))
        fail('Bad duel response');
    $d = live_duel_sync($pdo, $code);
    if (!$d)
        fail('Duel not found', 404);
    $isCreator = (string) $uid === (string) $d['creator_id'];
    $isTarget = (string) $uid === (string) $d['target_id'];
    if (!$isCreator && !$isTarget)
        fail('Not your duel', 403);

    $now = time();
    if ($resp === 'accept') {
        if (!$isTarget)
            fail('Only the challenged player can accept', 403);
        if ($d['status'] !== 'pending')
            fail('This duel invite is no longer active (' . $d['status'] . ')', 409);
        if ($defer) {
            $pdo->prepare("UPDATE live_duels SET status='accepted_waiting', accepted_at=? WHERE code=? AND status='pending'")
                ->execute([$now, $code]);
        } else {
            $pdo->prepare("UPDATE live_duels SET status='active', accepted_at=?, round_index=0, round_started_at=?, reveal_until=0 WHERE code=? AND status='pending'")
                ->execute([$now, $now + 3, $code]);
        }
        if (!empty($d['target_run_id']))
            resume_run_timer($pdo, (int) $d['target_run_id'], $now);
    } elseif ($resp === 'start') {
        if (!$isTarget)
            fail('Only the challenged player can start this queued duel', 403);
        if ($d['status'] !== 'accepted_waiting')
            fail('This duel is no longer waiting (' . $d['status'] . ')', 409);
        $pdo->prepare("UPDATE live_duels SET status='active', round_index=0, round_started_at=?, reveal_until=0 WHERE code=? AND status='accepted_waiting'")
            ->execute([$now + 3, $code]);
        if (!empty($d['target_run_id']))
            resume_run_timer($pdo, (int) $d['target_run_id'], $now);
    } elseif ($resp === 'decline') {
        if (!$isTarget)
            fail('Only the challenged player can decline', 403);
        $pdo->prepare("UPDATE live_duels SET status='declined' WHERE code=? AND status IN ('pending','accepted_waiting')")->execute([$code]);
        if (!empty($d['target_run_id']))
            resume_run_timer($pdo, (int) $d['target_run_id'], $now);
    } elseif ($resp === 'cancel') {
        if (!$isCreator)
            fail('Only the challenger can cancel', 403);
        $pdo->prepare("UPDATE live_duels SET status='cancelled' WHERE code=? AND status IN ('pending','accepted_waiting')")->execute([$code]);
        if (!empty($d['target_run_id']))
            resume_run_timer($pdo, (int) $d['target_run_id'], $now);
    }
    $d = live_duel_sync($pdo, $code);
    $payload = live_duel_payload($pdo, $d, $uid);
    if ($isTarget) {
        $tr = active_run($pdo, $uid);
        $payload['run'] = $tr ? run_view($pdo, $tr, reload_user($pdo, $uid)) : null;
    }
    out($payload);
}

if ($action === 'live_duel_state') {
    $code = strtoupper(preg_replace('/[^A-Za-z0-9]/', '', (string) ($_GET['code'] ?? '')));
    if (!$code)
        fail('Missing duel code');
    $d = live_duel_sync($pdo, $code);
    if (!$d)
        fail('Duel not found', 404);
    if ((string) $uid !== (string) $d['creator_id'] && (string) $uid !== (string) $d['target_id'])
        fail('Not your duel', 403);
    out(live_duel_payload($pdo, $d, $uid));
}

if ($action === 'live_duel_answer') {
    $b = body();
    $code = strtoupper(preg_replace('/[^A-Za-z0-9]/', '', (string) ($b['code'] ?? '')));
    $choice = (int) ($b['choice'] ?? -1);
    $rIdxReq = (int) ($b['roundIndex'] ?? -1);
    if (!$code || $choice < 0 || $choice > 3)
        fail('Bad answer');
    $d = live_duel_sync($pdo, $code);
    if (!$d)
        fail('Duel not found', 404);
    $isCreator = (string) $uid === (string) $d['creator_id'];
    $isTarget = (string) $uid === (string) $d['target_id'];
    if (!$isCreator && !$isTarget)
        fail('Not your duel', 403);

    $rIdx = (int) $d['round_index'];
    if ($d['status'] === 'active' && (int) $d['reveal_until'] === 0 && $rIdxReq === $rIdx && time() >= (int) $d['round_started_at']) {
        $col = $isCreator ? 'creator_answers' : 'target_answers';
        $scoreCol = $isCreator ? 'creator_score' : 'target_score';
        $ansMap = json_decode((string) $d[$col], true) ?: [];
        if (!isset($ansMap[(string) $rIdx])) {
            $qids = json_decode((string) $d['qids'], true) ?: [];
            $orders = json_decode((string) $d['option_orders'], true) ?: [];
            $qs = $pdo->prepare('SELECT answer FROM trivia_questions WHERE id=?');
            $qs->execute([$qids[$rIdx] ?? 0]);
            $qRow = $qs->fetch();
            $ord = $orders[$rIdx] ?? [0, 1, 2, 3];
            $origPicked = isset($ord[$choice]) ? (int) $ord[$choice] : -1;
            $correct = $qRow && $origPicked === (int) $qRow['answer'];
            $ansMap[(string) $rIdx] = ['choice' => $choice, 'correct' => $correct, 'at' => time()];
            $pdo->prepare("UPDATE live_duels SET $col=?, $scoreCol=$scoreCol+? WHERE code=? AND round_index=? AND reveal_until=0")
                ->execute([json_encode($ansMap), $correct ? 1 : 0, $code, $rIdx]);
        }
    }
    $d = live_duel_sync($pdo, $code);
    out(live_duel_payload($pdo, $d, $uid));
}

if ($action === 'duel_create') {
    $b = body();
    $targetId = trim((string) ($b['targetId'] ?? ''));
    $category = trim((string) ($b['category'] ?? ''));
    $level = (int) ($b['level'] ?? 0);
    if ($targetId === '' || $targetId === (string) $uid)
        fail('Pick another player');
    if (!in_array($category, CATEGORIES, true))
        fail('Pick a valid category');
    if ($level < 1 || $level > 15)
        fail('Pick a level from 1 to 15');
    $ts = $pdo->prepare('SELECT id, name FROM trivia_users WHERE id=?');
    $ts->execute([$targetId]);
    $target = $ts->fetch();
    if (!$target)
        fail('Player not found', 404);
    $friends = friend_status_map($pdo, $uid);
    if (($friends[$targetId] ?? '') === 'blocked')
        fail('You cannot challenge this player');
    $now = time();
    $dup = $pdo->prepare("SELECT code FROM trivia_challenges WHERE creator_id=? AND target_id=? AND settled_at=0 AND created_at>=? LIMIT 1");
    $dup->execute([$uid, $targetId, $now - 7 * 86400]);
    if ($dup->fetch())
        fail('You already have an active duel with this player. Finish it first.', 409);
    $cnt = $pdo->prepare("SELECT COUNT(*) c FROM trivia_challenges WHERE creator_id=? AND target_id<>'' AND settled_at=0 AND created_at>=?");
    $cnt->execute([$uid, $now - 7 * 86400]);
    if ((int) $cnt->fetch()['c'] >= 5)
        fail('You have too many active duels. Finish one first.', 429);
    $difficulty = duel_level_difficulty($level);
    $qids = duel_question_ids($pdo, $category, $difficulty, user_country_code($user));
    if (count($qids) < CHALLENGE_QUESTIONS)
        fail('Not enough questions in that category yet', 503);
    $code = strtoupper(substr(bin2hex(random_bytes(4)), 0, 6));
    $pdo->prepare('INSERT INTO trivia_challenges (code,creator_id,qids,created_at,target_id,category,level,difficulty,prize_naira) VALUES (?,?,?,?,?,?,?,?,?)')
        ->execute([$code, $uid, json_encode($qids), $now, $targetId, $category, $level, $difficulty, DUEL_PRIZE_NAIRA]);
    $pdo->prepare('INSERT INTO challenge_attempts (code,user_id,cur_started,created_at) VALUES (?,?,?,?)')->execute([$code, $uid, $now, $now]);
    $first = explode(' ', trim((string) ($user['name'] ?? '')))[0] ?: 'A player';
    $body = '5 rounds of ' . $category . ' · Level ' . $level . '. Winner gets ₦' . DUEL_PRIZE_NAIRA . ' airtime.';
    try {
        deliver_push_alert($pdo, $targetId, '⚔️ ' . $first . ' challenged you to a 3VIA-GO duel!', $body, $dataDir, false);
    } catch (Throwable $e) { /* best effort */
    }
    out(challenge_view($pdo, $code, $uid, $dataDir));
}

if ($action === 'challenge_create') {
    $rows = $pdo->query('SELECT id FROM trivia_questions WHERE difficulty BETWEEN 1 AND 4 ORDER BY RANDOM() LIMIT ' . CHALLENGE_QUESTIONS)->fetchAll();
    if (count($rows) < CHALLENGE_QUESTIONS)
        $rows = $pdo->query('SELECT id FROM trivia_questions ORDER BY RANDOM() LIMIT ' . CHALLENGE_QUESTIONS)->fetchAll();
    if (!$rows)
        fail('No questions available', 503);
    $qids = array_map(fn($r) => (int) $r['id'], $rows);
    $code = strtoupper(substr(bin2hex(random_bytes(4)), 0, 6));
    $pdo->prepare('INSERT INTO trivia_challenges (code,creator_id,qids,created_at) VALUES (?,?,?,?)')->execute([$code, $uid, json_encode($qids), time()]);
    $pdo->prepare('INSERT INTO challenge_attempts (code,user_id,cur_started,created_at) VALUES (?,?,?,?)')->execute([$code, $uid, time(), time()]);
    out(challenge_view($pdo, $code, $uid, $dataDir));
}

if ($action === 'challenge_join') {
    $code = strtoupper(preg_replace('/[^A-Za-z0-9]/', '', (string) (body()['code'] ?? ($_GET['code'] ?? ''))));
    if (!$code)
        fail('Missing challenge code');
    $cs = $pdo->prepare('SELECT * FROM trivia_challenges WHERE code=?');
    $cs->execute([$code]);
    $ch = $cs->fetch();
    if (!$ch)
        fail('Challenge not found', 404);
    if (!empty($ch['target_id']) && (string) $uid !== (string) $ch['creator_id'] && (string) $uid !== (string) $ch['target_id']) {
        fail('This duel is for another player', 403);
    }
    $at = $pdo->prepare('SELECT * FROM challenge_attempts WHERE code=? AND user_id=?');
    $at->execute([$code, $uid]);
    $mine = $at->fetch();
    if (!$mine) {
        $pdo->prepare('INSERT INTO challenge_attempts (code,user_id,cur_started,created_at) VALUES (?,?,?,?)')->execute([$code, $uid, time(), time()]);
    } elseif ($mine['status'] === 'in_progress' && empty($mine['cur_started'])) {
        $pdo->prepare('UPDATE challenge_attempts SET cur_started=? WHERE id=?')->execute([time(), $mine['id']]);
    }
    out(challenge_view($pdo, $code, $uid, $dataDir));
}

if ($action === 'challenge_answer') {
    $b = body();
    $code = strtoupper(preg_replace('/[^A-Za-z0-9]/', '', (string) ($b['code'] ?? '')));
    $choice = $b['choice'] ?? null;
    if (!$code || !is_int($choice) || $choice < 0 || $choice > 3)
        fail('Bad choice');
    $cs = $pdo->prepare('SELECT * FROM trivia_challenges WHERE code=?');
    $cs->execute([$code]);
    $ch = $cs->fetch();
    if (!$ch)
        fail('Challenge not found', 404);
    if (!empty($ch['target_id']) && (string) $uid !== (string) $ch['creator_id'] && (string) $uid !== (string) $ch['target_id']) {
        fail('This duel is for another player', 403);
    }
    $at = $pdo->prepare('SELECT * FROM challenge_attempts WHERE code=? AND user_id=?');
    $at->execute([$code, $uid]);
    $mine = $at->fetch();
    if (!$mine || $mine['status'] !== 'in_progress')
        fail('Challenge not active', 409);
    $qids = json_decode($ch['qids'], true) ?: [];
    $idx = (int) $mine['current_index'];
    if (!isset($qids[$idx]))
        fail('Already finished', 409);
    $qs = $pdo->prepare('SELECT * FROM trivia_questions WHERE id=?');
    $qs->execute([$qids[$idx]]);
    $q = $qs->fetch();
    $correctPos = (int) $q['answer'];
    $timedOut = !empty($b['timeout']) || ((int) $mine['cur_started'] > 0 && (time() - (int) $mine['cur_started']) > QUESTION_SECONDS + 3);
    $right = !$timedOut && $choice === $correctPos;
    $answers = json_decode($mine['answers'] ?: '[]', true) ?: [];
    $answers[] = $right ? 1 : 0;
    $newIdx = $idx + 1;
    $done = $newIdx >= count($qids);
    $pdo->prepare('UPDATE challenge_attempts SET answers=?, current_index=?, cur_started=?, score=score+?, status=?, completed_at=? WHERE id=? AND current_index=?')
        ->execute([json_encode($answers), $newIdx, $done ? time() : time(), $right ? 1 : 0, $done ? 'completed' : 'in_progress', $done ? time() : null, $mine['id'], $idx]);
    if ($right)
        credit($pdo, $uid, 5, 'challenge_correct');
    $qOpts = json_decode($q['options'], true) ?: [];
    $exp = trim((string) ($q['explanation'] ?? ''));
    if ($exp === '' && isset($qOpts[$correctPos]))
        $exp = 'The correct answer is: ' . $qOpts[$correctPos];
    out([
        'correct' => $right,
        'correctIndex' => $correctPos,
        'timedOut' => $timedOut,
        'explanation' => $exp,
        'state' => challenge_view($pdo, $code, $uid, $dataDir),
        'user' => public_user($pdo, reload_user($pdo, $uid))
    ]);
}

if ($action === 'duel_claim') {
    $b = body();
    $code = strtoupper(preg_replace('/[^A-Za-z0-9]/', '', (string) ($b['code'] ?? '')));
    $phone = preg_replace('/\s+/', '', (string) ($b['phone'] ?? ''));
    $network = (string) ($b['network'] ?? '');
    if ($code === '')
        fail('Missing duel code');
    if (!preg_match('/^(\+234|0)[789][01]\d{8}$/', $phone))
        fail('Enter a valid Nigerian phone number');
    if (!in_array($network, ['MTN', 'Airtel', 'Glo', '9mobile'], true))
        fail('Pick a network');
    $cs = $pdo->prepare('SELECT * FROM trivia_challenges WHERE code=?');
    $cs->execute([$code]);
    $ch = $cs->fetch();
    if (!$ch || empty($ch['target_id']))
        fail('Duel not found', 404);
    if ((int) ($ch['settled_at'] ?? 0) <= 0)
        fail('This duel is not complete yet', 409);
    if ((string) ($ch['winner_id'] ?? '') !== (string) $uid)
        fail('Only the duel winner can claim this prize', 403);
    $naira = (int) ($ch['prize_naira'] ?? 0);
    if ($naira <= 0)
        fail('This duel has no airtime prize', 409);
    $existing = $pdo->prepare("SELECT * FROM airtime_requests WHERE kind='duel' AND challenge_code=? ORDER BY id DESC LIMIT 1");
    $existing->execute([$code]);
    $row = $existing->fetch();
    if ($row && $row['status'] === 'paid')
        fail('This duel prize has already been paid', 409);
    $now = time();
    if ($row && $row['status'] === 'pending') {
        $pdo->prepare("UPDATE airtime_requests SET phone=?, network=?, created_at=? WHERE id=? AND user_id=? AND status='pending'")
            ->execute([$phone, $network, $now, $row['id'], $uid]);
    } elseif ($row) {
        $upd = $pdo->prepare("UPDATE airtime_requests SET phone=?, network=?, coins=0, naira=?, status='pending', created_at=?, notified=0, kind='duel', challenge_code=? WHERE id=? AND user_id=? AND status='rejected'");
        $upd->execute([$phone, $network, $naira, $now, $code, $row['id'], $uid]);
        if ($upd->rowCount() !== 1)
            fail('Could not update your duel prize claim', 409);
    } else {
        try {
            $pdo->prepare("INSERT INTO airtime_requests (user_id,phone,network,coins,naira,status,created_at,notified,kind,challenge_code) VALUES (?,?,?,0,?,'pending',?,0,'duel',?)")
                ->execute([$uid, $phone, $network, $naira, $now, $code]);
        } catch (PDOException $e) {
            if (!str_contains($e->getMessage(), 'UNIQUE'))
                fail('Could not save your duel prize claim', 500);
        }
    }
    out(['claim' => challenge_claim_row($pdo, $code), 'user' => public_user($pdo, reload_user($pdo, $uid))]);
}

if ($action === 'category_mastery') {
    $st = $pdo->prepare('SELECT category, attempts, correct, tier, updated_at FROM trivia_category_stats WHERE user_id=?');
    $st->execute([$uid]);
    $byCategory = [];
    foreach ($st->fetchAll() as $row)
        $byCategory[$row['category']] = $row;
    $categories = [];
    foreach (CATEGORIES as $category) {
        $row = $byCategory[$category] ?? ['attempts' => 0, 'correct' => 0, 'tier' => 0, 'updated_at' => 0];
        $attempts = (int) $row['attempts'];
        $correct = (int) $row['correct'];
        $storedTier = (int) $row['tier'];
        $tier = max($storedTier, mastery_tier_index($attempts, $correct));
        if ($tier > $storedTier) {
            $pdo->prepare('UPDATE trivia_category_stats SET tier=? WHERE user_id=? AND category=?')->execute([$tier, $uid, $category]);
        }
        $categories[] = [
            'category' => $category,
            'attempts' => $attempts,
            'correct' => $correct,
            'accuracy' => mastery_accuracy($attempts, $correct),
            'tier' => mastery_tier_payload($tier),
            'next' => mastery_next_payload($tier, $attempts, $correct),
            'updatedAt' => (int) $row['updated_at'],
        ];
    }
    out(['categories' => $categories]);
}

if ($action === 'me') {
    notify_admin_user_open($pdo, $user, $dataDir);
    out(['user' => public_user($pdo, $user), 'activeRun' => (bool) active_run($pdo, $uid)]);
}

if ($action === 'weekly_winners')
    out(weekly_winners_payload($pdo));

if ($action === 'weekly_prize')
    out(weekly_prize_payload($pdo, $uid));

if ($action === 'redeem') {
    fail('Direct point-to-airtime redemption has been retired. Finish Top 3 on the Weekly Leaderboard to win airtime prizes!', 410);
}

if ($action === 'claim_weekly_prize') {
    $b = body();
    $phone = preg_replace('/\s+/', '', (string) ($b['phone'] ?? ''));
    $net = (string) ($b['network'] ?? '');
    if (!preg_match('/^(\+234|0)[789][01]\d{8}$/', $phone))
        fail('Enter a valid Nigerian phone number');
    if (!in_array($net, ['MTN', 'Airtel', 'Glo', '9mobile'], true))
        fail('Pick a network');
    $prize = weekly_prize_payload($pdo, $uid);
    if (empty($prize['eligible']))
        fail('You were not in last week\'s top 3', 403);
    if (empty($prize['referralMet']))
        fail('Invite at least 1 new friend (who answers 3 questions) to unlock your weekly prize claim.', 403);
    $current = $prize['claim'] ? (string) $prize['claim']['status'] : 'unclaimed';
    if ($current === 'pending')
        fail('Your weekly prize claim is already pending review', 409);
    if ($current === 'paid')
        fail('Your weekly prize has already been paid', 409);
    $now = time();
    $weekStart = (string) $prize['weekStart'];
    if ($prize['claim']) {
        $upd = $pdo->prepare("UPDATE airtime_requests SET phone=?, network=?, coins=0, naira=?, status='pending', created_at=?, notified=0, kind='weekly', week_start=?, week_rank=? WHERE id=? AND user_id=? AND status='rejected'");
        $upd->execute([$phone, $net, (int) $prize['naira'], $now, $weekStart, (int) $prize['rank'], (int) $prize['claim']['id'], $uid]);
        if ($upd->rowCount() !== 1)
            fail('Could not update your weekly prize claim', 409);
    } else {
        try {
            $pdo->prepare("INSERT INTO airtime_requests (user_id,phone,network,coins,naira,status,created_at,notified,kind,week_start,week_rank) VALUES (?,?,?,0,?,'pending',?,0,'weekly',?,?)")
                ->execute([$uid, $phone, $net, (int) $prize['naira'], $now, $weekStart, (int) $prize['rank']]);
        } catch (PDOException $e) {
            if (str_contains($e->getMessage(), 'UNIQUE'))
                fail('You already claimed this weekly prize', 409);
            fail('Could not save your weekly prize claim', 500);
        }
    }
    out(['ok' => true, 'prize' => weekly_prize_payload($pdo, $uid), 'user' => public_user($pdo, reload_user($pdo, $uid))]);
}

if ($action === 'save_run') {
    $last = $pdo->prepare("SELECT * FROM trivia_runs WHERE user_id=? AND status='lost' ORDER BY id DESC LIMIT 1");
    $last->execute([$uid]);
    $r = $last->fetch();
    if (!$r)
        fail('No recent lost run to save', 409);
    if ((int) ($r['saved_once'] ?? 0) > 0)
        fail('Already saved once in this run', 409);
    if (balance($pdo, $uid) < 50)
        fail('Need 50 coins to save this run', 402);
    credit($pdo, $uid, -50, 'save_run');
    $hs = sync_hearts($pdo, $user);
    $newH = min(MAX_HEARTS, $hs['hearts'] + 1);
    $pdo->prepare('UPDATE trivia_users SET hearts=?, hearts_updated_at=? WHERE id=?')->execute([$newH, $newH >= MAX_HEARTS ? 0 : time(), $uid]);
    $pdo->prepare("UPDATE trivia_runs SET status='active', saved_once=1 WHERE id=?")->execute([$r['id']]);
    $r['status'] = 'active';
    $r['saved_once'] = 1;
    next_question($pdo, $r, $uid, false);
    out(run_view($pdo, $r, reload_user($pdo, $uid)));
}

if ($action === 'start') {
    $run = active_run($pdo, $uid);
    if (!$run) {
        $hs = sync_hearts($pdo, $user);
        if ($hs['hearts'] <= 0)
            fail('Out of hearts! Wait 30 mins or refill now.', 402);
        $b = (int) $user['best_level'];
        $maxTier = max_unlocked_tier($b);
        $reqBody = body();
        $reqTier = isset($reqBody['tier']) ? (int) $reqBody['tier'] : $maxTier;
        if ($reqTier < 1)
            $reqTier = 1;
        if ($reqTier > $maxTier)
            $reqTier = $maxTier; // Enforce unlock ceiling server-side
        $reqCats = is_array($reqBody['categories'] ?? null) ? array_values(array_intersect($reqBody['categories'], CATEGORIES)) : [];
        if (user_country_code($user) !== 'NG') {
            $reqCats = array_values(array_filter($reqCats, fn($c) => !in_array($c, NG_ONLY_CATEGORIES, true)));
        }
        $startLevel = (int) ladder_tier_meta($reqTier)['startLevel'];
        $chosenCatsJson = $reqCats ? json_encode($reqCats, JSON_UNESCAPED_UNICODE) : '';
        $pdo->prepare('INSERT INTO trivia_runs (user_id,level,started_at,start_level,start_best,chosen_categories,chosen_tier) VALUES (?,?,?,?,?,?,?)')
            ->execute([$uid, $startLevel, time(), $startLevel, $b, $chosenCatsJson, $reqTier]);
        $run = $pdo->query('SELECT * FROM trivia_runs WHERE id=' . $pdo->lastInsertId())->fetch();
    } elseif ((int) ($run['start_level'] ?? 0) <= 0) {
        $pdo->prepare('UPDATE trivia_runs SET start_level=?, start_best=? WHERE id=?')->execute([max(1, (int) $run['level']), (int) $user['best_level'], $run['id']]);
        $run['start_level'] = max(1, (int) $run['level']);
        $run['start_best'] = (int) $user['best_level'];
    }
    if ((int) ($run['checkpoint_ready'] ?? 0) === 1) {
        // The next question is queued, but the player must bank or push first.
    } elseif (!$run['cur_qid'])
        next_question($pdo, $run, $uid);
    elseif (empty($run['cur_started'])) {
        $now = time();
        $pdo->prepare('UPDATE trivia_runs SET cur_started=? WHERE id=?')->execute([$now, $run['id']]);
        $run['cur_started'] = $now;
    }
    out(run_view($pdo, $run, reload_user($pdo, $uid)));
}

if ($action === 'daily_status') {
    out(daily_state($pdo, daily_attempt($pdo, $uid), reload_user($pdo, $uid)));
}

if ($action === 'daily_start') {
    $day = date('Y-m-d');
    $b = body();
    $expected = $b['index'] ?? null;
    $attempt = daily_attempt($pdo, $uid);
    if (!$attempt) {
        $qids = daily_set($pdo, user_country_code($user));
        $ins = $pdo->prepare('INSERT OR IGNORE INTO daily_attempts (user_id,day,qids,answers,current_index,cur_started,status,correct_count,earned,created_at) VALUES (?,?,?,?,?,?,?,?,?,?)');
        $ins->execute([$uid, $day, json_encode($qids), '[]', 0, time(), 'in_progress', 0, 0, time()]);
        $attempt = daily_attempt($pdo, $uid);
        if (!$attempt)
            fail('Could not start the Daily Challenge', 500);
    } else {
        if ($expected !== null && (int) $expected !== (int) $attempt['current_index'])
            fail('This question was already answered', 409);
        if ($attempt['status'] === 'in_progress' && empty($attempt['cur_started'])) {
            $now = time();
            $pdo->prepare('UPDATE daily_attempts SET cur_started=? WHERE id=?')->execute([$now, $attempt['id']]);
            $attempt['cur_started'] = $now;
        }
    }
    out(daily_state($pdo, $attempt, reload_user($pdo, $uid)));
}

if ($action === 'daily_answer') {
    $attempt = daily_attempt($pdo, $uid);
    if (!$attempt)
        fail('Start the Daily Challenge first', 409);
    if ($attempt['status'] === 'completed')
        fail('Daily Challenge already completed today', 409);
    $b = body();
    $choice = $b['choice'] ?? null;
    if (!is_int($choice) || $choice < 0 || $choice > 3)
        fail('Bad choice');
    $qids = json_decode($attempt['qids'], true) ?: [];
    $idx = (int) $attempt['current_index'];
    if (isset($b['index']) && (int) $b['index'] !== $idx)
        fail('This question was already answered', 409);
    $qid = (int) ($qids[$idx] ?? 0);
    $st = $pdo->prepare('SELECT * FROM trivia_questions WHERE id=?');
    $st->execute([$qid]);
    $q = $st->fetch();
    if (!$q)
        fail('Daily Challenge question unavailable', 503);
    $correctPos = (int) $q['answer'];
    $started = (int) $attempt['cur_started'];
    $timedOut = !empty($b['timeout']) || $started <= 0 || (time() - $started) > QUESTION_SECONDS + 3;
    $right = !$timedOut && $choice === $correctPos;
    $earned = $right ? DAILY_CORRECT_COINS : 0;
    $answers = json_decode($attempt['answers'] ?: '[]', true) ?: [];
    $answers[] = ['qid' => $qid, 'choice' => $choice, 'correct' => $right, 'timedOut' => $timedOut];
    $newIndex = $idx + 1;
    $completed = $newIndex >= DAILY_QUESTIONS;
    $bonus = $completed ? DAILY_COMPLETE_BONUS : 0;
    $newEarned = (int) $attempt['earned'] + $earned + $bonus;
    // The current_index guard makes duplicate/concurrent submissions harmless.
    $upd = $pdo->prepare('UPDATE daily_attempts SET answers=?, current_index=?, cur_started=?, status=?, correct_count=correct_count+?, earned=?, completed_at=? WHERE id=? AND current_index=?');
    $upd->execute([
        json_encode($answers),
        $newIndex,
        $completed ? time() : 0,
        $completed ? 'completed' : 'in_progress',
        $right ? 1 : 0,
        $newEarned,
        $completed ? time() : null,
        $attempt['id'],
        $idx
    ]);
    if ($upd->rowCount() !== 1)
        fail('This question was already answered', 409);
    $prevWeekly = weekly_score_for($pdo, $uid);
    if ($earned > 0)
        credit($pdo, $uid, $earned, 'daily_correct');
    if ($completed) {
        credit($pdo, $uid, DAILY_COMPLETE_BONUS, 'daily_complete');
        daily_streak_update($pdo, $uid);
    }
    if ($earned > 0) {
        $newWeekly = weekly_score_for($pdo, $uid);
        try {
            check_rank_drops($pdo, $user, $prevWeekly, $newWeekly, $dataDir);
        } catch (Throwable $e) { /* best-effort alert */
        }
    }
    $masteryUp = update_category_mastery($pdo, $uid, (string) $q['category'], $right);
    $res = ['correct' => $right, 'correctIndex' => $correctPos, 'timedOut' => $timedOut, 'earned' => $earned + $bonus];
    if ($masteryUp)
        $res['masteryUp'] = $masteryUp;
    $opts = json_decode($q['options'], true) ?: [];
    $correctAnswer = $opts[$correctPos] ?? '';
    $res['explanation'] = trim((string) ($q['explanation'] ?? ''));
    if ($res['explanation'] === '')
        $res['explanation'] = $correctAnswer !== '' ? "The correct answer is: $correctAnswer" : '';
    $res['source'] = trim((string) ($q['source'] ?? ''));
    $res['sourceUrl'] = trim((string) ($q['source_url'] ?? ''));
    if ($res['sourceUrl'] !== '' && !preg_match('#^https?://#i', $res['sourceUrl']))
        $res['sourceUrl'] = '';
    if ($completed)
        $res['completed'] = true;
    $attempt = daily_attempt($pdo, $uid);
    $res['state'] = daily_state($pdo, $attempt, reload_user($pdo, $uid));
    out($res);
}

if ($action === 'friend_messages') {
    $withId = trim((string) ($_GET['with'] ?? ''));
    if ($withId === '' || $withId === $uid)
        fail('Pick a friend');
    [$a, $bId] = friend_pair($uid, $withId);
    $fst = $pdo->prepare("SELECT status FROM trivia_friendships WHERE user_a=? AND user_b=? LIMIT 1");
    $fst->execute([$a, $bId]);
    $isFriend = (($fst->fetchColumn() ?: '') === 'accepted');
    if (!$isFriend) {
        $admCheck = $pdo->prepare('SELECT 1 FROM friend_messages WHERE ((sender_id=? AND recipient_id=?) OR (sender_id=? AND recipient_id=?)) AND COALESCE(is_admin,0)=1 LIMIT 1');
        $admCheck->execute([$uid, $withId, $withId, $uid]);
        if (!$admCheck->fetchColumn() && !is_admin_email($user['email'] ?? '')) {
            fail('Quick Chat is for accepted friends only', 403);
        }
    }
    $now = time();
    $pdo->prepare('UPDATE friend_messages SET read_at=? WHERE sender_id=? AND recipient_id=? AND read_at=0')->execute([$now, $withId, $uid]);
    $st = $pdo->prepare('SELECT id, sender_id, body, COALESCE(is_admin,0) AS is_admin, created_at FROM friend_messages WHERE (sender_id=? AND recipient_id=?) OR (sender_id=? AND recipient_id=?) ORDER BY id DESC LIMIT 40');
    $st->execute([$uid, $withId, $withId, $uid]);
    $rows = array_reverse($st->fetchAll());
    out([
        'messages' => array_map(fn($r) => [
            'id' => (int) $r['id'],
            'isMe' => (string) $r['sender_id'] === $uid,
            'isAdmin' => (int) ($r['is_admin'] ?? 0) === 1,
            'body' => (string) $r['body'],
            'createdAt' => (int) $r['created_at'],
        ], $rows)
    ]);
}

if ($action === 'friend_message_send') {
    $b = body();
    $to = trim((string) ($b['to'] ?? ''));
    $msg = trim((string) ($b['body'] ?? ''));
    if ($to === '' || $to === $uid)
        fail('Pick a friend');
    if ($msg === '')
        fail('Write a short message first');
    $len = function_exists('mb_strlen') ? mb_strlen($msg) : strlen($msg);
    if ($len > 120)
        fail('Keep messages short (max 120 characters)');
    [$a, $bId] = friend_pair($uid, $to);
    $fst = $pdo->prepare("SELECT status FROM trivia_friendships WHERE user_a=? AND user_b=? LIMIT 1");
    $fst->execute([$a, $bId]);
    $isFriend = (($fst->fetchColumn() ?: '') === 'accepted');
    if (!$isFriend) {
        $admCheck = $pdo->prepare('SELECT 1 FROM friend_messages WHERE ((sender_id=? AND recipient_id=?) OR (sender_id=? AND recipient_id=?)) AND COALESCE(is_admin,0)=1 LIMIT 1');
        $admCheck->execute([$uid, $to, $to, $uid]);
        if (!$admCheck->fetchColumn() && !is_admin_email($user['email'] ?? '')) {
            fail('Quick Chat is for accepted friends only', 403);
        }
    }
    $now = time();
    $pdo->prepare('INSERT INTO friend_messages (sender_id, recipient_id, body, is_admin, read_at, created_at) VALUES (?,?,?,0,0,?)')
        ->execute([$uid, $to, $msg, $now]);
    $mid = (int) $pdo->lastInsertId();
    // If the player is replying to an Admin support thread, reopen their latest resolved feedback so Admin sees it
    try {
        $isReplyingToAdmin = false;
        if (!is_admin_email($user['email'] ?? '')) {
            $admCheck2 = $pdo->prepare('SELECT 1 FROM friend_messages WHERE sender_id=? AND recipient_id=? AND COALESCE(is_admin,0)=1 LIMIT 1');
            $admCheck2->execute([$to, $uid]);
            $isReplyingToAdmin = (bool) $admCheck2->fetchColumn();
        }
        if ($isReplyingToAdmin) {
            $fbSt = $pdo->prepare("SELECT id, message FROM trivia_feedback WHERE user_id=? AND status='resolved' ORDER BY id DESC LIMIT 1");
            $fbSt->execute([$uid]);
            if ($fbRow = $fbSt->fetch()) {
                $updatedBody = rtrim((string) $fbRow['message']) . "\n\n[Player reply]: " . $msg;
                $pdo->prepare("UPDATE trivia_feedback SET status='open', message=? WHERE id=?")->execute([$updatedBody, (int) $fbRow['id']]);
            }
        }
    } catch (Throwable $e) { /* best-effort */
    }
    // Auto-trim to last 50 messages per friend pair
    $pdo->prepare('DELETE FROM friend_messages WHERE ((sender_id=? AND recipient_id=?) OR (sender_id=? AND recipient_id=?)) AND id NOT IN (SELECT id FROM friend_messages WHERE (sender_id=? AND recipient_id=?) OR (sender_id=? AND recipient_id=?) ORDER BY id DESC LIMIT 50)')
        ->execute([$uid, $to, $to, $uid, $uid, $to, $to, $uid]);
    $first = explode(' ', trim((string) ($user['name'] ?? '')))[0] ?: 'Your friend';
    $resp = ['ok' => true, 'message' => ['id' => $mid, 'isMe' => true, 'body' => $msg, 'createdAt' => $now]];
    out_and_defer($resp, function () use ($pdo, $to, $first, $msg, $dataDir, $now) {
        $recent = $pdo->prepare("SELECT 1 FROM rank_alerts WHERE user_id=? AND kind='chat' AND title=? AND sent_at>=? LIMIT 1");
        $title = "💬 $first";
        $recent->execute([$to, $title, $now - 120]);
        if (!$recent->fetch()) {
            send_push_alert($pdo, $to, $title, $msg, $dataDir, false, 'chat');
        }
    });
}

if ($action === 'send_gift') {
    $b = body();
    $to = trim((string) ($b['to'] ?? ''));
    $kind = strtolower(trim((string) ($b['kind'] ?? '')));
    $note = trim((string) ($b['note'] ?? ''));
    if (function_exists('mb_substr'))
        $note = mb_substr($note, 0, 60);
    else
        $note = substr($note, 0, 60);
    if ($to === '' || $to === $uid)
        fail('Pick another player to gift');
    $tSt = $pdo->prepare('SELECT * FROM trivia_users WHERE id=?');
    $tSt->execute([$to]);
    $recip = $tSt->fetch();
    if (!$recip)
        fail('Player not found', 404);
    [$a, $bId] = friend_pair($uid, $to);
    $fst = $pdo->prepare('SELECT status FROM trivia_friendships WHERE user_a=? AND user_b=? LIMIT 1');
    $fst->execute([$a, $bId]);
    if (($fst->fetchColumn() ?: '') === 'blocked')
        fail('You cannot send gifts to this player', 403);

    $now = time();
    $dayStart = strtotime('today');
    $first = explode(' ', trim((string) ($user['name'] ?? '')))[0] ?: 'A player';
    $label = '';
    $amount = 0;

    if ($kind === 'heart') {
        $pairCnt = $pdo->prepare("SELECT COUNT(*) FROM player_gifts WHERE sender_id=? AND recipient_id=? AND kind='heart' AND created_at>=?");
        $pairCnt->execute([$uid, $to, $dayStart]);
        if ((int) $pairCnt->fetchColumn() >= 1)
            fail('You already sent this player a free Heart today!', 429);
        $sentCnt = $pdo->prepare("SELECT COUNT(*) FROM player_gifts WHERE sender_id=? AND kind='heart' AND created_at>=?");
        $sentCnt->execute([$uid, $dayStart]);
        if ((int) $sentCnt->fetchColumn() >= 5)
            fail('Daily free Heart limit reached (5/day). Come back tomorrow!', 429);
        $recCnt = $pdo->prepare("SELECT COUNT(*) FROM player_gifts WHERE recipient_id=? AND kind='heart' AND created_at>=?");
        $recCnt->execute([$to, $dayStart]);
        if ((int) $recCnt->fetchColumn() >= 5)
            fail('This player has already received 5 gift Hearts today!', 429);
        $hs = sync_hearts($pdo, $recip);
        $newH = min(MAX_HEARTS + 3, (int) $hs['hearts'] + 1);
        $pdo->prepare('UPDATE trivia_users SET hearts=? WHERE id=?')->execute([$newH, $to]);
        $label = '❤️ Free Heart';
        $amount = 1;
    } elseif ($kind === 'lifeline') {
        $cost = 50;
        if (balance($pdo, $uid) < $cost)
            fail("You need $cost points to gift a Free Lifeline", 402);
        credit($pdo, $uid, -$cost, 'gift_lifeline_sent');
        $pdo->prepare('UPDATE trivia_users SET free_lifelines=free_lifelines+1 WHERE id=?')->execute([$to]);
        $label = '⚡ Free Lifeline';
        $amount = 1;
    } elseif ($kind === 'prop') {
        $allowedProps = ['🏆 Respect', '🔥 On Fire', '☕ Coffee', '👑 Crown', '👏 Clap'];
        $propLabel = trim((string) ($b['label'] ?? '🏆 Respect'));
        if (!in_array($propLabel, $allowedProps, true))
            $propLabel = '🏆 Respect';
        $cost = 25;
        if (balance($pdo, $uid) < $cost)
            fail("You need $cost points to send $propLabel", 402);
        credit($pdo, $uid, -$cost, 'gift_prop_sent');
        $label = $propLabel;
        $amount = $cost;
    } elseif ($kind === 'points') {
        $pts = (int) ($b['amount'] ?? 0);
        if (!in_array($pts, [50, 100, 250], true))
            fail('Pick 50, 100, or 250 points');
        if (balance($pdo, $uid) < $pts)
            fail("You don't have enough points to gift $pts pts", 402);
        credit($pdo, $uid, -$pts, 'gift_points_sent');
        // Reason 'gift_points_received' is intentionally excluded from weekly_board_rows so weekly prizes can't be gamed!
        credit($pdo, $to, $pts, 'gift_points_received');
        $label = "⭐ {$pts} Points";
        $amount = $pts;
    } else {
        fail('Unknown gift type');
    }

    $pdo->prepare('INSERT INTO player_gifts (sender_id, recipient_id, kind, amount, label, note, created_at) VALUES (?,?,?,?,?,?,?)')
        ->execute([$uid, $to, $kind, $amount, $label, $note, $now]);
    $pTitle = "🎁 $first sent you $label!";
    $pBody = $note !== '' ? "\"$note\"" : "Open 3VIA-GO to see your gift from $first.";
    $resp = ['ok' => true, 'label' => $label, 'user' => public_user($pdo, reload_user($pdo, $uid))];
    out_and_defer($resp, function () use ($pdo, $to, $pTitle, $pBody, $dataDir) {
        send_push_alert($pdo, $to, $pTitle, $pBody, $dataDir, false, 'gift');
    });
}

if ($action === 'friends_list') {
    $st = $pdo->prepare("SELECT f.id AS request_id, f.created_at AS requested_at, u.*
        FROM trivia_friendships f
        JOIN trivia_users u ON u.id = CASE WHEN f.user_a=? THEN f.user_b ELSE f.user_a END
        WHERE (f.user_a=? OR f.user_b=?) AND f.status='accepted'
        ORDER BY u.last_seen DESC, u.name COLLATE NOCASE LIMIT 200");
    $st->execute([$uid, $uid, $uid]);
    $unreadMap = [];
    $uSt = $pdo->prepare('SELECT sender_id, COUNT(*) c FROM friend_messages WHERE recipient_id=? AND read_at=0 GROUP BY sender_id');
    $uSt->execute([$uid]);
    foreach ($uSt->fetchAll() as $ur)
        $unreadMap[(string) $ur['sender_id']] = (int) $ur['c'];
    $friends = array_map(fn($r) => friend_user_payload($r) + ['unreadMessages' => $unreadMap[(string) $r['id']] ?? 0], $st->fetchAll());
    // Also surface any 3VIA-GO Admin support threads in Chats inbox even if not friends
    $friendIds = array_column($friends, 'id');
    $admSt = $pdo->prepare("SELECT DISTINCT m.sender_id, u.*
        FROM friend_messages m
        JOIN trivia_users u ON u.id=m.sender_id
        WHERE m.recipient_id=? AND COALESCE(m.is_admin,0)=1 AND m.sender_id<>?");
    $admSt->execute([$uid, $uid]);
    foreach ($admSt->fetchAll() as $ar) {
        $aid = (string) $ar['id'];
        if (in_array($aid, $friendIds, true)) {
            foreach ($friends as &$fr) {
                if ($fr['id'] === $aid)
                    $fr['isAdminSupport'] = true;
            }
            unset($fr);
        } else {
            array_unshift($friends, [
                'id' => $aid,
                'name' => '3VIA-GO Admin',
                'avatar' => (string) ($ar['avatar'] ?? ''),
                'online' => user_is_online((int) ($ar['last_seen'] ?? 0)),
                'isAdminSupport' => true,
                'unreadMessages' => $unreadMap[$aid] ?? 0,
            ]);
            $friendIds[] = $aid;
        }
    }

    $st = $pdo->prepare("SELECT f.id AS request_id, f.created_at AS requested_at, u.*
        FROM trivia_friendships f
        JOIN trivia_users u ON u.id = CASE WHEN f.user_a=? THEN f.user_b ELSE f.user_a END
        WHERE (f.user_a=? OR f.user_b=?) AND f.status='pending' AND f.requested_by<>?
        ORDER BY f.id DESC");
    $st->execute([$uid, $uid, $uid, $uid]);
    $incoming = array_map(fn($r) => ['requestId' => (int) $r['request_id'], 'user' => friend_user_payload($r), 'createdAt' => (int) $r['requested_at']], $st->fetchAll());

    $st = $pdo->prepare("SELECT f.id AS request_id, f.created_at AS requested_at, u.*
        FROM trivia_friendships f
        JOIN trivia_users u ON u.id = CASE WHEN f.user_a=? THEN f.user_b ELSE f.user_a END
        WHERE (f.user_a=? OR f.user_b=?) AND f.status='pending' AND f.requested_by=?
        ORDER BY f.id DESC");
    $st->execute([$uid, $uid, $uid, $uid]);
    $outgoing = array_map(fn($r) => ['requestId' => (int) $r['request_id'], 'user' => friend_user_payload($r), 'createdAt' => (int) $r['requested_at']], $st->fetchAll());

    out(['friends' => $friends, 'incoming' => $incoming, 'outgoing' => $outgoing, 'code' => ensure_ref_code($pdo, $user)]);
}

if ($action === 'friend_request') {
    $b = body();
    $target = null;
    if (!empty($b['userId'])) {
        $st = $pdo->prepare('SELECT * FROM trivia_users WHERE id=?');
        $st->execute([(string) $b['userId']]);
        $target = $st->fetch();
    } elseif (!empty($b['code'])) {
        $code = strtoupper(preg_replace('/[^A-Za-z0-9]/', '', (string) $b['code']));
        if ($code !== '') {
            $st = $pdo->prepare('SELECT * FROM trivia_users WHERE ref_code=?');
            $st->execute([$code]);
            $target = $st->fetch();
        }
    }
    if (!$target)
        fail('Player not found', 404);
    if ($target['id'] === $uid)
        fail('That is your own friend code');
    [$a, $bId] = friend_pair($uid, $target['id']);
    $st = $pdo->prepare('SELECT * FROM trivia_friendships WHERE user_a=? AND user_b=? LIMIT 1');
    $st->execute([$a, $bId]);
    $existing = $st->fetch();
    $now = time();
    if ($existing) {
        if ($existing['status'] === 'accepted')
            fail('You are already friends');
        if ($existing['status'] === 'blocked')
            fail('Unable to send a friend request');
        if ($existing['status'] === 'pending') {
            if ($existing['requested_by'] === $uid)
                fail('Friend request already sent');
            $pdo->prepare("UPDATE trivia_friendships SET status='accepted', updated_at=? WHERE id=?")->execute([$now, $existing['id']]);
            $myFirst = explode(' ', trim((string) $user['name']))[0] ?: 'A player';
            try {
                send_push_alert($pdo, $target['id'], '✅ Friend request accepted', "$myFirst accepted your friend request on 3VIA-GO.", $dataDir, false, 'friend_accept');
            } catch (Throwable $e) { /* best effort */
            }
            out(['ok' => true, 'status' => 'accepted', 'friendRequests' => friend_request_count($pdo, $uid)]);
        }
        $pdo->prepare("UPDATE trivia_friendships SET requested_by=?, status='pending', blocked_by='', updated_at=? WHERE id=?")->execute([$uid, $now, $existing['id']]);
    } else {
        $pdo->prepare('INSERT INTO trivia_friendships (user_a,user_b,requested_by,status,blocked_by,created_at,updated_at) VALUES (?,?,?,?,?,?,?)')
            ->execute([$a, $bId, $uid, 'pending', '', $now, $now]);
    }
    $myFirst = explode(' ', trim((string) $user['name']))[0] ?: 'A player';
    try {
        send_push_alert($pdo, $target['id'], '👥 New friend request', "$myFirst wants to be friends on 3VIA-GO. Open Friends to accept.", $dataDir, false, 'friend_request');
    } catch (Throwable $e) { /* best effort */
    }
    out(['ok' => true, 'status' => 'pending', 'friendRequests' => friend_request_count($pdo, $uid)]);
}

if ($action === 'friend_respond') {
    $b = body();
    $id = (int) ($b['id'] ?? 0);
    $act = strtolower((string) ($b['action'] ?? ''));
    if ($id <= 0 || !in_array($act, ['accept', 'decline', 'block'], true))
        fail('Bad request');
    $st = $pdo->prepare("SELECT * FROM trivia_friendships WHERE id=? AND status='pending'");
    $st->execute([$id]);
    $fr = $st->fetch();
    if (!$fr)
        fail('Friend request not found', 404);
    if ($fr['requested_by'] === $uid)
        fail('You cannot respond to your own request');
    if ($fr['user_a'] !== $uid && $fr['user_b'] !== $uid)
        fail('Friend request not found', 404);
    $now = time();
    if ($act === 'accept') {
        $pdo->prepare("UPDATE trivia_friendships SET status='accepted', updated_at=? WHERE id=?")->execute([$now, $id]);
        $myFirst = explode(' ', trim((string) $user['name']))[0] ?: 'A player';
        try {
            send_push_alert($pdo, $fr['requested_by'], '✅ Friend request accepted', "$myFirst accepted your friend request on 3VIA-GO.", $dataDir, false, 'friend_accept');
        } catch (Throwable $e) { /* best effort */
        }
        out(['ok' => true, 'status' => 'accepted', 'friendRequests' => friend_request_count($pdo, $uid)]);
    }
    if ($act === 'decline') {
        $pdo->prepare("UPDATE trivia_friendships SET status='declined', updated_at=? WHERE id=?")->execute([$now, $id]);
        out(['ok' => true, 'status' => 'declined', 'friendRequests' => friend_request_count($pdo, $uid)]);
    }
    $pdo->prepare("UPDATE trivia_friendships SET status='blocked', blocked_by=?, updated_at=? WHERE id=?")->execute([$uid, $now, $id]);
    out(['ok' => true, 'status' => 'blocked', 'friendRequests' => friend_request_count($pdo, $uid)]);
}

if ($action === 'friend_remove') {
    $b = body();
    $id = (int) ($b['id'] ?? 0);
    $targetId = (string) ($b['userId'] ?? '');
    if ($id > 0) {
        $st = $pdo->prepare("SELECT * FROM trivia_friendships WHERE id=? AND status='accepted' AND (user_a=? OR user_b=?)");
        $st->execute([$id, $uid, $uid]);
        $fr = $st->fetch();
    } elseif ($targetId !== '') {
        [$a, $bId] = friend_pair($uid, $targetId);
        $st = $pdo->prepare("SELECT * FROM trivia_friendships WHERE user_a=? AND user_b=? AND status='accepted'");
        $st->execute([$a, $bId]);
        $fr = $st->fetch();
    } else {
        fail('Bad request');
    }
    if (!$fr)
        fail('Friend not found', 404);
    $pdo->prepare('DELETE FROM trivia_friendships WHERE id=?')->execute([$fr['id']]);
    out(['ok' => true]);
}

if ($action === 'friend_block') {
    $b = body();
    $targetId = (string) ($b['userId'] ?? '');
    if ($targetId === '' || $targetId === $uid)
        fail('Bad request');
    $st = $pdo->prepare('SELECT id FROM trivia_users WHERE id=?');
    $st->execute([$targetId]);
    if (!$st->fetch())
        fail('Player not found', 404);
    [$a, $bId] = friend_pair($uid, $targetId);
    $now = time();
    $pdo->prepare("INSERT INTO trivia_friendships (user_a,user_b,requested_by,status,blocked_by,created_at,updated_at) VALUES (?,?,?,?,?,?,?)
        ON CONFLICT(user_a,user_b) DO UPDATE SET status='blocked', blocked_by=excluded.blocked_by, updated_at=excluded.updated_at")
        ->execute([$a, $bId, $uid, 'blocked', $uid, $now, $now]);
    out(['ok' => true]);
}

if ($action === 'friend_help_inbox') {
    $now = time();
    $expSt = $pdo->prepare("SELECT * FROM friend_help_requests WHERE helper_id=? AND status='pending' AND expires_at<=?");
    $expSt->execute([$uid, $now]);
    foreach ($expSt->fetchAll() as $expRow) {
        $pdo->prepare("UPDATE friend_help_requests SET status='expired' WHERE id=?")->execute([(int) $expRow['id']]);
        settle_help_request_pauses($pdo, $expRow, $now);
    }
    $st = $pdo->prepare("SELECT h.id, h.requester_id, h.mode, h.seconds_added, h.created_at, h.expires_at, h.order_json, h.removed_json, h.helper_run_id,
            u.name AS requester_name, u.avatar AS requester_avatar, u.last_seen AS requester_last_seen,
            u.best_level AS requester_best, u.total_correct AS requester_total, u.state AS requester_state,
            q.category, q.question, q.options
        FROM friend_help_requests h
        JOIN trivia_users u ON u.id=h.requester_id
        JOIN trivia_questions q ON q.id=h.qid
        WHERE h.helper_id=? AND h.status='pending' AND h.expires_at>?
        ORDER BY h.id DESC LIMIT 5");
    $st->execute([$uid, $now]);
    $list = [];
    $activeHelperRun = active_run($pdo, $uid);
    foreach ($st->fetchAll() as $r) {
        // If helper started a question after the help request arrived, pause their timer for the remaining help window
        if ($activeHelperRun && empty($r['helper_run_id'])) {
            $remCap = max(1, (int) $r['expires_at'] - $now);
            if (pause_run_timer($pdo, (int) $activeHelperRun['id'], $remCap, $now)) {
                $pdo->prepare('UPDATE friend_help_requests SET helper_run_id=? WHERE id=?')->execute([(int) $activeHelperRun['id'], (int) $r['id']]);
                $activeHelperRun = active_run($pdo, $uid);
            }
        }
        $opts = json_decode($r['options'], true) ?: [];
        $order = json_decode($r['order_json'] ?: '[]', true) ?: [0, 1, 2, 3];
        $removed = json_decode($r['removed_json'] ?: '[]', true) ?: [];
        $shown = [];
        foreach ($order as $pos => $orig) {
            if (!isset($opts[$orig]))
                continue;
            $shown[] = ['text' => $opts[$orig], 'removed' => in_array($pos, $removed)];
        }
        $list[] = [
            'id' => (int) $r['id'],
            'mode' => (string) $r['mode'],
            'requester' => friend_user_payload([
                'id' => $r['requester_id'],
                'name' => $r['requester_name'],
                'avatar' => $r['requester_avatar'],
                'last_seen' => $r['requester_last_seen'],
                'best_level' => $r['requester_best'],
                'total_correct' => $r['requester_total'],
                'state' => $r['requester_state'],
            ]),
            'category' => (string) $r['category'],
            'question' => (string) $r['question'],
            'options' => $shown,
            'secondsAdded' => (int) $r['seconds_added'],
            'secondsLeft' => max(0, (int) $r['expires_at'] - $now),
            'createdAt' => (int) $r['created_at'],
        ];
    }
    $helperRunView = $activeHelperRun ? run_view($pdo, $activeHelperRun, reload_user($pdo, $uid)) : null;
    out(['requests' => $list, 'run' => $helperRunView]);
}

if ($action === 'friend_help_answer') {
    $b = body();
    $id = (int) ($b['id'] ?? 0);
    $choice = $b['choice'] ?? null;
    if ($id <= 0 || !is_int($choice) || $choice < 0 || $choice > 3)
        fail('Bad choice');
    $st = $pdo->prepare("SELECT * FROM friend_help_requests WHERE id=? AND helper_id=? AND status='pending'");
    $st->execute([$id, $uid]);
    $h = $st->fetch();
    if (!$h)
        fail('Help request not found or already answered', 404);
    $now = time();
    if ((int) $h['expires_at'] <= $now) {
        $pdo->prepare("UPDATE friend_help_requests SET status='expired' WHERE id=?")->execute([$id]);
        settle_help_request_pauses($pdo, $h, $now);
        fail('This help request has expired', 409);
    }
    $removed = json_decode($h['removed_json'] ?: '[]', true) ?: [];
    if (in_array($choice, $removed, true))
        fail('That option is no longer available');
    $upd = $pdo->prepare("UPDATE friend_help_requests SET status='answered', answer_index=?, answered_at=? WHERE id=? AND status='pending'");
    $upd->execute([$choice, $now, $id]);
    if ($upd->rowCount() !== 1)
        fail('This help request was already answered', 409);
    settle_help_request_pauses($pdo, $h, $now);
    $helperRun = active_run($pdo, $uid);
    out(['ok' => true, 'run' => $helperRun ? run_view($pdo, $helperRun, reload_user($pdo, $uid)) : null]);
}

if ($action === 'friend_help_decline') {
    $id = (int) (body()['id'] ?? 0);
    if ($id <= 0)
        fail('Bad request');
    $st = $pdo->prepare("SELECT * FROM friend_help_requests WHERE id=? AND helper_id=? AND status='pending'");
    $st->execute([$id, $uid]);
    $h = $st->fetch();
    if (!$h)
        fail('Help request not found', 404);
    $upd = $pdo->prepare("UPDATE friend_help_requests SET status='declined' WHERE id=? AND helper_id=? AND status='pending'");
    $upd->execute([$id, $uid]);
    settle_help_request_pauses($pdo, $h, time());
    $helperRun = active_run($pdo, $uid);
    out(['ok' => true, 'run' => $helperRun ? run_view($pdo, $helperRun, reload_user($pdo, $uid)) : null]);
}

if ($action === 'save_me') {
    if (active_run($pdo, $uid))
        fail('Finish your current run first', 409);
    if (balance($pdo, $uid) < SAVE_ME_COST)
        fail('Not enough coins to save this run', 402);
    $now = time();
    $st = $pdo->prepare("SELECT * FROM trivia_runs WHERE user_id=? AND status='lost' AND save_available=1 AND save_used=0 AND save_deadline>=? ORDER BY id DESC LIMIT 1");
    $st->execute([$uid, $now]);
    $run = $st->fetch();
    if (!$run)
        fail('Save Me expired. Start a new run when you are ready.', 409);
    $upd = $pdo->prepare("UPDATE trivia_runs SET status='active', save_available=0, save_used=1, save_deadline=0, ended_at=0, combo=0, next_mult=0, checkpoint_ready=0, cur_qid=NULL, cur_started=0 WHERE id=? AND status='lost' AND save_available=1 AND save_used=0 AND save_deadline>=?");
    $upd->execute([$run['id'], $now]);
    if ($upd->rowCount() !== 1)
        fail('Save Me expired. Start a new run when you are ready.', 409);
    credit($pdo, $uid, -SAVE_ME_COST, 'save_me');
    $fresh = reload_user($pdo, $uid);
    $hs = sync_hearts($pdo, $fresh);
    $newH = min(MAX_HEARTS, (int) $hs['hearts'] + 1);
    $pdo->prepare('UPDATE trivia_users SET hearts=?, hearts_updated_at=?, hearts_full_at=0 WHERE id=?')->execute([$newH, time(), $uid]);
    $run['status'] = 'active';
    $run['save_available'] = 0;
    $run['save_used'] = 1;
    $run['save_deadline'] = 0;
    $run['ended_at'] = 0;
    $run['combo'] = 0;
    $run['next_mult'] = 0;
    $run['checkpoint_ready'] = 0;
    $run['cur_qid'] = null;
    $run['cur_started'] = 0;
    next_question($pdo, $run, $uid, false);
    out(run_view($pdo, $run, reload_user($pdo, $uid)));
}

$run = active_run($pdo, $uid);
if (!$run)
    fail('No active run', 409);

if ($action === 'checkpoint_choice') {
    if ((int) ($run['checkpoint_ready'] ?? 0) !== 1)
        fail('No checkpoint to choose', 409);
    $choice = strtolower(trim((string) (body()['choice'] ?? '')));
    $cpLevel = (int) ($run['checkpoint_level'] ?? 0);
    if (!in_array($cpLevel, [5, 10], true))
        fail('No checkpoint to choose', 409);
    if ($choice === 'bank') {
        $bonus = checkpoint_bank_bonus($cpLevel);
        if ($bonus > 0)
            credit($pdo, $uid, $bonus, 'bank_L' . $cpLevel);
        $run['run_bank_bonus'] = (int) ($run['run_bank_bonus'] ?? 0) + $bonus;
        $run['checkpoint_ready'] = 0;
        $run['next_mult'] = 0;
        $pdo->prepare('UPDATE trivia_runs SET run_bank_bonus=?, checkpoint_ready=0, next_mult=0 WHERE id=?')
            ->execute([$run['run_bank_bonus'], $run['id']]);
        end_run($pdo, $run, $uid, 'banked');
        out(run_view($pdo, $run, reload_user($pdo, $uid)));
    }
    if ($choice !== 'push')
        fail('Pick bank or push');
    $run['checkpoint_ready'] = 0;
    $run['next_mult'] = CHECKPOINT_NEXT_MULT;
    $pdo->prepare('UPDATE trivia_runs SET checkpoint_ready=0, next_mult=? WHERE id=?')
        ->execute([CHECKPOINT_NEXT_MULT, $run['id']]);
    if (!$run['cur_qid'])
        next_question($pdo, $run, $uid, false);
    elseif (empty($run['cur_started'])) {
        $now = time();
        $pdo->prepare('UPDATE trivia_runs SET cur_started=? WHERE id=?')->execute([$now, $run['id']]);
        $run['cur_started'] = $now;
    }
    out(run_view($pdo, $run, reload_user($pdo, $uid)));
}

if ($action === 'friend_help_request') {
    $b = body();
    $mode = strtolower((string) ($b['mode'] ?? 'friend'));
    $qid = (int) ($run['cur_qid'] ?? 0);
    if (!$qid)
        fail('No question to ask help for', 409);
    if ((int) $run['cur_started'] <= 0)
        fail('Question not started', 409);
    $now = time();
    $st = $pdo->prepare('SELECT id FROM friend_help_requests WHERE run_id=? AND qid=? LIMIT 1');
    $st->execute([(int) $run['id'], $qid]);
    if ($st->fetch())
        fail('You already asked for help on this question', 409);
    $pause = run_pause_state($run, $now);
    $baseSec = question_seconds_for((int) $run['level']);
    $totalBefore = $baseSec + (int) ($run['cur_extra_sec'] ?? 0) + (int) ($run['cur_help_sec'] ?? 0);
    if ($pause['elapsed'] > $totalBefore + 3)
        fail('Too late to ask for help', 409);
    $usedSt = $pdo->prepare('SELECT COUNT(*) c FROM friend_help_requests WHERE run_id=?');
    $usedSt->execute([(int) $run['id']]);
    $helpUsed = (int) $usedSt->fetch()['c'];
    $cost = $helpUsed > 0 ? FRIEND_HELP_COST : 0;
    if ($cost > 0 && balance($pdo, $uid) < $cost)
        fail('Not enough coins', 402);
    $order = (string) ($run['cur_order'] ?: '[]');
    $removed = (string) ($run['cur_removed'] ?: '[]');
    $ins = $pdo->prepare('INSERT OR IGNORE INTO friend_help_requests (requester_id,helper_id,run_id,qid,mode,status,answer_index,seconds_added,order_json,removed_json,created_at,expires_at,answered_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)');
    if ($mode === 'share') {
        if ($pause['paused'])
            fail('Question is already paused', 409);
        $ins->execute([$uid, null, (int) $run['id'], $qid, 'share', 'shared', null, 0, $order, $removed, $now, $now + FRIEND_SHARE_PAUSE_SEC, null]);
        if ($ins->rowCount() !== 1)
            fail('You already asked for help on this question', 409);
        $pdo->prepare('UPDATE trivia_runs SET cur_pause_started=?, cur_paused_sec=?, cur_pause_cap=? WHERE id=?')
            ->execute([$now, $pause['effectivePaused'], FRIEND_SHARE_PAUSE_SEC, (int) $run['id']]);
        $run['cur_pause_started'] = $now;
        $run['cur_paused_sec'] = $pause['effectivePaused'];
        $run['cur_pause_cap'] = FRIEND_SHARE_PAUSE_SEC;
        if ($cost > 0)
            credit($pdo, $uid, -$cost, 'friend_help_share');
        out(run_view($pdo, $run, reload_user($pdo, $uid)));
    }
    if ($mode !== 'friend')
        fail('Bad help mode');
    $helperId = (string) ($b['helperId'] ?? '');
    if ($helperId === '')
        fail('Pick a friend');
    if ($helperId === $uid)
        fail('You cannot ask yourself');
    $st = $pdo->prepare('SELECT * FROM trivia_users WHERE id=?');
    $st->execute([$helperId]);
    $helper = $st->fetch();
    if (!$helper)
        fail('Friend not found', 404);
    [$a, $bId] = friend_pair($uid, $helperId);
    $st = $pdo->prepare("SELECT id FROM trivia_friendships WHERE user_a=? AND user_b=? AND status='accepted'");
    $st->execute([$a, $bId]);
    if (!$st->fetch())
        fail('You can only ask friends for help', 403);
    if ($pause['paused'])
        fail('Resume the question first', 409);
    $online = user_is_online((int) ($helper['last_seen'] ?? 0), $now);
    $seconds = $online ? FRIEND_HELP_ONLINE_SEC : FRIEND_HELP_OFFLINE_SEC;
    $newHelpSec = (int) ($run['cur_help_sec'] ?? 0) + $seconds;
    $expiresAt = $now + FRIEND_HELP_WAIT_SEC;
    $ins->execute([$uid, $helperId, (int) $run['id'], $qid, $online ? 'online' : 'offline', 'pending', null, $seconds, $order, $removed, $now, $expiresAt, null]);
    if ($ins->rowCount() !== 1)
        fail('You already asked for help on this question', 409);
    $helpId = (int) $pdo->lastInsertId();
    // Auto-pause requester's question timer for up to 15 seconds while waiting
    $pdo->prepare('UPDATE trivia_runs SET cur_help_sec=?, cur_pause_started=?, cur_paused_sec=?, cur_pause_cap=? WHERE id=?')
        ->execute([$newHelpSec, $now, $pause['effectivePaused'], FRIEND_HELP_WAIT_SEC, (int) $run['id']]);
    $run['cur_help_sec'] = $newHelpSec;
    $run['cur_pause_started'] = $now;
    $run['cur_paused_sec'] = $pause['effectivePaused'];
    $run['cur_pause_cap'] = FRIEND_HELP_WAIT_SEC;
    // If helper is also answering an active question, auto-pause their timer too!
    $helperRun = active_run($pdo, $helperId);
    if ($helperRun && pause_run_timer($pdo, (int) $helperRun['id'], FRIEND_HELP_WAIT_SEC, $now)) {
        $pdo->prepare('UPDATE friend_help_requests SET helper_run_id=? WHERE id=?')->execute([(int) $helperRun['id'], $helpId]);
    }
    if ($cost > 0)
        credit($pdo, $uid, -$cost, 'friend_help');
    $requesterFirst = explode(' ', trim((string) $user['name']))[0] ?: 'A player';
    try {
        send_push_alert($pdo, $helperId, '👥 Help request', "$requesterFirst needs help on a 3VIA-GO question. You have " . FRIEND_HELP_WAIT_SEC . "s to reply.", $dataDir, false, 'friend_help');
    } catch (Throwable $e) { /* best effort */
    }
    out(run_view($pdo, $run, reload_user($pdo, $uid)));
}

if ($action === 'friend_help_cancel') {
    $now = time();
    $qid = (int) ($run['cur_qid'] ?? 0);
    if ($qid > 0) {
        $st = $pdo->prepare("SELECT * FROM friend_help_requests WHERE run_id=? AND qid=? AND status='pending' ORDER BY id DESC LIMIT 1");
        $st->execute([(int) $run['id'], $qid]);
        $h = $st->fetch();
        if ($h) {
            $pdo->prepare("UPDATE friend_help_requests SET status='cancelled' WHERE id=?")->execute([(int) $h['id']]);
            settle_help_request_pauses($pdo, $h, $now);
        }
    }
    $freshRun = active_run($pdo, $uid) ?: $run;
    out(run_view($pdo, $freshRun, reload_user($pdo, $uid)));
}

if ($action === 'friend_help_resume') {
    $now = time();
    resume_run_timer($pdo, (int) $run['id'], $now);
    $pdo->prepare("UPDATE friend_help_requests SET status='resumed' WHERE run_id=? AND qid=? AND mode='share' AND status='shared'")->execute([(int) $run['id'], (int) $run['cur_qid']]);
    $freshRun = active_run($pdo, $uid) ?: $run;
    out(run_view($pdo, $freshRun, reload_user($pdo, $uid)));
}

function weekly_score_for($pdo, $uid)
{
    $st = $pdo->prepare("SELECT COALESCE(SUM(delta),0) s FROM coin_ledger WHERE user_id=? AND (reason LIKE 'correct_L%' OR reason='champion' OR reason='daily_correct') AND created_at>=?");
    $st->execute([$uid, week_start()]);
    return (int) $st->fetch()['s'];
}
function check_rank_drops($pdo, $actor, $prevScore, $newScore, $dataDir)
{
    if ($newScore <= $prevScore)
        return;
    $st = $pdo->prepare("SELECT u.id, u.email, u.name, u.notify_opt_in, u.last_seen, COALESCE(SUM(l.delta),0) AS score
        FROM coin_ledger l JOIN trivia_users u ON u.id=l.user_id
        WHERE (l.reason LIKE 'correct_L%' OR l.reason='champion' OR l.reason='daily_correct') AND l.created_at>=?
        GROUP BY l.user_id ORDER BY score DESC LIMIT 20");
    $st->execute([week_start()]);
    $board = $st->fetchAll();
    $actorFirst = explode(' ', trim((string) $actor['name']))[0] ?: 'Someone';
    $now = time();
    $cooldown = $now - RANK_PUSH_COOLDOWN;
    foreach ($board as $idx => $row) {
        if ($row['id'] === $actor['id'])
            continue;
        if ((int) ($row['last_seen'] ?? 0) >= $now - RANK_PUSH_OFFLINE_SEC)
            continue; // they are online; no alert needed
        $sc = (int) $row['score'];
        // Overtaken: their score was >= actor's old score and is now < actor's new score
        if ($sc >= $prevScore && $sc < $newScore) {
            $newRank = $idx + 1;
            $recent = $pdo->prepare("SELECT 1 FROM rank_alerts WHERE user_id=? AND kind='rank' AND sent_at>=? LIMIT 1");
            $recent->execute([$row['id'], $cooldown]);
            if ($recent->fetch())
                continue;
            $diff = $newScore - $sc;
            $title = "🔥 You dropped to #$newRank on 3VIA-GO!";
            $body = "While you were away, $actorFirst passed you on this week's leaderboard. You're only $diff points behind — jump back in and reclaim your spot.";
            // Always leave an in-app alert. Push/email delivery is only for players who opted in.
            try {
                record_rank_alert($pdo, $row['id'], $title, $body, 'rank');
            } catch (Throwable $e) { /* never break the answer flow */
            }
            if ((int) ($row['notify_opt_in'] ?? 0) === 1) {
                try {
                    deliver_push_alert($pdo, $row['id'], $title, $body, $dataDir, true);
                } catch (Throwable $e) { /* never break the answer flow */
                }
            }
        }
    }

    // Proactive FOMO Threat Alert: alert the player immediately above actor if gap <= 100 coins
    $above = null;
    $aboveRank = 0;
    foreach ($board as $idx => $row) {
        if ($idx >= 15)
            break;
        if ($row['id'] === $actor['id'])
            break;
        $sc = (int) $row['score'];
        if ($sc > $newScore) {
            $above = $row;
            $aboveRank = $idx + 1;
        }
    }
    if ($above) {
        $gap = (int) $above['score'] - $newScore;
        if ($gap > 0 && $gap <= 100 && (int) ($above['last_seen'] ?? 0) < $now - 180) {
            $threatCd = $now - 10800; // 3-hour cooldown per threatened player
            $recentThreat = $pdo->prepare("SELECT 1 FROM rank_alerts WHERE user_id=? AND kind='rank_threat' AND sent_at>=? LIMIT 1");
            $recentThreat->execute([$above['id'], $threatCd]);
            if (!$recentThreat->fetch()) {
                $variants = [
                    ["👀 Watch your back on 3VIA-GO!", "$actorFirst is just $gap points away from stealing your #$aboveRank spot! Jump in now and defend your throne."],
                    ["🔥 Your #$aboveRank spot is in danger!", "$actorFirst is heating up — only $gap points behind you right now! Play a quick round before they pass you."],
                    ["⚡ Rival closing in fast!", "$actorFirst is only $gap points behind your #$aboveRank spot on this week's leaderboard. Don't let them take it!"],
                ];
                [$tTitle, $tBody] = $variants[($now + $aboveRank) % count($variants)];
                try {
                    record_rank_alert($pdo, $above['id'], $tTitle, $tBody, 'rank_threat');
                } catch (Throwable $e) { /* ignore */
                }
                if ((int) ($above['notify_opt_in'] ?? 0) === 1) {
                    try {
                        deliver_push_alert($pdo, $above['id'], $tTitle, $tBody, $dataDir, false);
                    } catch (Throwable $e) { /* ignore */
                    }
                }
            }
        }
    }
}

if ($action === 'answer') {
    if ((int) ($run['checkpoint_ready'] ?? 0) === 1)
        fail('Bank or push at the checkpoint first', 409);
    if (empty($run['cur_qid']) || (int) ($run['cur_started'] ?? 0) <= 0)
        fail('Question not started', 409);
    $choice = body()['choice'] ?? null;
    if (!is_int($choice) || $choice < 0 || $choice > 3)
        fail('Bad choice');
    $q = $pdo->prepare('SELECT * FROM trivia_questions WHERE id=?');
    $q->execute([$run['cur_qid']]);
    $q = $q->fetch();
    $order = json_decode($run['cur_order'], true);
    $correctPos = array_search((int) $q['answer'], $order);
    $started = (int) $run['cur_started'];
    $pause = run_pause_state($run);
    $elapsed = $pause['elapsed'];
    $maxSec = question_seconds_for((int) $run['level']) + (int) ($run['cur_extra_sec'] ?? 0) + (int) ($run['cur_help_sec'] ?? 0);
    $timedOut = !empty(body()['timeout']) || ($started > 0 && $elapsed > $maxSec + 6);
    expire_help_requests($pdo, (int) $run['id'], (int) $run['cur_qid']);
    $right = !$timedOut && $choice === $correctPos;
    $res = ['correct' => $right, 'correctIndex' => $correctPos, 'timedOut' => $timedOut, 'earned' => 0, 'speedBonus' => 0, 'combo' => 0, 'comboBonus' => 0];
    $qOpts = json_decode($q['options'], true) ?: [];
    $correctAnswer = $qOpts[(int) $q['answer']] ?? '';
    $res['explanation'] = trim((string) ($q['explanation'] ?? ''));
    if ($res['explanation'] === '')
        $res['explanation'] = $correctAnswer !== '' ? "The correct answer is: $correctAnswer" : '';
    $res['source'] = trim((string) ($q['source'] ?? ''));
    $res['sourceUrl'] = trim((string) ($q['source_url'] ?? ''));
    if ($res['sourceUrl'] !== '' && !preg_match('#^https?://#i', $res['sourceUrl']))
        $res['sourceUrl'] = '';
    if ($right) {
        $chosenTier = (int) ($run['chosen_tier'] ?? 0);
        $earn = ladder_tier_points($chosenTier, (int) $run['level']);
        $speedBonus = ($elapsed <= SPEED_BONUS_SEC) ? SPEED_BONUS_COINS : 0;
        $combo = (int) ($run['combo'] ?? 0) + 1;
        $comboBonus = ($combo >= 3) ? COMBO_BONUS_COINS : 0;
        $baseEarn = $earn + $speedBonus + $comboBonus;
        $mult = max(1, (int) ($run['next_mult'] ?? 0));
        $doubleBonus = $mult > 1 ? $baseEarn * ($mult - 1) : 0;
        $totalEarn = $baseEarn + $doubleBonus;
        $isCheckpoint = in_array((int) $run['level'], [5, 10], true);
        $prevWeekly = weekly_score_for($pdo, $uid);
        credit($pdo, $uid, $totalEarn, 'correct_L' . $run['level']);
        $res['earned'] = $totalEarn;
        $res['speedBonus'] = $speedBonus;
        $res['combo'] = $combo;
        $res['comboBonus'] = $comboBonus;
        $res['doubleBonus'] = $doubleBonus;
        $res['nextMult'] = $mult;
        $run['next_mult'] = 0;
        $run['checkpoint_ready'] = $isCheckpoint ? 1 : 0;
        $run['checkpoint_level'] = $isCheckpoint ? (int) $run['level'] : 0;
        $chest = null;
        if ($isCheckpoint)
            $chest = award_checkpoint_chest($pdo, $uid, (int) $run['level'], $run);
        $res['chest'] = $chest;
        $run['run_earned'] = (int) ($run['run_earned'] ?? 0) + $totalEarn;
        $run['run_correct'] = (int) ($run['run_correct'] ?? 0) + 1;
        $run['run_answered'] = (int) ($run['run_answered'] ?? 0) + 1;
        $run['run_best_combo'] = max((int) ($run['run_best_combo'] ?? 0), $combo);
        $levelCap = ($chosenTier >= 1 && $chosenTier < 5) ? ($chosenTier * 5) : (int) $run['level'];
        $newBest = max((int) $user['best_level'], min((int) $run['level'], $levelCap));
        $pdo->prepare('UPDATE trivia_users SET best_level=?, total_correct=total_correct+1 WHERE id=?')->execute([$newBest, $uid]);
        pay_referral_if_due($pdo, $uid);
        if ((int) $run['level'] === 5 || (int) $run['level'] === 10) {
            $pdo->prepare('UPDATE trivia_users SET free_lifelines=free_lifelines+1 WHERE id=?')->execute([$uid]);
            $res['milestoneLifeline'] = true;
        }
        if ((int) $run['level'] === MAX_LEVEL) {
            $pdo->prepare("INSERT INTO coin_ledger (user_id, delta, reason, created_at) VALUES (?, 0, 'champion', ?)")->execute([$uid, time()]);
            $res['champion'] = true;
        }
        $newWeekly = weekly_score_for($pdo, $uid);
        $deferRankCheck = [$user, $prevWeekly, $newWeekly];
        $run['level']++;
        $run['combo'] = $combo;
        $pdo->prepare('UPDATE trivia_runs SET level=?, combo=?, run_earned=?, run_correct=?, run_answered=?, run_best_combo=?, next_mult=?, checkpoint_ready=?, checkpoint_level=?, run_chest_coins=? WHERE id=?')
            ->execute([$run['level'], $combo, $run['run_earned'], $run['run_correct'], $run['run_answered'], $run['run_best_combo'], $run['next_mult'], $run['checkpoint_ready'], $run['checkpoint_level'], (int) ($run['run_chest_coins'] ?? 0), $run['id']]);
        next_question($pdo, $run, $uid, true);
    } else {
        $hs = sync_hearts($pdo, $user);
        $newH = max(0, $hs['hearts'] - 1);
        $newUpd = ($hs['hearts'] >= MAX_HEARTS) ? time() : (int) ($user['hearts_updated_at'] ?: time());
        $pdo->prepare('UPDATE trivia_users SET hearts=?, hearts_updated_at=?, hearts_full_at=0 WHERE id=?')->execute([$newH, $newUpd, $uid]);
        $res['heartLost'] = true;
        $res['canSaveRun'] = ((int) ($run['saved_once'] ?? 0) === 0);
        $res['fellTo'] = checkpoint_floor((int) $run['level']);
        $run['run_answered'] = (int) ($run['run_answered'] ?? 0) + 1;
        $saveable = ((int) $run['level'] >= 6 && (int) ($run['save_used'] ?? 0) === 0);
        $saveDeadline = $saveable ? time() + SAVE_ME_WINDOW : 0;
        $run['next_mult'] = 0;
        $run['checkpoint_ready'] = 0;
        $run['checkpoint_level'] = 0;
        $run['save_available'] = $saveable ? 1 : 0;
        $run['save_deadline'] = $saveDeadline;
        $pdo->prepare('UPDATE trivia_runs SET run_answered=?, next_mult=0, checkpoint_ready=0, checkpoint_level=0, save_available=?, save_deadline=? WHERE id=?')
            ->execute([$run['run_answered'], $run['save_available'], $saveDeadline, $run['id']]);
        $res['saveMe'] = $saveable ? ['available' => true, 'cost' => SAVE_ME_COST, 'seconds' => SAVE_ME_WINDOW] : null;
        end_run($pdo, $run, $uid, 'lost');
    }
    $res['masteryUp'] = update_category_mastery($pdo, $uid, (string) $q['category'], $right);
    $res['state'] = run_view($pdo, $run, reload_user($pdo, $uid));
    if (!empty($deferRankCheck)) {
        [$rcUser, $rcPrev, $rcNew] = $deferRankCheck;
        out_and_defer($res, function () use ($pdo, $rcUser, $rcPrev, $rcNew, $dataDir) {
            check_rank_drops($pdo, $rcUser, $rcPrev, $rcNew, $dataDir);
        });
    }
    out($res);
}

if ($action === 'lifeline') {
    if ((int) ($run['checkpoint_ready'] ?? 0) === 1)
        fail('Bank or push at the checkpoint first', 409);
    if (empty($run['cur_qid']) || (int) ($run['cur_started'] ?? 0) <= 0)
        fail('Question not started', 409);
    $type = body()['type'] ?? '';
    $cost = $type === 'fifty' ? COST_FIFTY : ($type === 'skip' ? COST_SKIP : ($type === 'freeze' ? COST_FREEZE : 0));
    if (!$cost)
        fail('Unknown lifeline');
    $useFree = (int) ($user['free_lifelines'] ?? 0) > 0;
    if (!$useFree && balance($pdo, $uid) < $cost)
        fail('Not enough coins', 402);
    if ($type === 'fifty') {
        $removed = json_decode($run['cur_removed'] ?: '[]', true);
        if ($removed)
            fail('Already used on this question');
        $asked = $pdo->prepare('SELECT 1 FROM friend_help_requests WHERE run_id=? AND qid=? LIMIT 1');
        $asked->execute([(int) $run['id'], (int) $run['cur_qid']]);
        if ($asked->fetch())
            fail('You already asked for help on this question');
        $q = $pdo->prepare('SELECT answer FROM trivia_questions WHERE id=?');
        $q->execute([$run['cur_qid']]);
        $correctPos = array_search((int) $q->fetch()['answer'], json_decode($run['cur_order'], true));
        $wrong = array_values(array_diff([0, 1, 2, 3], [$correctPos]));
        shuffle($wrong);
        $pdo->prepare('UPDATE trivia_runs SET cur_removed=? WHERE id=?')->execute([json_encode(array_slice($wrong, 0, 2)), $run['id']]);
        $run['cur_removed'] = json_encode(array_slice($wrong, 0, 2));
    } elseif ($type === 'freeze') {
        if ((int) ($run['cur_extra_sec'] ?? 0) > 0)
            fail('Already frozen on this question');
        $pause = run_pause_state($run);
        if ($pause['paused'])
            fail('Resume the question first');
        $now = time();
        $curStart = (int) $run['cur_started'];
        $baseSec = question_seconds_for((int) $run['level']);
        $oldTotal = $baseSec + (int) ($run['cur_help_sec'] ?? 0);
        $safeStart = ($curStart <= 0 || $pause['elapsed'] > $oldTotal) ? ($now - $pause['effectivePaused'] - $oldTotal) : $curStart;
        $pdo->prepare('UPDATE trivia_runs SET cur_extra_sec=?, cur_started=? WHERE id=?')->execute([FREEZE_EXTRA_SEC, $safeStart, $run['id']]);
        $run['cur_extra_sec'] = FREEZE_EXTRA_SEC;
        $run['cur_started'] = $safeStart;
        $newDeadline = $safeStart + $baseSec + FREEZE_EXTRA_SEC + (int) ($run['cur_help_sec'] ?? 0);
        $pdo->prepare("UPDATE friend_help_requests SET expires_at=? WHERE run_id=? AND qid=? AND status='pending'")->execute([$newDeadline, (int) $run['id'], (int) $run['cur_qid']]);
    } else {
        next_question($pdo, $run, $uid);
    }
    if ($useFree) {
        $pdo->prepare("UPDATE trivia_users SET free_lifelines=MAX(0,free_lifelines-1) WHERE id=?")->execute([$uid]);
    } else {
        credit($pdo, $uid, -$cost, "lifeline_$type");
    }
    out(run_view($pdo, $run, reload_user($pdo, $uid)));
}

if ($action === 'view')
    out(run_view($pdo, $run, $user));

fail('Unknown action', 404);
