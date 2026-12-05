export const CATEGORIES = [
  'Science',
  'Music',
  'Movies',
  'General Knowledge',
  'Arts',
  'Football',
  'Naija Culture',
  'World Facts',
  'History',
  'Geography',
  'Technology',
  'Literature',
  'Nature & Animals',
  'Other Sports',
  'Food & Drinks',
  'Business & Money',
  'Maths & Logic',
  'Health & Medicine',
  'Politics & Civics',
  'Proverbs & Idioms',
] as const;

export type CategoryName = typeof CATEGORIES[number];

export const CATEGORY_EMOJI: Record<string, string> = {
  'Science': '🔬',
  'Music': '🎵',
  'Movies': '🎬',
  'General Knowledge': '💡',
  'Arts': '🎨',
  'Football': '⚽',
  'Naija Culture': '🇳🇬',
  'World Facts': '🌍',
  'History': '🏛️',
  'Geography': '🗺️',
  'Technology': '💻',
  'Literature': '📚',
  'Nature & Animals': '🦁',
  'Other Sports': '🏅',
  'Food & Drinks': '🍲',
  'Business & Money': '💰',
  'Maths & Logic': '🧮',
  'Health & Medicine': '🩺',
  'Politics & Civics': '🗳️',
  'Proverbs & Idioms': '🗣️',
};

export const CATEGORY_TITLES: Record<string, string> = {
  'Science': 'Science Scholar',
  'Music': 'Music Maestro',
  'Movies': 'Movie Buff',
  'General Knowledge': 'Knowledge Guru',
  'Arts': 'Arts Aficionado',
  'Football': 'Football Fanatic',
  'Naija Culture': 'Naija Culture Historian',
  'World Facts': 'World Explorer',
  'History': 'History Buff',
  'Geography': 'Geography Guide',
  'Technology': 'Tech Wizard',
  'Literature': 'Literature Laureate',
  'Nature & Animals': 'Nature Expert',
  'Other Sports': 'Sports Champion',
  'Food & Drinks': 'Food Critic',
  'Business & Money': 'Money Maven',
  'Maths & Logic': 'Maths Whiz',
  'Health & Medicine': 'Health Expert',
  'Politics & Civics': 'Civics Champion',
  'Proverbs & Idioms': 'Proverb Sage',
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
