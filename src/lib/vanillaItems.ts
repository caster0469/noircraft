import type { PaletteItem } from '../types';

type PixelRect = readonly [x: number, y: number, w: number, h: number, color: string];

function pixelSvgDataUrl(rects: readonly PixelRect[]): string {
  const body = rects
    .map(
      ([x, y, w, h, fill]) =>
        `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${fill}"/>`,
    )
    .join('');
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16" shape-rendering="crispEdges">${body}</svg>`;
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}

function ingotIcon(light: string, mid: string, dark: string, shine: string): string {
  return pixelSvgDataUrl([
    [4, 4, 8, 1, dark],
    [3, 5, 10, 1, dark],
    [2, 6, 12, 4, dark],
    [3, 10, 10, 1, dark],
    [4, 11, 8, 1, dark],
    [4, 5, 8, 2, light],
    [3, 7, 10, 2, mid],
    [4, 9, 8, 1, dark],
    [5, 5, 3, 1, shine],
    [4, 6, 2, 1, shine],
    [10, 7, 2, 2, dark],
  ]);
}

function gemIcon(light: string, mid: string, dark: string, shine: string): string {
  return pixelSvgDataUrl([
    [6, 2, 4, 1, dark],
    [4, 3, 8, 2, dark],
    [3, 5, 10, 6, dark],
    [4, 11, 8, 2, dark],
    [6, 13, 4, 1, dark],
    [6, 3, 4, 2, light],
    [4, 5, 8, 5, mid],
    [5, 10, 6, 2, dark],
    [5, 4, 2, 3, shine],
    [7, 6, 3, 2, light],
    [9, 9, 2, 2, dark],
  ]);
}

function blockIcon(top: string, side: string, dark: string, accent: string): string {
  return pixelSvgDataUrl([
    [2, 2, 12, 12, dark],
    [3, 3, 10, 10, side],
    [3, 3, 10, 2, top],
    [3, 5, 10, 1, dark],
    [3, 8, 10, 1, dark],
    [3, 11, 10, 1, dark],
    [4, 4, 3, 1, accent],
    [8, 6, 4, 1, top],
    [5, 9, 3, 1, accent],
    [10, 10, 2, 1, dark],
  ]);
}

function dustIcon(light: string, mid: string, dark: string): string {
  return pixelSvgDataUrl([
    [6, 3, 3, 2, dark],
    [4, 5, 8, 3, dark],
    [3, 8, 10, 4, dark],
    [5, 12, 6, 1, dark],
    [6, 4, 2, 2, light],
    [5, 6, 6, 2, mid],
    [4, 8, 8, 3, mid],
    [6, 7, 2, 2, light],
    [9, 9, 2, 1, light],
    [5, 10, 2, 1, dark],
  ]);
}

function stickIcon(): string {
  return pixelSvgDataUrl([
    [11, 2, 2, 2, '#5a3a1e'],
    [10, 3, 2, 2, '#8b5a2b'],
    [9, 4, 2, 2, '#a46f38'],
    [8, 5, 2, 2, '#734922'],
    [7, 6, 2, 2, '#8b5a2b'],
    [6, 7, 2, 2, '#a46f38'],
    [5, 8, 2, 2, '#734922'],
    [4, 9, 2, 2, '#8b5a2b'],
    [3, 10, 2, 2, '#5a3a1e'],
    [2, 12, 2, 2, '#4a2f18'],
  ]);
}

function planksIcon(base: string, light: string, line: string): string {
  return pixelSvgDataUrl([
    [2, 2, 12, 12, line],
    [3, 3, 10, 2, base],
    [3, 6, 10, 2, base],
    [3, 9, 10, 2, base],
    [3, 12, 10, 1, base],
    [4, 3, 4, 1, light],
    [8, 6, 4, 1, light],
    [4, 9, 5, 1, light],
    [7, 3, 1, 2, line],
    [5, 6, 1, 2, line],
    [10, 9, 1, 2, line],
  ]);
}

function cobbleIcon(): string {
  return pixelSvgDataUrl([
    [2, 2, 12, 12, '#4f4f4f'],
    [3, 3, 4, 3, '#9a9a9a'],
    [8, 3, 5, 2, '#7f7f7f'],
    [8, 6, 5, 3, '#a8a8a8'],
    [3, 7, 4, 3, '#767676'],
    [3, 11, 5, 2, '#989898'],
    [9, 10, 4, 3, '#6e6e6e'],
    [4, 3, 2, 1, '#bdbdbd'],
    [9, 6, 2, 1, '#c4c4c4'],
  ]);
}

function appleIcon(): string {
  return pixelSvgDataUrl([
    [7, 2, 2, 2, '#5c3c1e'],
    [9, 2, 2, 1, '#4f9c37'],
    [5, 4, 6, 1, '#7a1717'],
    [4, 5, 8, 6, '#cc2a2a'],
    [5, 11, 6, 2, '#9c1c1c'],
    [5, 5, 2, 3, '#ff6d6d'],
    [9, 8, 2, 3, '#8f1818'],
  ]);
}

function wheatIcon(): string {
  return pixelSvgDataUrl([
    [10, 2, 2, 3, '#e3c052'],
    [9, 4, 3, 3, '#d4a637'],
    [8, 6, 3, 3, '#e3c052'],
    [7, 8, 2, 3, '#b88c28'],
    [6, 10, 2, 2, '#96721f'],
    [5, 12, 2, 2, '#7c5d18'],
  ]);
}

function bookIcon(): string {
  return pixelSvgDataUrl([
    [3, 3, 10, 10, '#4f2c17'],
    [4, 4, 8, 8, '#874c25'],
    [4, 10, 8, 2, '#ebe4d0'],
    [11, 4, 1, 8, '#ded6c0'],
    [6, 5, 4, 1, '#c88746'],
    [6, 7, 3, 1, '#c88746'],
  ]);
}

function paperIcon(): string {
  return pixelSvgDataUrl([
    [4, 2, 8, 12, '#a7a7a0'],
    [5, 3, 6, 10, '#f0efe9'],
    [6, 5, 4, 1, '#c8c8c0'],
    [6, 7, 4, 1, '#c8c8c0'],
    [6, 9, 3, 1, '#c8c8c0'],
  ]);
}

function glassIcon(): string {
  return pixelSvgDataUrl([
    [2, 2, 12, 12, '#9ec9d6'],
    [3, 3, 10, 10, '#2a4a57'],
    [4, 4, 8, 8, '#cdeaf2'],
    [5, 5, 2, 2, '#ffffff'],
    [9, 9, 2, 2, '#e8f7fb'],
    [6, 6, 4, 4, '#b0dce8'],
  ]);
}

function obsidianIcon(): string {
  return pixelSvgDataUrl([
    [2, 2, 12, 12, '#140c1f'],
    [3, 3, 10, 10, '#231638'],
    [4, 4, 3, 3, '#412863'],
    [9, 5, 3, 4, '#1a0f2b'],
    [5, 9, 4, 3, '#382257'],
    [5, 5, 1, 1, '#684499'],
  ]);
}

function nuggetIcon(light: string, mid: string, dark: string): string {
  return pixelSvgDataUrl([
    [6, 5, 4, 1, dark],
    [5, 6, 6, 4, dark],
    [6, 10, 4, 1, dark],
    [6, 6, 4, 3, mid],
    [6, 6, 2, 1, light],
  ]);
}

function craftingTableIcon(): string {
  return pixelSvgDataUrl([
    [2, 2, 12, 12, '#4d311a'],
    [3, 3, 10, 4, '#b07b42'],
    [3, 7, 10, 6, '#875a2b'],
    [5, 3, 1, 4, '#5e3b1e'],
    [10, 3, 1, 4, '#5e3b1e'],
    [3, 5, 10, 1, '#5e3b1e'],
    [6, 8, 2, 3, '#6b6f73'],
    [10, 9, 2, 2, '#4d311a'],
  ]);
}

function chestIcon(): string {
  return pixelSvgDataUrl([
    [2, 2, 12, 12, '#4f3218'],
    [3, 3, 10, 10, '#a67432'],
    [3, 6, 10, 1, '#4f3218'],
    [7, 5, 2, 3, '#d9d9d9'],
    [4, 4, 2, 1, '#c7934a'],
    [4, 8, 8, 4, '#946528'],
  ]);
}

function stringIcon(): string {
  return pixelSvgDataUrl([
    [5, 3, 3, 1, '#d8d8d8'],
    [4, 4, 2, 3, '#f2f2f2'],
    [6, 7, 3, 1, '#d0d0d0'],
    [9, 8, 2, 3, '#f2f2f2'],
    [6, 11, 3, 1, '#d8d8d8'],
    [5, 12, 2, 1, '#bababa'],
  ]);
}

function boneIcon(): string {
  return pixelSvgDataUrl([
    [10, 2, 3, 3, '#e8e4d5'],
    [9, 4, 2, 2, '#f7f5ed'],
    [7, 6, 2, 2, '#e8e4d5'],
    [5, 8, 2, 2, '#f7f5ed'],
    [3, 10, 3, 3, '#e8e4d5'],
    [4, 12, 2, 2, '#c8c3b0'],
    [11, 3, 1, 1, '#c8c3b0'],
  ]);
}

function slimeIcon(): string {
  return pixelSvgDataUrl([
    [5, 3, 6, 1, '#4c993b'],
    [3, 5, 10, 6, '#4c993b'],
    [5, 11, 6, 2, '#3d7d2f'],
    [4, 4, 8, 7, '#7ad665'],
    [5, 5, 2, 2, '#bdf7ae'],
    [8, 7, 2, 2, '#57b044'],
  ]);
}

function enderPearlIcon(): string {
  return pixelSvgDataUrl([
    [5, 2, 6, 1, '#0c302b'],
    [3, 4, 10, 8, '#0c302b'],
    [5, 13, 6, 1, '#0c302b'],
    [4, 4, 8, 8, '#1b6e61'],
    [5, 5, 6, 6, '#2ea893'],
    [5, 5, 2, 2, '#8ef5df'],
    [7, 7, 2, 2, '#0e423a'],
  ]);
}

function blazeRodIcon(): string {
  return pixelSvgDataUrl([
    [11, 2, 2, 2, '#fff176'],
    [10, 3, 2, 2, '#ffb300'],
    [9, 4, 2, 2, '#ff8f00'],
    [8, 5, 2, 2, '#ffd54f'],
    [7, 6, 2, 2, '#ff8f00'],
    [6, 7, 2, 2, '#ffb300'],
    [5, 8, 2, 2, '#ffd54f'],
    [4, 9, 2, 2, '#e65100'],
    [3, 11, 2, 2, '#ff8f00'],
  ]);
}

function coalIcon(): string {
  return pixelSvgDataUrl([
    [5, 3, 6, 1, '#1a1a1a'],
    [3, 5, 10, 6, '#1a1a1a'],
    [5, 11, 6, 2, '#101010'],
    [4, 5, 8, 5, '#303030'],
    [5, 5, 3, 2, '#4a4a4a'],
    [8, 8, 3, 2, '#212121'],
  ]);
}

export interface VanillaItemDef {
  id: string;
  labelJa: string;
  labelEn: string;
  textureUrl: string;
}

export const VANILLA_ITEMS: VanillaItemDef[] = [
  { id: 'minecraft:stick', labelJa: '棒', labelEn: 'Stick', textureUrl: stickIcon() },
  { id: 'minecraft:iron_ingot', labelJa: '鉄インゴット', labelEn: 'Iron Ingot', textureUrl: ingotIcon('#f0f0f0', '#c7c7c7', '#6f6f6f', '#ffffff') },
  { id: 'minecraft:gold_ingot', labelJa: '金インゴット', labelEn: 'Gold Ingot', textureUrl: ingotIcon('#ffea78', '#e8b923', '#9e6d09', '#fff8bd') },
  { id: 'minecraft:copper_ingot', labelJa: '銅インゴット', labelEn: 'Copper Ingot', textureUrl: ingotIcon('#e39773', '#c46c47', '#7d3b21', '#f7baa0') },
  { id: 'minecraft:netherite_ingot', labelJa: 'ネザライトインゴット', labelEn: 'Netherite Ingot', textureUrl: ingotIcon('#6e6268', '#4a4046', '#262024', '#8f8088') },
  { id: 'minecraft:diamond', labelJa: 'ダイヤモンド', labelEn: 'Diamond', textureUrl: gemIcon('#80f4fa', '#2ec4d6', '#166e7d', '#d9fdff') },
  { id: 'minecraft:emerald', labelJa: 'エメラルド', labelEn: 'Emerald', textureUrl: gemIcon('#7ef59b', '#22b84f', '#0f692a', '#d1ffdc') },
  { id: 'minecraft:lapis_lazuli', labelJa: 'ラピスラズリ', labelEn: 'Lapis Lazuli', textureUrl: gemIcon('#5784f2', '#2653c4', '#162d73', '#9eb9ff') },
  { id: 'minecraft:amethyst_shard', labelJa: 'アメジストの欠片', labelEn: 'Amethyst Shard', textureUrl: gemIcon('#d49eff', '#9d52e3', '#5a238c', '#f0dbff') },
  { id: 'minecraft:quartz', labelJa: 'ネザークォーツ', labelEn: 'Nether Quartz', textureUrl: gemIcon('#f7f4ec', '#ddd6c7', '#9c9382', '#ffffff') },
  { id: 'minecraft:redstone', labelJa: 'レッドストーン', labelEn: 'Redstone Dust', textureUrl: dustIcon('#ff6b6b', '#d91616', '#750606') },
  { id: 'minecraft:glowstone_dust', labelJa: 'グロウストーンダスト', labelEn: 'Glowstone Dust', textureUrl: dustIcon('#fff6a1', '#e8c443', '#9c7814') },
  { id: 'minecraft:gunpowder', labelJa: '火薬', labelEn: 'Gunpowder', textureUrl: dustIcon('#a6a6a6', '#696969', '#383838') },
  { id: 'minecraft:sugar', labelJa: '砂糖', labelEn: 'Sugar', textureUrl: dustIcon('#ffffff', '#e6ecee', '#a8b5ba') },
  { id: 'minecraft:oak_planks', labelJa: 'オークの板材', labelEn: 'Oak Planks', textureUrl: planksIcon('#b5894f', '#c9a165', '#6e4e26') },
  { id: 'minecraft:spruce_planks', labelJa: 'トウヒの板材', labelEn: 'Spruce Planks', textureUrl: planksIcon('#73502b', '#876037', '#422c14') },
  { id: 'minecraft:birch_planks', labelJa: 'シラカバの板材', labelEn: 'Birch Planks', textureUrl: planksIcon('#d9c793', '#eadbaf', '#9c8a5a') },
  { id: 'minecraft:cobblestone', labelJa: '丸石', labelEn: 'Cobblestone', textureUrl: cobbleIcon() },
  { id: 'minecraft:stone', labelJa: '石', labelEn: 'Stone', textureUrl: blockIcon('#949494', '#7f7f7f', '#575757', '#a6a6a6') },
  { id: 'minecraft:sand', labelJa: '砂', labelEn: 'Sand', textureUrl: blockIcon('#ede0aa', '#dfd095', '#b5a469', '#f7ecc1') },
  { id: 'minecraft:glass', labelJa: 'ガラス', labelEn: 'Glass', textureUrl: glassIcon() },
  { id: 'minecraft:obsidian', labelJa: '黒曜石', labelEn: 'Obsidian', textureUrl: obsidianIcon() },
  { id: 'minecraft:crafting_table', labelJa: '作業台', labelEn: 'Crafting Table', textureUrl: craftingTableIcon() },
  { id: 'minecraft:chest', labelJa: 'チェスト', labelEn: 'Chest', textureUrl: chestIcon() },
  { id: 'minecraft:coal', labelJa: '石炭', labelEn: 'Coal', textureUrl: coalIcon() },
  { id: 'minecraft:charcoal', labelJa: '木炭', labelEn: 'Charcoal', textureUrl: coalIcon() },
  { id: 'minecraft:iron_nugget', labelJa: '鉄塊', labelEn: 'Iron Nugget', textureUrl: nuggetIcon('#ffffff', '#c7c7c7', '#6e6e6e') },
  { id: 'minecraft:gold_nugget', labelJa: '金塊', labelEn: 'Gold Nugget', textureUrl: nuggetIcon('#fff6b3', '#e8b923', '#966509') },
  { id: 'minecraft:string', labelJa: '糸', labelEn: 'String', textureUrl: stringIcon() },
  { id: 'minecraft:bone', labelJa: '骨', labelEn: 'Bone', textureUrl: boneIcon() },
  { id: 'minecraft:paper', labelJa: '紙', labelEn: 'Paper', textureUrl: paperIcon() },
  { id: 'minecraft:book', labelJa: '本', labelEn: 'Book', textureUrl: bookIcon() },
  { id: 'minecraft:apple', labelJa: 'リンゴ', labelEn: 'Apple', textureUrl: appleIcon() },
  { id: 'minecraft:wheat', labelJa: '小麦', labelEn: 'Wheat', textureUrl: wheatIcon() },
  { id: 'minecraft:slime_ball', labelJa: 'スライムボール', labelEn: 'Slimeball', textureUrl: slimeIcon() },
  { id: 'minecraft:blaze_rod', labelJa: 'ブレイズロッド', labelEn: 'Blaze Rod', textureUrl: blazeRodIcon() },
  { id: 'minecraft:ender_pearl', labelJa: 'エンダーパール', labelEn: 'Ender Pearl', textureUrl: enderPearlIcon() },
];

const VANILLA_BY_ID = new Map(VANILLA_ITEMS.map((item) => [item.id, item]));

export function getVanillaPaletteItems(locale: 'ja' | 'en'): PaletteItem[] {
  return VANILLA_ITEMS.map((item) => ({
    id: item.id,
    label: locale === 'ja' ? item.labelJa : item.labelEn,
    source: 'vanilla',
    textureUrl: item.textureUrl,
  }));
}

export function resolveItemVisual(
  id: string | null | undefined,
  modPaletteMap: Map<string, PaletteItem>,
  locale: 'ja' | 'en',
): { label: string; textureUrl: string | null; shortCode: string } {
  const trimmed = (id ?? '').trim();
  if (!trimmed) {
    return { label: '', textureUrl: null, shortCode: '' };
  }
  const modMatch = modPaletteMap.get(trimmed);
  if (modMatch) {
    return {
      label: modMatch.label,
      textureUrl: modMatch.textureUrl,
      shortCode: trimmed.split(':').pop()?.slice(0, 2).toUpperCase() ?? 'M',
    };
  }
  const vanillaMatch = VANILLA_BY_ID.get(trimmed);
  if (vanillaMatch) {
    return {
      label: locale === 'ja' ? vanillaMatch.labelJa : vanillaMatch.labelEn,
      textureUrl: vanillaMatch.textureUrl,
      shortCode: trimmed.split(':').pop()?.slice(0, 2).toUpperCase() ?? 'V',
    };
  }
  const bare = trimmed.replace(/^#/, '').split(':').pop() ?? trimmed;
  return {
    label: trimmed,
    textureUrl: null,
    shortCode: (trimmed.startsWith('#') ? '#' : '') + bare.slice(0, 2).toUpperCase(),
  };
}
