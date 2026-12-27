import type {
  ModScreenEntry,
  ScreenDraft,
  ScreenWidget,
  ScreenWidgetType,
} from '../types';

export const DEFAULT_SCREEN_WIDTH = 176;
export const DEFAULT_SCREEN_HEIGHT = 166;
export const MIN_SCREEN_DIM = 32;
export const MAX_SCREEN_DIM = 256;

export const WIDGET_DEFAULTS: Record<
  ScreenWidgetType,
  { w: number; h: number; label?: string }
> = {
  slot: { w: 18, h: 18 },
  button: { w: 60, h: 20, label: 'Button' },
  label: { w: 64, h: 10, label: 'Label' },
  progress: { w: 24, h: 17 },
  player_inventory: { w: 162, h: 76 },
};

export function clampScreenDim(value: number, fallback: number): number {
  if (!Number.isFinite(value)) return fallback;
  return Math.max(MIN_SCREEN_DIM, Math.min(MAX_SCREEN_DIM, Math.round(value)));
}

export function clampWidgetCoord(
  value: number,
  maxCanvas: number,
  size = 0,
): number {
  if (!Number.isFinite(value)) return 0;
  const maxPos = Math.max(0, maxCanvas - Math.min(size, maxCanvas));
  return Math.max(0, Math.min(maxPos, Math.round(value)));
}

export function createEmptyScreenDraft(): ScreenDraft {
  return {
    id: '',
    title: 'Custom GUI',
    width: DEFAULT_SCREEN_WIDTH,
    height: DEFAULT_SCREEN_HEIGHT,
    widgets: [
      {
        id: 'title_label',
        type: 'label',
        x: 8,
        y: 6,
        w: 64,
        h: 10,
        label: 'Custom GUI',
      },
    ],
  };
}

export function screenEntryToDraft(entry: ModScreenEntry): ScreenDraft {
  return {
    id: entry.id,
    title: entry.title,
    width: clampScreenDim(entry.width, DEFAULT_SCREEN_WIDTH),
    height: clampScreenDim(entry.height, DEFAULT_SCREEN_HEIGHT),
    widgets: entry.widgets.map((w) => ({ ...w })),
  };
}

export function getNextSlotIndex(widgets: ScreenWidget[]): number {
  let next = 0;
  for (const w of widgets) {
    if (w.type === 'slot' && typeof w.slotIndex === 'number') {
      next = Math.max(next, w.slotIndex + 1);
    }
  }
  return next;
}

function makeUniqueWidgetId(
  widgets: ScreenWidget[],
  prefix: string,
): string {
  const existing = new Set(widgets.map((w) => w.id));
  let idx = 1;
  while (existing.has(`${prefix}_${idx}`)) {
    idx += 1;
  }
  return `${prefix}_${idx}`;
}

export function createWidgetForScreen(
  type: ScreenWidgetType,
  draft: ScreenDraft,
): ScreenWidget {
  const def = WIDGET_DEFAULTS[type];
  const baseId = makeUniqueWidgetId(draft.widgets, type);

  if (type === 'player_inventory') {
    const x = Math.max(0, Math.round((draft.width - def.w) / 2));
    const y = Math.max(0, draft.height - def.h - 6);
    return {
      id: baseId,
      type,
      x,
      y,
      w: def.w,
      h: def.h,
      slotIndex: 0,
    };
  }

  const sameTypeCount = draft.widgets.filter((w) => w.type === type).length;
  let x = Math.round((draft.width - def.w) / 2);
  let y = Math.round((draft.height - def.h) / 3);

  if (type === 'slot') {
    x = 44 + (sameTypeCount % 5) * 18;
    y = 35 + Math.floor(sameTypeCount / 5) * 18;
    return {
      id: baseId,
      type,
      x: clampWidgetCoord(x, draft.width, def.w),
      y: clampWidgetCoord(y, draft.height, def.h),
      w: def.w,
      h: def.h,
      slotIndex: getNextSlotIndex(draft.widgets),
    };
  }

  if (type === 'progress') {
    x = 76;
    y = 35 + (sameTypeCount % 3) * 20;
    return {
      id: baseId,
      type,
      x: clampWidgetCoord(x, draft.width, def.w),
      y: clampWidgetCoord(y, draft.height, def.h),
      w: def.w,
      h: def.h,
    };
  }

  if (type === 'button') {
    y = 58 + (sameTypeCount % 3) * 22;
    return {
      id: baseId,
      type,
      x: clampWidgetCoord(x, draft.width, def.w),
      y: clampWidgetCoord(y, draft.height, def.h),
      w: def.w,
      h: def.h,
      label: `${def.label ?? 'Button'} ${sameTypeCount + 1}`,
      eventHook: `on${baseId
        .split('_')
        .map((p) => p.charAt(0).toUpperCase() + p.slice(1))
        .join('')}`,
    };
  }

  // label
  x = 8;
  y = 6 + (sameTypeCount % 5) * 12;
  return {
    id: baseId,
    type: 'label',
    x: clampWidgetCoord(x, draft.width, def.w),
    y: clampWidgetCoord(y, draft.height, def.h),
    w: def.w,
    h: def.h,
    label: def.label ?? 'Label',
  };
}

export function getWidgetTypeLabel(
  type: ScreenWidgetType,
  locale: 'ja' | 'en',
): string {
  switch (type) {
    case 'slot':
      return locale === 'ja' ? 'スロット (Slot)' : 'Slot';
    case 'button':
      return locale === 'ja' ? 'ボタン (Button)' : 'Button';
    case 'label':
      return locale === 'ja' ? 'ラベル (Label)' : 'Label';
    case 'progress':
      return locale === 'ja' ? '進捗矢印 (Progress)' : 'Progress Arrow';
    case 'player_inventory':
      return locale === 'ja'
        ? 'プレイヤーインベントリ (9×3+9)'
        : 'Player Inventory (9×3+9)';
  }
}
