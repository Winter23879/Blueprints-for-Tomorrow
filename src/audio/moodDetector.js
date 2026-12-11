/**
 * Emotion, Setting & Relationship-aware Soundtrack Classifier
 *
 * Automatically chooses the musical mood based on:
 * - Where the scene takes place (`bg`, `weather`, `phoneOverlay`)
 * - Who is speaking & who is present (`speaker`, `stageChars` expressions)
 * - What kind of conversation & feeling the dialogue carries
 */

export const MOOD_PROFILES = {
  dawn_quiet: {
    id: 'dawn_quiet',
    label: 'Monsoon Dawn Silence',
    shortLabel: 'Dawn Quiet',
    sceneTag: 'Bedroom · Before 6 AM, ceiling fan & wet earth',
    feeling: 'Hushed silver-blue morning hush before the household wakes',
    accent: '#60a5fa',
    defaultPath: '/assets/audio/dawn_quiet.mp3',
    suggestions: [
      'Katawaredoki (Soft Piano) — RADWIMPS (Your Name)',
      'Aitakute (Ambient Intro) — Makoto Shinkai OST',
      'Kinaare — Queen (soft monsoon morning acoustic)',
    ],
  },
  playful_morning: {
    id: 'playful_morning',
    label: 'Playful Morning Banter',
    shortLabel: 'Playful Morning',
    sceneTag: 'Kitchen · Sameeksha, Dad & Sid teasing',
    feeling: 'Warm, bouncy acoustic banter & chaotic family humor',
    accent: '#f59e0b',
    defaultPath: '/assets/audio/playful_morning.mp3',
    suggestions: [
      'Aankhon Se Batana — Dikshant (light acoustic indie)',
      'Kho Gaye Hum Kahan — Jasleen Royal & Prateek Kuhad',
      'Kaisi Paheli Zindagani / Wake Up Sid! — Morning Theme',
    ],
  },
  warm_family: {
    id: 'warm_family',
    label: 'Warm Home & Comfort',
    shortLabel: 'Warm Family',
    sceneTag: 'Kitchen · Mom, cardamom tea & quiet love',
    feeling: 'Gentle, nostalgic warmth and quiet safety at home',
    accent: '#fb923c',
    defaultPath: '/assets/audio/warm_family.mp3',
    suggestions: [
      'Kasoor — Prateek Kuhad (Acoustic)',
      'Kun Faya Kun (soft instrumental) / Alag Aasmaan — Anuv Jain',
      'Iktara (Reprise) — Wake Up Sid',
    ],
  },
  studio_tension: {
    id: 'studio_tension',
    label: 'Rainy Studio Crunch & Tension',
    shortLabel: 'Studio Tension',
    sceneTag: 'Drafting Studio · Jury stress & Prof. Verma',
    feeling: 'Tense ticking pulse, moody minor rain & held breath',
    accent: '#64748b',
    defaultPath: '/assets/audio/studio_tension.mp3',
    suggestions: [
      'Sparkle (Intro Tension) / Katawaredoki — RADWIMPS',
      'Nadaan Parindey (ambient instrumental) — A.R. Rahman',
      'Lofi Rain & Clockwork Study — Heavy Storm Beats',
    ],
  },
  studio_relief: {
    id: 'studio_relief',
    label: 'Rainy Studio Lo-Fi Chill',
    shortLabel: 'Studio Lo-Fi',
    sceneTag: 'Drafting Studio · Sameeksha, Priya & Aarav',
    feeling: 'Cozy rainy-window lo-fi flow, relief & friendship banter',
    accent: '#38bdf8',
    defaultPath: '/assets/audio/studio_relief.mp3',
    suggestions: [
      'Kho Gaye — Taaruk Raina (Mismatched)',
      'cold/mess — Prateek Kuhad (Lo-Fi chill)',
      'Kudmayi / Ilahi (Lo-Fi Rain Edit)',
    ],
  },
  bittersweet_empathy: {
    id: 'bittersweet_empathy',
    label: 'Quiet Empathy & Ache',
    shortLabel: 'Quiet Empathy',
    sceneTag: 'Cafeteria · Aarav opening up about his dad',
    feeling: 'Soft solo piano & tender unspoken sympathy',
    accent: '#a78bfa',
    defaultPath: '/assets/audio/bittersweet_empathy.mp3',
    suggestions: [
      'Choo Lo — The Local Train (soft acoustic)',
      'Agar Tum Saath Ho (Piano Instrumental) — Tamasha',
      'Baarishein — Anuv Jain',
    ],
  },
  sunlit_joy: {
    id: 'sunlit_joy',
    label: 'Sunlit Joy & Group Chat',
    shortLabel: 'Sunlit Joy',
    sceneTag: 'Cafeteria · Paratha sharing & family chat',
    feeling: 'Bright, uplifting indie groove after the rain clears',
    accent: '#10b981',
    defaultPath: '/assets/audio/sunlit_joy.mp3',
    suggestions: [
      'Khoj (Passing By) — When Chai Met Toast',
      'Love You Zindagi — Amit Trivedi & Jasleen Royal',
      'Sham — Aisha (Amit Trivedi)',
    ],
  },
  icu_heartbreak: {
    id: 'icu_heartbreak',
    label: 'ICU Heartbreak & Vigil',
    shortLabel: 'ICU Solemn',
    sceneTag: 'Hospital ICU · Tears, bruises & heart monitor',
    feeling: 'Fragile piano, weeping strings & slow ECG monitor pulse',
    accent: '#ef4444',
    defaultPath: '/assets/audio/icu_heartbreak.mp3',
    suggestions: [
      'The Night We Met — Lord Huron',
      'Luka Chuppi (Instrumental) — A.R. Rahman',
      'Never Coming Back / Violet Evergarden OST — Evan Call',
    ],
  },
};

export const MOOD_LIST = Object.values(MOOD_PROFILES);

const LEGACY_TRACK_MAP = {
  morning_kitchen: 'playful_morning',
  rainy_studio: 'studio_relief',
  sunlit_cafe: 'sunlit_joy',
  icu_solemn: 'icu_heartbreak',
};

const KEYWORDS = {
  icu: /\b(icu|hospital|ventilator|ecg|beeping|bruise|bruises|bandage|accident|crash|ambulance|pulse|oxygen|unconscious|wake up|please don't|crying|sobbing|dead on arrival|critical|billing|admission deposit)\b/i,
  tension: /\b(verma|out for blood|collapses|dies|agonizing|grimace|eternity|grumpy bear|terrible mood|freezing halfway|quit today|crooked|holding a breath|stressed|panic)\b/i,
  relief: /\b(pakoras|chutney|beaming|with glee|cracking up|kicked sameeksha|laughing out loud|reluctant nod|grudging nod|breathe|won't quit|won't drop out|renewed determination|solid|cadence|familiar)\b/i,
  empathy: /\b(hung up|sympathy|twinge|pang|shrug|broke college|working on my portfolio|silence|quiet)\b/i,
  warmHome: /\b(tea|cardamom|ginger|tiffin|kiss|umbrella|shaking|shivering|exactly where it should be|curry|serene|unhurried grace|softened immediately|honey|sweetheart|sleep good|sleep okay)\b/i,
  playfulBanter: /\b(burn toast|charcoal|rustic|traitors|tongue out|ran for|sneaker untied|smoking|steam|resilience|toddler|crunchy|hilarious|tease|reverse camera|second attempt)\b/i,
  joy: /\b(paratha|weekend|paneer|join you|smile spread|group chat|going off|sunlight|warm)\b/i,
};

/**
 * Resolve the effective mood ID for a story line.
 * If `line.bgm` is an explicit mood ID (not `'auto'` or empty), respects it.
 */
export function detectLineMood(line) {
  if (!line) return 'playful_morning';

  const explicit = line.bgm;
  if (explicit && explicit !== 'auto') {
    if (MOOD_PROFILES[explicit]) return explicit;
    if (LEGACY_TRACK_MAP[explicit]) return LEGACY_TRACK_MAP[explicit];
  }

  const bg = line.bg || 'kitchen';
  const speaker = (line.speaker || '').toLowerCase();
  const text = `${line.text || ''} ${line.narrationMood || ''}`;
  const expressions = (line.stageChars || []).map((c) =>
    (c.expression || c.expr || '').toLowerCase()
  );
  const hasExpr = (list) => expressions.some((e) => list.includes(e));

  // 1. ICU / Crisis always takes top priority regardless of bg
  if (
    bg === 'icu' ||
    bg === 'hospital_corridor' ||
    bg === 'highway_rain' ||
    hasExpr(['crying', 'injured_icu', 'heartbroken']) ||
    KEYWORDS.icu.test(text)
  ) {
    return 'icu_heartbreak';
  }

  // 2. Phone overlay family group chat -> cheerful indie pop
  if (line.phoneOverlay) {
    return 'sunlit_joy';
  }

  // 2.5. Bedroom monsoon dawn opening
  if (bg === 'bedroom') {
    if (text.includes('saucepan') || text.includes('humming')) {
      return 'playful_morning';
    }
    return 'dawn_quiet';
  }

  // 3. Kitchen scene: differentiate playful banter vs warm comforting family care
  if (bg === 'kitchen') {
    if (KEYWORDS.playfulBanter.test(text) || speaker === 'leo') {
      return 'playful_morning';
    }
    if (speaker === 'mom' || KEYWORDS.warmHome.test(text)) {
      return 'warm_family';
    }
    if (hasExpr(['playful', 'teasing', 'amused', 'smirk'])) {
      return 'playful_morning';
    }
    return 'playful_morning';
  }

  // 4. Studio scene: differentiate Verma / jury anxiety vs rainy lo-fi relief
  if (bg === 'studio') {
    if (KEYWORDS.relief.test(text) || hasExpr(['happy', 'beaming', 'relieved'])) {
      return 'studio_relief';
    }
    if (
      KEYWORDS.tension.test(text) ||
      hasExpr(['stressed', 'frozen', 'nervous', 'stern']) ||
      speaker.includes('verma')
    ) {
      return 'studio_tension';
    }
    return 'studio_relief';
  }

  // 5. Cafeteria / Campus scene: differentiate quiet Aarav empathy vs upbeat sunlit warmth
  if (bg === 'cafeteria') {
    if (
      KEYWORDS.empathy.test(text) ||
      hasExpr(['sympathetic', 'sad', 'thoughtful'])
    ) {
      return 'bittersweet_empathy';
    }
    if (KEYWORDS.joy.test(text) || line.weather === 'sunbreak' || hasExpr(['happy', 'warm', 'playful'])) {
      return 'sunlit_joy';
    }
    return 'sunlit_joy';
  }

  return 'warm_family';
}
