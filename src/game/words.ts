import type { Difficulty } from './types';

const EASY = [
  'cat', 'dog', 'house', 'tree', 'sun', 'moon', 'star', 'fish', 'bird', 'car',
  'boat', 'hat', 'book', 'chair', 'table', 'door', 'window', 'cup', 'key', 'clock',
  'eye', 'hand', 'foot', 'heart', 'smile', 'cloud', 'rain', 'snow', 'fire', 'apple',
  'banana', 'pizza', 'cake', 'ice cream', 'balloon', 'flower', 'mountain', 'river', 'bridge',
  'train', 'plane', 'bicycle', 'rocket', 'robot', 'ghost', 'dragon', 'crown', 'sword', 'shield',
];

const MEDIUM = [
  'umbrella', 'telephone', 'computer', 'camera', 'guitar', 'piano', 'drum', 'painting', 'statue',
  'volcano', 'island', 'desert', 'forest', 'castle', 'lighthouse', 'windmill', 'waterfall', 'cactus',
  'dolphin', 'penguin', 'octopus', 'butterfly', 'elephant', 'giraffe', 'kangaroo', 'hedgehog', 'jellyfish',
  'astronaut', 'detective', 'firefighter', 'chef', 'wizard', 'pirate', 'ninja', 'mermaid', 'angel',
  'campfire', 'telescope', 'microscope', 'hourglass', 'parachute', 'submarine', 'helicopter', 'skateboard',
  'hamburger', 'spaghetti', 'popcorn', 'milkshake', 'sushi', 'taco', 'donut', 'lollipop',
];

const HARD = [
  'procrastination', 'synchronized swimming', 'deja vu', 'midlife crisis', 'climate change',
  'peer pressure', 'artificial intelligence', 'social distancing', 'online shopping', 'insomnia',
  'sarcasm', 'nostalgia', 'gravity', 'imagination', 'photosynthesis', 'adolescence', 'evolution',
  'conspiracy theory', 'breaking news', 'fashion police', 'muscle memory', 'short term memory',
  'slow motion', 'time travel', 'parallel universe', 'quantum leap', 'chain reaction', 'domino effect',
];

const BANK: Record<Difficulty, string[]> = {
  easy: EASY,
  medium: MEDIUM,
  hard: HARD,
};

export function pickWord(difficulty: Difficulty, used: Set<string>): string {
  const pool = BANK[difficulty];
  const candidates = pool.filter((w) => !used.has(w));
  const arr = candidates.length > 0 ? candidates : pool;
  return arr[Math.floor(Math.random() * arr.length)];
}