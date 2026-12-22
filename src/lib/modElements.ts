import type { ThemedSelectOption } from '../components/ThemedSelect';
import type { CreativeTabId, ToolTier, ToolType } from '../types';

export function slugifyRegistryId(input: string, fallback = 'new_element'): string {
  const cleaned = input
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '');
  if (!cleaned) return fallback;
  const prefixed = /^[a-z]/.test(cleaned) ? cleaned : `el_${cleaned}`;
  return prefixed.slice(0, 64);
}

export function fileToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        resolve(reader.result);
      } else {
        reject(new Error('Failed to read image file'));
      }
    };
    reader.onerror = () => reject(reader.error ?? new Error('Failed to read image file'));
    reader.readAsDataURL(file);
  });
}

export const CREATIVE_TAB_OPTIONS: { value: CreativeTabId; labelJa: string; labelEn: string }[] = [
  { value: 'INGREDIENTS', labelJa: '材料 (INGREDIENTS)', labelEn: 'Ingredients' },
  { value: 'BUILDING_BLOCKS', labelJa: '建築ブロック (BUILDING_BLOCKS)', labelEn: 'Building Blocks' },
  { value: 'COLORED_BLOCKS', labelJa: '色付きブロック (COLORED_BLOCKS)', labelEn: 'Colored Blocks' },
  { value: 'NATURAL_BLOCKS', labelJa: '自然ブロック (NATURAL_BLOCKS)', labelEn: 'Natural Blocks' },
  { value: 'FUNCTIONAL_BLOCKS', labelJa: '機能ブロック (FUNCTIONAL_BLOCKS)', labelEn: 'Functional Blocks' },
  { value: 'REDSTONE_BLOCKS', labelJa: 'レッドストーン (REDSTONE_BLOCKS)', labelEn: 'Redstone Blocks' },
  { value: 'TOOLS_AND_UTILITIES', labelJa: '道具と実用品 (TOOLS_AND_UTILITIES)', labelEn: 'Tools & Utilities' },
  { value: 'COMBAT', labelJa: '戦闘 (COMBAT)', labelEn: 'Combat' },
  { value: 'FOOD_AND_DRINKS', labelJa: '食べ物と飲み物 (FOOD_AND_DRINKS)', labelEn: 'Food & Drinks' },
  { value: 'SPAWN_EGGS', labelJa: 'スポーンエッグ (SPAWN_EGGS)', labelEn: 'Spawn Eggs' },
  { value: 'NONE', labelJa: '登録しない (NONE)', labelEn: 'None' },
];

export function getCreativeTabSelectOptions(locale: 'ja' | 'en'): ThemedSelectOption[] {
  return CREATIVE_TAB_OPTIONS.map((opt) => ({
    value: opt.value,
    label: locale === 'ja' ? opt.labelJa : opt.labelEn,
  }));
}

export const TOOL_TYPE_OPTIONS: { value: ToolType; labelJa: string; labelEn: string; defaultDmg: number; defaultSpeed: number }[] = [
  { value: 'sword', labelJa: '剣 (Sword)', labelEn: 'Sword', defaultDmg: 3, defaultSpeed: -2.4 },
  { value: 'pickaxe', labelJa: 'ツルハシ (Pickaxe)', labelEn: 'Pickaxe', defaultDmg: 1, defaultSpeed: -2.8 },
  { value: 'axe', labelJa: '斧 (Axe)', labelEn: 'Axe', defaultDmg: 6, defaultSpeed: -3.1 },
  { value: 'shovel', labelJa: 'シャベル (Shovel)', labelEn: 'Shovel', defaultDmg: 1.5, defaultSpeed: -3.0 },
  { value: 'hoe', labelJa: 'クワ (Hoe)', labelEn: 'Hoe', defaultDmg: -2, defaultSpeed: -1.0 },
];

export const TOOL_TIER_OPTIONS: { value: ToolTier; label: string }[] = [
  { value: 'wood', label: 'WOOD' },
  { value: 'stone', label: 'STONE' },
  { value: 'iron', label: 'IRON' },
  { value: 'diamond', label: 'DIAMOND' },
  { value: 'gold', label: 'GOLD' },
  { value: 'netherite', label: 'NETHERITE' },
];
