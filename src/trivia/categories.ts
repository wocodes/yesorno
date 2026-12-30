export const CATEGORIES = [
  'General Knowledge',
  'Science & Nature',
  'Space & Universe',
  'Technology',
  'Maths & Logic',
  'Health & Medicine',
  'History',
  'Geography',
  'Politics & Civics',
  'Business & Money',
  'Brands & Logos',
  'Football',
  'World Sports',
  'Movies & TV',
  'Music',
  'Gaming & Pop Culture',
  'Arts & Literature',
  'Food & Drinks',
  'Proverbs & Idioms',
  'Riddles & Odd Facts',
  'Naija Culture',
  'Afrobeats & Naija Music',
  'Nollywood',
  'Nigerian History',
] as const;

export const NG_ONLY_CATEGORIES: readonly string[] = [
  'Naija Culture',
  'Afrobeats & Naija Music',
  'Nollywood',
  'Nigerian History',
];

export function isNgOnlyCategory(category: string): boolean {
  return NG_ONLY_CATEGORIES.includes(category);
}

export type CategoryName = typeof CATEGORIES[number];

export const CATEGORY_EMOJI: Record<string, string> = {
  'General Knowledge': '💡',
  'Science & Nature': '🔬',
  'Space & Universe': '🚀',
  'Technology': '💻',
  'Maths & Logic': '🧮',
  'Health & Medicine': '🩺',
  'History': '🏛️',
  'Geography': '🗺️',
  'Politics & Civics': '🗳️',
  'Business & Money': '💰',
  'Brands & Logos': '🏷️',
  'Football': '⚽',
  'World Sports': '🏅',
  'Movies & TV': '🎬',
  'Music': '🎵',
  'Gaming & Pop Culture': '🎮',
  'Arts & Literature': '🎨',
  'Food & Drinks': '🍲',
  'Proverbs & Idioms': '🗣️',
  'Riddles & Odd Facts': '🧩',
  'Naija Culture': '🇳🇬',
  'Afrobeats & Naija Music': '🎶',
  'Nollywood': '🎥',
  'Nigerian History': '🏺',
};

export const CATEGORY_TITLES: Record<string, string> = {
  'General Knowledge': 'Knowledge Guru',
  'Science & Nature': 'Science & Nature Scholar',
  'Space & Universe': 'Cosmic Explorer',
  'Technology': 'Tech Wizard',
  'Maths & Logic': 'Maths Whiz',
  'Health & Medicine': 'Health Expert',
  'History': 'History Buff',
  'Geography': 'Geography Guide',
  'Politics & Civics': 'Civics Champion',
  'Business & Money': 'Money Maven',
  'Brands & Logos': 'Brand Spotter',
  'Football': 'Football Fanatic',
  'World Sports': 'World Sports Champion',
  'Movies & TV': 'Screen Buff',
  'Music': 'Music Maestro',
  'Gaming & Pop Culture': 'Pop Culture Legend',
  'Arts & Literature': 'Arts & Letters Laureate',
  'Food & Drinks': 'Food Critic',
  'Proverbs & Idioms': 'Proverb Sage',
  'Riddles & Odd Facts': 'Riddle Master',
  'Naija Culture': 'Naija Culture Historian',
  'Afrobeats & Naija Music': 'Afrobeats Icon',
  'Nollywood': 'Nollywood Royalty',
  'Nigerian History': 'Naija History Scholar',
};

export interface MasteryTier {
  name: string;
  badge: string;
  index: number;
}

export interface MasteryUp {
  category: string;
  attempts: number;
  correct: number;
  accuracy: number;
  tier: MasteryTier;
  previousTier: MasteryTier | null;
}

export interface MasteryNext {
  name: string;
  badge: string;
  attemptsRequired: number;
  accuracyRequired: number;
  attemptsRemaining: number;
  accuracyMet: boolean;
  accuracyRemaining: number;
  progress: number;
}

export interface CategoryMasteryRow {
  category: string;
  attempts: number;
  correct: number;
  accuracy: number;
  tier: MasteryTier | null;
  next: MasteryNext | null;
  updatedAt?: number;
}

export function masteryTitle(category: string, tier: MasteryTier | null): string | null {
  if (!tier || tier.index < 3) return null;
  return CATEGORY_TITLES[category] || null;
}

export function masteryUpMessage(up: MasteryUp): string {
  const title = masteryTitle(up.category, up.tier);
  return `🎓 ${up.tier.badge} ${up.tier.name} in ${up.category}${title ? ` — ${title}` : ''}!`;
}
