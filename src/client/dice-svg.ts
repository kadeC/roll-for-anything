import type { DieType } from '../shared/types';
import {
  DEFAULT_APPEARANCE,
  getRelativeLuminance,
  mixHex,
  type AppearanceSettings,
  type DiceFinish,
} from './appearance';

interface DiePalette {
  base: string;
  light: string;
  dark: string;
  stroke: string;
  edge: string;
  ink: string;
  finish: DiceFinish;
}

const CLASSIC_RPG_PALETTES: Record<DieType, DiePalette> = {
  d2: {
    base: '#E5A020',
    light: '#F8D47C',
    dark: '#A96B0A',
    stroke: '#3D2707',
    edge: '#FCE7AE',
    ink: '#231D17',
    finish: 'metallic',
  },
  d4: {
    base: '#D94826',
    light: '#F27C5E',
    dark: '#962910',
    stroke: '#2C130C',
    edge: '#F9B4A1',
    ink: '#FFFDF9',
    finish: 'satin',
  },
  d6: {
    base: '#FAF5EB',
    light: '#FFFFFF',
    dark: '#DDD2BF',
    stroke: '#2C231A',
    edge: '#FFFFFF',
    ink: '#231D17',
    finish: 'satin',
  },
  d8: {
    base: '#2A6F6A',
    light: '#4FA09A',
    dark: '#184744',
    stroke: '#0E2927',
    edge: '#93D4CF',
    ink: '#FFFDF9',
    finish: 'satin',
  },
  d10: {
    base: '#C85B2B',
    light: '#E88B61',
    dark: '#883511',
    stroke: '#2D1408',
    edge: '#F4BC9F',
    ink: '#FFFDF9',
    finish: 'satin',
  },
  d12: {
    base: '#365889',
    light: '#5D84BD',
    dark: '#1F375B',
    stroke: '#111F33',
    edge: '#9DBCE6',
    ink: '#FFFDF9',
    finish: 'satin',
  },
  d20: {
    base: '#B8332A',
    light: '#E26259',
    dark: '#791B15',
    stroke: '#2B0B09',
    edge: '#F2A39D',
    ink: '#FFFDF9',
    finish: 'satin',
  },
  d100: {
    base: '#242322',
    light: '#4A4540',
    dark: '#121110',
    stroke: '#E5A020',
    edge: '#F6CA65',
    ink: '#F6CA65',
    finish: 'metallic',
  },
};

function resolvePalette(dieType: DieType, appearance: AppearanceSettings): DiePalette {
  switch (appearance.diceStyle) {
    case 'classic-rpg':
      return CLASSIC_RPG_PALETTES[dieType];

    case 'obsidian-gold':
      return {
        base: '#1B1D22',
        light: '#3A3F4A',
        dark: '#0C0E11',
        stroke: '#D4A037',
        edge: '#F5D587',
        ink: '#F6CE70',
        finish: 'metallic',
      };

    case 'brushed-brass':
      return {
        base: '#CFA049',
        light: '#F3DB99',
        dark: '#8F651D',
        stroke: '#3A2707',
        edge: '#FBF0C9',
        ink: '#221707',
        finish: 'metallic',
      };

    case 'ivory-crimson':
      return {
        base: '#F5EDE0',
        light: '#FFFDF9',
        dark: '#D4C5AC',
        stroke: '#5C4B38',
        edge: '#FFFFFF',
        ink: '#B9311E',
        finish: 'matte',
      };

    case 'frosted-emerald':
      return {
        base: '#1D6B57',
        light: '#49A58D',
        dark: '#0E4235',
        stroke: '#87E0C7',
        edge: '#C4F5E6',
        ink: '#F5FDF9',
        finish: 'satin',
      };

    case 'custom': {
      const base = appearance.customDiceColor || '#2D6F6B';
      const lum = getRelativeLuminance(base);
      const light = mixHex(base, '#FFFFFF', appearance.customDiceFinish === 'metallic' ? 0.48 : 0.3);
      const dark = mixHex(base, '#000000', appearance.customDiceFinish === 'matte' ? 0.28 : 0.42);
      const stroke = lum > 0.55 ? mixHex(base, '#1A1612', 0.68) : mixHex(base, '#FFFFFF', 0.35);
      const edge = mixHex(base, '#FFFFFF', 0.6);

      let ink: string;
      if (appearance.customInkMode === 'light') {
        ink = '#FFFDF9';
      } else if (appearance.customInkMode === 'dark') {
        ink = '#1E1914';
      } else if (appearance.customInkMode === 'gold') {
        ink = '#F6CE70';
      } else {
        ink = lum > 0.38 ? '#1E1914' : '#FFFDF9';
      }

      return {
        base,
        light,
        dark,
        stroke,
        edge,
        ink,
        finish: appearance.customDiceFinish,
      };
    }
  }
}

let uidCounter = 0;

function renderD6Pips(value: number, ink: string, edge: string): string {
  const coords: Record<number, Array<[number, number]>> = {
    1: [[60, 60]],
    2: [
      [40, 40],
      [80, 80],
    ],
    3: [
      [39, 39],
      [60, 60],
      [81, 81],
    ],
    4: [
      [40, 40],
      [80, 40],
      [40, 80],
      [80, 80],
    ],
    5: [
      [39, 39],
      [81, 39],
      [60, 60],
      [39, 81],
      [81, 81],
    ],
    6: [
      [40, 36],
      [80, 36],
      [40, 60],
      [80, 60],
      [40, 84],
      [80, 84],
    ],
  };
  const pips = coords[value];
  if (!pips) return '';
  return pips
    .map(
      ([cx, cy]) =>
        `<circle cx="${cx}" cy="${cy + 0.8}" r="6.8" fill="${edge}" opacity="0.3" />` +
        `<circle cx="${cx}" cy="${cy}" r="6.6" fill="${ink}" />`,
    )
    .join('');
}

export function renderDieSvg(
  dieType: DieType,
  displayValue: number | string,
  options?: {
    highlight?: 'winner' | 'reroll' | 'wild' | null;
    appearance?: AppearanceSettings;
    size?: number;
  },
): string {
  const appearance = options?.appearance ?? DEFAULT_APPEARANCE;
  const p = resolvePalette(dieType, appearance);
  const size = options?.size ?? 144;
  const label = String(displayValue);
  const numVal = typeof displayValue === 'number' ? displayValue : Number.NaN;
  const gid = `dg${++uidCounter}`;

  const ringGlow =
    options?.highlight === 'winner'
      ? '#E5A020'
      : options?.highlight === 'wild'
        ? '#F4A261'
        : options?.highlight === 'reroll'
          ? '#93C5FD'
          : null;

  const sheenOpacity = p.finish === 'metallic' ? 0.52 : p.finish === 'satin' ? 0.34 : 0.14;
  const gradStops =
    p.finish === 'metallic'
      ? `<stop offset="0%" stop-color="${p.light}" />
         <stop offset="42%" stop-color="${p.base}" />
         <stop offset="72%" stop-color="${p.light}" stop-opacity="0.92" />
         <stop offset="100%" stop-color="${p.dark}" />`
      : p.finish === 'matte'
        ? `<stop offset="0%" stop-color="${p.light}" />
           <stop offset="100%" stop-color="${p.base}" />`
        : `<stop offset="0%" stop-color="${p.light}" />
           <stop offset="52%" stop-color="${p.base}" />
           <stop offset="100%" stop-color="${p.dark}" />`;

  const defs = `
    <defs>
      <linearGradient id="${gid}" x1="15%" y1="8%" x2="88%" y2="92%">
        ${gradStops}
      </linearGradient>
      <radialGradient id="${gid}-spec" cx="32%" cy="24%" r="58%">
        <stop offset="0%" stop-color="#FFFFFF" stop-opacity="${sheenOpacity}" />
        <stop offset="100%" stop-color="#FFFFFF" stop-opacity="0" />
      </radialGradient>
    </defs>
  `;

  let shape = '';
  let textY = 69;
  let fontSize = label.length >= 3 ? 24 : label.length === 2 ? 31 : 36;

  switch (dieType) {
    case 'd2': {
      shape = `
        <circle cx="60" cy="60" r="48" fill="url(#${gid})" stroke="${p.stroke}" stroke-width="3.2" />
        <circle cx="60" cy="60" r="45" fill="url(#${gid}-spec)" />
        <circle cx="60" cy="60" r="38" fill="none" stroke="${p.edge}" stroke-width="1.8" stroke-dasharray="5 4" opacity="0.7" />
      `;
      textY = 71;
      break;
    }

    case 'd4': {
      shape = `
        <polygon points="60,10 108,98 12,98" fill="url(#${gid})" stroke="${p.stroke}" stroke-width="3.2" stroke-linejoin="round" />
        <polygon points="60,10 60,72 12,98" fill="${p.light}" opacity="${sheenOpacity}" />
        <polygon points="60,10 108,98 60,72" fill="${p.dark}" opacity="0.34" />
        <line x1="60" y1="10" x2="60" y2="72" stroke="${p.edge}" stroke-width="1.4" opacity="0.45" />
      `;
      textY = 81;
      fontSize = 31;
      break;
    }

    case 'd6': {
      const showPips =
        appearance.d6UsePips && Number.isInteger(numVal) && numVal >= 1 && numVal <= 6;
      shape = `
        <rect x="16" y="16" width="88" height="88" rx="19" fill="url(#${gid})" stroke="${p.stroke}" stroke-width="3.2" />
        <rect x="16" y="16" width="88" height="88" rx="19" fill="url(#${gid}-spec)" />
        <rect x="23" y="23" width="74" height="74" rx="13" fill="none" stroke="${p.edge}" stroke-width="1.5" opacity="0.48" />
        ${showPips ? renderD6Pips(numVal, p.ink, p.edge) : ''}
      `;
      if (showPips) {
        return wrapSvg(defs, shape, '', ringGlow, dieType, size);
      }
      textY = 71;
      break;
    }

    case 'd8': {
      shape = `
        <polygon points="60,8 108,60 60,112 12,60" fill="url(#${gid})" stroke="${p.stroke}" stroke-width="3.2" stroke-linejoin="round" />
        <polygon points="60,8 108,60 60,60" fill="${p.light}" opacity="${sheenOpacity}" />
        <polygon points="60,60 108,60 60,112" fill="${p.dark}" opacity="0.4" />
        <polygon points="60,23 92,60 60,97 28,60" fill="none" stroke="${p.edge}" stroke-width="1.5" opacity="0.55" />
      `;
      textY = 70;
      break;
    }

    case 'd10': {
      shape = `
        <polygon points="60,8 106,52 94,86 60,112 26,86 14,52" fill="url(#${gid})" stroke="${p.stroke}" stroke-width="3.2" stroke-linejoin="round" />
        <polygon points="60,8 106,52 60,72 14,52" fill="${p.light}" opacity="${sheenOpacity}" />
        <polygon points="60,72 94,86 60,112 26,86" fill="${p.dark}" opacity="0.42" />
        <polyline points="14,52 60,72 106,52" fill="none" stroke="${p.edge}" stroke-width="1.5" opacity="0.5" />
      `;
      textY = 67;
      fontSize = label.length >= 2 ? 28 : 33;
      break;
    }

    case 'd12': {
      shape = `
        <polygon points="60,8 101,29 109,74 79,109 41,109 11,74 19,29" fill="url(#${gid})" stroke="${p.stroke}" stroke-width="3.2" stroke-linejoin="round" />
        <polygon points="60,8 101,29 109,74 79,109 41,109 11,74 19,29" fill="url(#${gid}-spec)" />
        <polygon points="60,25 89,46 78,81 42,81 31,46" fill="${p.light}" opacity="0.2" stroke="${p.edge}" stroke-width="1.6" stroke-linejoin="round" />
        <line x1="60" y1="8" x2="60" y2="25" stroke="${p.edge}" stroke-width="1.3" opacity="0.45" />
        <line x1="101" y1="29" x2="89" y2="46" stroke="${p.edge}" stroke-width="1.3" opacity="0.45" />
        <line x1="19" y1="29" x2="31" y2="46" stroke="${p.edge}" stroke-width="1.3" opacity="0.45" />
        <line x1="79" y1="109" x2="78" y2="81" stroke="${p.edge}" stroke-width="1.3" opacity="0.45" />
        <line x1="41" y1="109" x2="42" y2="81" stroke="${p.edge}" stroke-width="1.3" opacity="0.45" />
      `;
      textY = 68;
      fontSize = label.length >= 2 ? 28 : 33;
      break;
    }

    case 'd20': {
      shape = `
        <polygon points="60,7 107,33 107,87 60,113 13,87 13,33" fill="url(#${gid})" stroke="${p.stroke}" stroke-width="3.2" stroke-linejoin="round" />
        <polygon points="60,7 107,33 107,87 60,113 13,87 13,33" fill="url(#${gid}-spec)" />
        <polygon points="60,7 107,33 60,29 13,33" fill="${p.light}" opacity="${sheenOpacity}" />
        <polygon points="60,84 107,87 60,113 13,87" fill="${p.dark}" opacity="0.45" />
        <polygon points="60,23 92,81 28,81" fill="${p.light}" opacity="0.16" stroke="${p.edge}" stroke-width="1.7" stroke-linejoin="round" />
        <line x1="60" y1="7" x2="60" y2="23" stroke="${p.edge}" stroke-width="1.3" opacity="0.5" />
        <line x1="107" y1="33" x2="92" y2="81" stroke="${p.edge}" stroke-width="1.3" opacity="0.42" />
        <line x1="13" y1="33" x2="28" y2="81" stroke="${p.edge}" stroke-width="1.3" opacity="0.42" />
        <line x1="107" y1="87" x2="92" y2="81" stroke="${p.edge}" stroke-width="1.3" opacity="0.42" />
        <line x1="13" y1="87" x2="28" y2="81" stroke="${p.edge}" stroke-width="1.3" opacity="0.42" />
      `;
      textY = 71;
      fontSize = label.length >= 2 ? 27 : 32;
      break;
    }

    case 'd100': {
      shape = `
        <polygon points="60,7 106,33 106,87 60,113 14,87 14,33" fill="url(#${gid})" stroke="${p.stroke}" stroke-width="3.2" stroke-linejoin="round" />
        <polygon points="60,7 106,33 106,87 60,113 14,87 14,33" fill="url(#${gid}-spec)" />
        <polygon points="60,17 97,38 97,82 60,103 23,82 23,38" fill="${p.light}" opacity="0.18" stroke="${p.edge}" stroke-width="1.4" stroke-linejoin="round" />
      `;
      textY = 69;
      fontSize = label.length >= 3 ? 24 : label.length === 2 ? 31 : 35;
      break;
    }
  }

  const textEl = `
    <text
      x="60"
      y="${textY}"
      text-anchor="middle"
      font-family="JetBrains Mono, monospace"
      font-weight="700"
      font-size="${fontSize}"
      fill="${p.ink}"
      letter-spacing="-0.03em"
    >${escapeXml(label)}</text>
  `;

  return wrapSvg(defs, shape, textEl, ringGlow, dieType, size);
}

function wrapSvg(
  defs: string,
  shape: string,
  textEl: string,
  ringGlow: string | null,
  dieType: DieType,
  size: number,
): string {
  const halo = ringGlow
    ? `<circle cx="60" cy="60" r="56" fill="none" stroke="${ringGlow}" stroke-width="2.8" stroke-dasharray="8 6" opacity="0.9" />`
    : '';
  return `<svg class="die-svg die-${dieType}" viewBox="0 0 120 120" width="${size}" height="${size}" role="img" aria-hidden="true">${defs}${halo}${shape}${textEl}</svg>`;
}

function escapeXml(str: string): string {
  return str
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;');
}
