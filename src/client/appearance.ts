export type ThemeId =
  | 'walnut-atelier'
  | 'obsidian-lounge'
  | 'kyoto-matcha'
  | 'midnight-speakeasy'
  | 'terrazzo-diner';

export type BackgroundId =
  | 'ambient-silk'
  | 'candlelight-hearth'
  | 'topographic-contours'
  | 'celestial-linen'
  | 'minimal-clean';

export type DiceStyleId =
  | 'classic-rpg'
  | 'obsidian-gold'
  | 'brushed-brass'
  | 'ivory-crimson'
  | 'frosted-emerald'
  | 'custom';

export type DiceFinish = 'matte' | 'satin' | 'metallic';

export interface AppearanceSettings {
  theme: ThemeId;
  background: BackgroundId;
  diceStyle: DiceStyleId;
  customDiceColor: string;
  customInkMode: 'auto' | 'light' | 'dark' | 'gold';
  customDiceFinish: DiceFinish;
  d6UsePips: boolean;
}

export interface ThemeMeta {
  id: ThemeId;
  name: string;
  mode: 'light' | 'dark';
  tagline: string;
  swatches: [string, string, string, string, string];
}

export interface BackgroundMeta {
  id: BackgroundId;
  name: string;
  tagline: string;
}

export interface DiceStyleMeta {
  id: DiceStyleId;
  name: string;
  tagline: string;
  previewBg: string;
  previewInk: string;
  previewAccent: string;
}

export const THEMES: readonly ThemeMeta[] = [
  {
    id: 'walnut-atelier',
    name: 'Walnut Atelier',
    mode: 'light',
    tagline: 'Warm letterpress cream, walnut trim & heritage green felt',
    swatches: ['#FAF6EE', '#FFFDF9', '#C9BBA4', '#D94826', '#1C3A2E'],
  },
  {
    id: 'obsidian-lounge',
    name: 'Obsidian Lounge',
    mode: 'dark',
    tagline: 'Smoked charcoal slate, brushed brass & emerald casino baize',
    swatches: ['#111419', '#191E26', '#3D4655', '#E0A342', '#132D25'],
  },
  {
    id: 'kyoto-matcha',
    name: 'Kyoto Matcha',
    mode: 'light',
    tagline: 'Washi alabaster, ceremonial matcha & warm persimmon',
    swatches: ['#F3F6F0', '#FBFCF9', '#B2C3AD', '#3D7A55', '#1E3529'],
  },
  {
    id: 'midnight-speakeasy',
    name: 'Midnight Speakeasy',
    mode: 'dark',
    tagline: 'Deep coastal slate, burnished copper & midnight velvet tray',
    swatches: ['#0C141F', '#131E2D', '#354C6B', '#E07A47', '#112938'],
  },
  {
    id: 'terrazzo-diner',
    name: 'Terrazzo Diner',
    mode: 'light',
    tagline: 'Crisp porcelain, cobalt tile & warm terracotta felt',
    swatches: ['#F8FAFC', '#FFFFFF', '#C3CCD8', '#1D4ED8', '#5C221B'],
  },
] as const;

export const BACKGROUNDS: readonly BackgroundMeta[] = [
  {
    id: 'ambient-silk',
    name: 'Ambient Silk',
    tagline: 'Soft studio color washes with tactile fine grain',
  },
  {
    id: 'candlelight-hearth',
    name: 'Candlelight Hearth',
    tagline: 'Warm gently breathing horizon glow for dinner & game nights',
  },
  {
    id: 'topographic-contours',
    name: 'Topographic Map',
    tagline: 'Delicate architectural contour lines inspired by tabletop maps',
  },
  {
    id: 'celestial-linen',
    name: 'Celestial Arcs',
    tagline: 'Subtle compass arcs & orbital geometry behind the table',
  },
  {
    id: 'minimal-clean',
    name: 'Minimal Matte',
    tagline: 'Pure quiet canvas with zero background texture',
  },
] as const;

export const DICE_STYLES: readonly DiceStyleMeta[] = [
  {
    id: 'classic-rpg',
    name: 'Classic RPG Set',
    tagline: 'Signature tabletop color for each polyhedral die',
    previewBg: '#D94826',
    previewInk: '#FFFDF9',
    previewAccent: '#E5A020',
  },
  {
    id: 'obsidian-gold',
    name: 'Obsidian & Gold',
    tagline: 'Volcanic dark glass with razor gold-leaf engravings',
    previewBg: '#1C1E22',
    previewInk: '#F4C96B',
    previewAccent: '#D4A037',
  },
  {
    id: 'brushed-brass',
    name: 'Brushed Brass',
    tagline: 'Machined solid metal sheen with recessed espresso ink',
    previewBg: '#CFA14B',
    previewInk: '#231A0B',
    previewAccent: '#F3DC9E',
  },
  {
    id: 'ivory-crimson',
    name: 'Ivory Heirloom',
    tagline: 'Warm carved bone ivory with vermilion-filled engravings',
    previewBg: '#F6EFE1',
    previewInk: '#B83320',
    previewAccent: '#D8C9AE',
  },
  {
    id: 'frosted-emerald',
    name: 'Frosted Jade',
    tagline: 'Translucent sea-glass emerald with frosted bevel edges',
    previewBg: '#1F6A57',
    previewInk: '#F4FBF8',
    previewAccent: '#6AD1B4',
  },
  {
    id: 'custom',
    name: 'Custom Forge',
    tagline: 'Dial in your own custom color, ink & surface finish',
    previewBg: '#3A5BA0',
    previewInk: '#FFFFFF',
    previewAccent: '#93C5FD',
  },
] as const;

export const CUSTOM_COLOR_PRESETS: readonly string[] = [
  '#D94826',
  '#2D6F6B',
  '#2957BD',
  '#C87D20',
  '#8C2D46',
  '#26292E',
  '#4B6B43',
  '#F2EAE0',
] as const;

const STORAGE_KEY = 'rfa_appearance_v2';

export const DEFAULT_APPEARANCE: AppearanceSettings = {
  theme: 'walnut-atelier',
  background: 'ambient-silk',
  diceStyle: 'classic-rpg',
  customDiceColor: '#2D6F6B',
  customInkMode: 'auto',
  customDiceFinish: 'satin',
  d6UsePips: true,
};

export function loadAppearance(): AppearanceSettings {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return { ...DEFAULT_APPEARANCE };
    const parsed = JSON.parse(raw) as Partial<AppearanceSettings>;
    return {
      theme: THEMES.some((t) => t.id === parsed.theme)
        ? (parsed.theme as ThemeId)
        : DEFAULT_APPEARANCE.theme,
      background: BACKGROUNDS.some((b) => b.id === parsed.background)
        ? (parsed.background as BackgroundId)
        : DEFAULT_APPEARANCE.background,
      diceStyle: DICE_STYLES.some((d) => d.id === parsed.diceStyle)
        ? (parsed.diceStyle as DiceStyleId)
        : DEFAULT_APPEARANCE.diceStyle,
      customDiceColor:
        typeof parsed.customDiceColor === 'string' && /^#[0-9a-fA-F]{6}$/.test(parsed.customDiceColor)
          ? parsed.customDiceColor
          : DEFAULT_APPEARANCE.customDiceColor,
      customInkMode:
        parsed.customInkMode === 'light' ||
        parsed.customInkMode === 'dark' ||
        parsed.customInkMode === 'gold'
          ? parsed.customInkMode
          : 'auto',
      customDiceFinish:
        parsed.customDiceFinish === 'matte' || parsed.customDiceFinish === 'metallic'
          ? parsed.customDiceFinish
          : 'satin',
      d6UsePips: typeof parsed.d6UsePips === 'boolean' ? parsed.d6UsePips : true,
    };
  } catch {
    return { ...DEFAULT_APPEARANCE };
  }
}

export function saveAppearance(settings: AppearanceSettings): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
  } catch {
    // ignore storage errors
  }
}

export function applyAppearanceToDocument(settings: AppearanceSettings): void {
  const root = document.documentElement;
  const themeMeta = THEMES.find((t) => t.id === settings.theme) ?? THEMES[0];
  root.dataset.theme = themeMeta.id;
  root.dataset.bg = settings.background;
  root.dataset.colorMode = themeMeta.mode;
  root.style.colorScheme = themeMeta.mode;

  const themeColorMeta = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]');
  if (themeColorMeta) {
    themeColorMeta.content = themeMeta.swatches[0];
  }
}

/**
 * Compute relative luminance (WCAG 2.1) for a 6-digit hex color to pick
 * a guaranteed readable ink color on custom user-selected dice colors.
 */
export function getRelativeLuminance(hex: string): number {
  const clean = hex.replace('#', '');
  const r = parseInt(clean.slice(0, 2), 16) / 255;
  const g = parseInt(clean.slice(2, 4), 16) / 255;
  const b = parseInt(clean.slice(4, 6), 16) / 255;
  const toLinear = (c: number) => (c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4));
  return 0.2126 * toLinear(r) + 0.7152 * toLinear(g) + 0.0722 * toLinear(b);
}

export function mixHex(hexA: string, hexB: string, weightB: number): string {
  const a = hexA.replace('#', '');
  const b = hexB.replace('#', '');
  const w = Math.max(0, Math.min(1, weightB));
  const ar = parseInt(a.slice(0, 2), 16);
  const ag = parseInt(a.slice(2, 4), 16);
  const ab = parseInt(a.slice(4, 6), 16);
  const br = parseInt(b.slice(0, 2), 16);
  const bg = parseInt(b.slice(2, 4), 16);
  const bb = parseInt(b.slice(4, 6), 16);
  const r = Math.round(ar * (1 - w) + br * w);
  const g = Math.round(ag * (1 - w) + bg * w);
  const bl = Math.round(ab * (1 - w) + bb * w);
  return `#${r.toString(16).padStart(2, '0')}${g.toString(16).padStart(2, '0')}${bl.toString(16).padStart(2, '0')}`;
}
