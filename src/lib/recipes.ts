import type { ThemedSelectOption } from '../components/ThemedSelect';
import type {
  ModRecipeEntry,
  RecipeCategory,
  RecipeDraft,
  RecipeType,
} from '../types';

export const RECIPE_TYPE_SHAPED: RecipeType = 'minecraft:crafting_shaped';
export const RECIPE_TYPE_SHAPELESS: RecipeType = 'minecraft:crafting_shapeless';

const KEY_SYMBOLS = ['#', 'X', 'A', 'B', 'C', 'D', 'E', 'F', 'G'] as const;

export const RECIPE_CATEGORY_OPTIONS: {
  value: RecipeCategory;
  labelJa: string;
  labelEn: string;
}[] = [
  { value: 'misc', labelJa: 'その他 (misc)', labelEn: 'Misc (misc)' },
  { value: 'building', labelJa: '建築 (building)', labelEn: 'Building (building)' },
  { value: 'equipment', labelJa: '装備 (equipment)', labelEn: 'Equipment (equipment)' },
  { value: 'redstone', labelJa: 'レッドストーン (redstone)', labelEn: 'Redstone (redstone)' },
];

export function getRecipeCategoryOptions(
  locale: 'ja' | 'en',
): ThemedSelectOption[] {
  return RECIPE_CATEGORY_OPTIONS.map((opt) => ({
    value: opt.value,
    label: locale === 'ja' ? opt.labelJa : opt.labelEn,
  }));
}

export function createEmptyRecipeDraft(
  defaultResultItem = '',
): RecipeDraft {
  return {
    id: '',
    type: RECIPE_TYPE_SHAPED,
    category: 'misc',
    group: '',
    grid: Array<string | null>(9).fill(null),
    resultItem: defaultResultItem,
    resultCount: 1,
  };
}

export function recipeEntryToDraft(entry: ModRecipeEntry): RecipeDraft {
  const padded = Array<string | null>(9).fill(null);
  for (let i = 0; i < Math.min(9, entry.grid.length); i += 1) {
    padded[i] = entry.grid[i] ?? null;
  }
  return {
    id: entry.id,
    type:
      entry.type === RECIPE_TYPE_SHAPELESS
        ? RECIPE_TYPE_SHAPELESS
        : RECIPE_TYPE_SHAPED,
    category: entry.category,
    group: entry.group ?? '',
    grid: padded,
    resultItem: entry.resultItem,
    resultCount: Math.max(1, Math.min(64, entry.resultCount || 1)),
  };
}

function ingredientJsonObject(raw: string): { item: string } | { tag: string } {
  const trimmed = raw.trim();
  if (trimmed.startsWith('#')) {
    return { tag: trimmed.slice(1) };
  }
  return { item: trimmed };
}

/**
 * Normalizes a freeform resource location input. Returns null if obviously invalid.
 */
export function normalizeResourceLocation(raw: string, allowTag = true): string | null {
  const trimmed = raw.trim().toLowerCase();
  if (!trimmed) return null;
  const isTag = trimmed.startsWith('#');
  if (isTag && !allowTag) return null;
  const body = isTag ? trimmed.slice(1) : trimmed;
  if (!body) return null;

  const colonIdx = body.indexOf(':');
  const namespace = colonIdx === -1 ? 'minecraft' : body.slice(0, colonIdx);
  const path = colonIdx === -1 ? body : body.slice(colonIdx + 1);

  if (!/^[a-z0-9_.-]+$/.test(namespace)) return null;
  if (!/^[a-z0-9_.-]+(?:\/[a-z0-9_.-]+)*$/.test(path)) return null;

  return `${isTag ? '#' : ''}${namespace}:${path}`;
}

/**
 * Builds standard Forge 1.20.1 crafting recipe JSON matching the Rust backend output.
 */
export function buildRecipePreviewJson(draft: RecipeDraft): string {
  const count = Math.max(1, Math.min(64, Math.floor(draft.resultCount || 1)));
  const group = draft.group.trim();
  const base: Record<string, unknown> = {
    type: draft.type,
    category: draft.category,
  };
  if (group) {
    base.group = group;
  }

  if (draft.type === RECIPE_TYPE_SHAPED) {
    let minR = 3;
    let maxR = -1;
    let minC = 3;
    let maxC = -1;
    for (let r = 0; r < 3; r += 1) {
      for (let c = 0; c < 3; c += 1) {
        const val = draft.grid[r * 3 + c];
        if (val && val.trim()) {
          minR = Math.min(minR, r);
          maxR = Math.max(maxR, r);
          minC = Math.min(minC, c);
          maxC = Math.max(maxC, c);
        }
      }
    }

    const pattern: string[] = [];
    const key: Record<string, { item: string } | { tag: string }> = {};
    const symByItem = new Map<string, string>();
    let symIdx = 0;

    if (maxR >= 0 && maxC >= 0) {
      for (let r = minR; r <= maxR; r += 1) {
        let row = '';
        for (let c = minC; c <= maxC; c += 1) {
          const val = draft.grid[r * 3 + c]?.trim();
          if (val) {
            let sym = symByItem.get(val);
            if (!sym) {
              sym = KEY_SYMBOLS[symIdx] ?? String(symIdx);
              symIdx += 1;
              symByItem.set(val, sym);
              key[sym] = ingredientJsonObject(val);
            }
            row += sym;
          } else {
            row += ' ';
          }
        }
        pattern.push(row);
      }
    }

    base.pattern = pattern;
    base.key = key;
  } else {
    base.ingredients = draft.grid
      .filter((cell): cell is string => Boolean(cell && cell.trim()))
      .map((cell) => ingredientJsonObject(cell));
  }

  base.result = {
    item: draft.resultItem.trim(),
    count,
  };

  return JSON.stringify(base, null, 2);
}
