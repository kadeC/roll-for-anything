import type { DieType } from '../shared/types';

interface DiePalette {
  base: string;
  light: string;
  dark: string;
  stroke: string;
  ink: string;
}

const DIE_PALETTES: Record<DieType, DiePalette> = {
  d2: {
    base: '#E5A020',
    light: '#F6CA65',
    dark: '#B57610',
    stroke: '#3D2707',
    ink: '#231D17',
  },
  d4: {
    base: '#D94826',
    light: '#F07454',
    dark: '#9E2E14',
    stroke: '#2C130C',
    ink: '#FFFDF9',
  },
  d6: {
    base: '#FAF6EE',
    light: '#FFFFFF',
    dark: '#E2D8C7',
    stroke: '#2C231A',
    ink: '#231D17',
  },
  d8: {
    base: '#2D6F6B',
    light: '#4B9691',
    dark: '#1C4B48',
    stroke: '#102927',
    ink: '#FFFDF9',
  },
  d10: {
    base: '#C85B2B',
    light: '#E38354',
    dark: '#8F3914',
    stroke: '#2D1408',
    ink: '#FFFDF9',
  },
  d12: {
    base: '#395B8A',
    light: '#5A7FB1',
    dark: '#223B5E',
    stroke: '#122033',
    ink: '#FFFDF9',
  },
  d20: {
    base: '#B8332A',
    light: '#DC5B52',
    dark: '#7D1E18',
    stroke: '#2B0B09',
    ink: '#FFFDF9',
  },
  d100: {
    base: '#262422',
    light: '#45403B',
    dark: '#141210',
    stroke: '#E5A020',
    ink: '#F6CA65',
  },
};

function renderD6Pips(value: number, ink: string): string {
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
    .map(([cx, cy]) => `<circle cx="${cx}" cy="${cy}" r="6.8" fill="${ink}" />`)
    .join('');
}

export function renderDieSvg(
  dieType: DieType,
  displayValue: number | string,
  options?: { highlight?: 'winner' | 'reroll' | 'wild' | null },
): string {
  const p = DIE_PALETTES[dieType];
  const label = String(displayValue);
  const numVal = typeof displayValue === 'number' ? displayValue : Number.NaN;
  const ringGlow =
    options?.highlight === 'winner'
      ? '#E5A020'
      : options?.highlight === 'wild'
        ? '#F4A261'
        : options?.highlight === 'reroll'
          ? '#93C5FD'
          : null;

  let shape = '';
  let textY = 69;
  let fontSize = label.length >= 3 ? 25 : label.length === 2 ? 31 : 36;

  switch (dieType) {
    case 'd2': {
      shape = `
        <circle cx="60" cy="60" r="48" fill="${p.base}" stroke="${p.stroke}" stroke-width="3.5" />
        <circle cx="60" cy="60" r="39" fill="none" stroke="${p.light}" stroke-width="2.2" stroke-dasharray="5 4" />
        <path d="M22,42 A44,44 0 0,1 98,42 L90,52 A35,35 0 0,0 30,52 Z" fill="${p.light}" opacity="0.45" />
      `;
      textY = 71;
      break;
    }

    case 'd4': {
      shape = `
        <polygon points="60,10 108,98 12,98" fill="${p.base}" stroke="${p.stroke}" stroke-width="3.5" stroke-linejoin="round" />
        <polygon points="60,10 60,72 12,98" fill="${p.light}" opacity="0.35" />
        <polygon points="60,10 108,98 60,72" fill="${p.dark}" opacity="0.35" />
        <line x1="60" y1="10" x2="60" y2="72" stroke="${p.stroke}" stroke-width="1.5" opacity="0.35" />
      `;
      textY = 81;
      fontSize = 31;
      break;
    }

    case 'd6': {
      const showPips = Number.isInteger(numVal) && numVal >= 1 && numVal <= 6;
      shape = `
        <rect x="16" y="16" width="88" height="88" rx="18" fill="${p.base}" stroke="${p.stroke}" stroke-width="3.5" />
        <path d="M34,19 H86 Q101,19 101,34 V40 H19 V34 Q19,19 34,19 Z" fill="${p.light}" opacity="0.65" />
        <rect x="22" y="22" width="76" height="76" rx="13" fill="none" stroke="${p.dark}" stroke-width="2" />
        ${showPips ? renderD6Pips(numVal, p.ink) : ''}
      `;
      if (showPips) {
        return wrapSvg(shape, '', ringGlow, dieType);
      }
      textY = 71;
      break;
    }

    case 'd8': {
      shape = `
        <polygon points="60,8 108,60 60,112 12,60" fill="${p.base}" stroke="${p.stroke}" stroke-width="3.5" stroke-linejoin="round" />
        <polygon points="60,8 108,60 60,60" fill="${p.light}" opacity="0.4" />
        <polygon points="60,60 108,60 60,112" fill="${p.dark}" opacity="0.45" />
        <polygon points="60,24 91,60 60,96 29,60" fill="none" stroke="${p.ink}" stroke-width="1.5" opacity="0.45" />
      `;
      textY = 70;
      break;
    }

    case 'd10': {
      shape = `
        <polygon points="60,8 106,52 94,86 60,112 26,86 14,52" fill="${p.base}" stroke="${p.stroke}" stroke-width="3.5" stroke-linejoin="round" />
        <polygon points="60,8 106,52 60,72 14,52" fill="${p.light}" opacity="0.35" />
        <polygon points="60,72 94,86 60,112 26,86" fill="${p.dark}" opacity="0.45" />
        <polyline points="14,52 60,72 106,52" fill="none" stroke="${p.ink}" stroke-width="1.5" opacity="0.4" />
      `;
      textY = 67;
      fontSize = label.length >= 2 ? 28 : 33;
      break;
    }

    case 'd12': {
      shape = `
        <polygon points="60,8 101,29 109,74 79,109 41,109 11,74 19,29" fill="${p.base}" stroke="${p.stroke}" stroke-width="3.5" stroke-linejoin="round" />
        <polygon points="60,26 88,46 77,80 43,80 32,46" fill="${p.light}" opacity="0.3" stroke="${p.ink}" stroke-width="1.6" stroke-linejoin="round" />
        <line x1="60" y1="8" x2="60" y2="26" stroke="${p.ink}" stroke-width="1.4" opacity="0.45" />
        <line x1="101" y1="29" x2="88" y2="46" stroke="${p.ink}" stroke-width="1.4" opacity="0.45" />
        <line x1="19" y1="29" x2="32" y2="46" stroke="${p.ink}" stroke-width="1.4" opacity="0.45" />
        <line x1="79" y1="109" x2="77" y2="80" stroke="${p.ink}" stroke-width="1.4" opacity="0.45" />
        <line x1="41" y1="109" x2="43" y2="80" stroke="${p.ink}" stroke-width="1.4" opacity="0.45" />
      `;
      textY = 68;
      fontSize = label.length >= 2 ? 28 : 33;
      break;
    }

    case 'd20': {
      shape = `
        <polygon points="60,7 107,33 107,87 60,113 13,87 13,33" fill="${p.base}" stroke="${p.stroke}" stroke-width="3.5" stroke-linejoin="round" />
        <polygon points="60,7 107,33 60,30 13,33" fill="${p.light}" opacity="0.45" />
        <polygon points="60,84 107,87 60,113 13,87" fill="${p.dark}" opacity="0.5" />
        <polygon points="60,24 91,80 29,80" fill="${p.light}" opacity="0.22" stroke="${p.ink}" stroke-width="1.8" stroke-linejoin="round" />
        <line x1="60" y1="7" x2="60" y2="24" stroke="${p.ink}" stroke-width="1.3" opacity="0.5" />
        <line x1="107" y1="33" x2="91" y2="80" stroke="${p.ink}" stroke-width="1.3" opacity="0.4" />
        <line x1="13" y1="33" x2="29" y2="80" stroke="${p.ink}" stroke-width="1.3" opacity="0.4" />
        <line x1="107" y1="87" x2="91" y2="80" stroke="${p.ink}" stroke-width="1.3" opacity="0.4" />
        <line x1="13" y1="87" x2="29" y2="80" stroke="${p.ink}" stroke-width="1.3" opacity="0.4" />
      `;
      textY = 71;
      fontSize = label.length >= 2 ? 27 : 32;
      break;
    }

    case 'd100': {
      shape = `
        <polygon points="60,7 106,33 106,87 60,113 14,87 14,33" fill="${p.base}" stroke="${p.stroke}" stroke-width="3.5" stroke-linejoin="round" />
        <polygon points="60,17 97,38 97,82 60,103 23,82 23,38" fill="${p.light}" opacity="0.22" stroke="${p.stroke}" stroke-width="1.4" stroke-linejoin="round" />
      `;
      textY = 69;
      fontSize = label.length >= 3 ? 25 : label.length === 2 ? 31 : 35;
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

  return wrapSvg(shape, textEl, ringGlow, dieType);
}

function wrapSvg(shape: string, textEl: string, ringGlow: string | null, dieType: DieType): string {
  const halo = ringGlow
    ? `<circle cx="60" cy="60" r="56" fill="none" stroke="${ringGlow}" stroke-width="3" stroke-dasharray="8 6" opacity="0.85" />`
    : '';
  return `<svg class="die-svg die-${dieType}" viewBox="0 0 120 120" width="136" height="136" role="img" aria-hidden="true">${halo}${shape}${textEl}</svg>`;
}

function escapeXml(str: string): string {
  return str
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;');
}
