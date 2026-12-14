import type { CategoryStep, DieSpec, ExtraFaceRule, RollMode, RollOutcome } from './types';

export const DIE_LADDER: readonly DieSpec[] = [
  { type: 'd2', sides: 2, name: 'd2', shapeName: 'Coin Flip' },
  { type: 'd4', sides: 4, name: 'd4', shapeName: '4-Sided Tetrahedron' },
  { type: 'd6', sides: 6, name: 'd6', shapeName: '6-Sided Cube' },
  { type: 'd8', sides: 8, name: 'd8', shapeName: '8-Sided Octahedron' },
  { type: 'd10', sides: 10, name: 'd10', shapeName: '10-Sided Trapezohedron' },
  { type: 'd12', sides: 12, name: 'd12', shapeName: '12-Sided Dodecahedron' },
  { type: 'd20', sides: 20, name: 'd20', shapeName: '20-Sided Icosahedron' },
  { type: 'd100', sides: 100, name: 'd100', shapeName: '100-Sided Percentile' },
] as const;

export function selectDieForCount(optionCount: number): DieSpec {
  const effective = Math.max(2, optionCount);
  for (const die of DIE_LADDER) {
    if (effective <= die.sides) {
      return die;
    }
  }
  return DIE_LADDER[DIE_LADDER.length - 1];
}

/**
 * Unbiased cryptographically random integer in [min, max] inclusive
 * using rejection sampling over Web Crypto getRandomValues.
 */
export function rollSecureInt(min: number, max: number): number {
  const range = max - min + 1;
  if (range <= 1) return min;
  const maxUint32 = 0xffffffff;
  const limit = maxUint32 - ((maxUint32 + 1) % range);
  const buf = new Uint32Array(1);
  let value = 0;
  do {
    crypto.getRandomValues(buf);
    value = buf[0];
  } while (value > limit);
  return min + (value % range);
}

export function evaluateRoll(
  category: CategoryStep,
  rolledNumber: number,
  mode: RollMode,
  extraFaceRule: ExtraFaceRule,
  rolledBy: string,
  rollId: string = crypto.randomUUID(),
): RollOutcome {
  const die = selectDieForCount(category.options.length);
  const clamped = Math.max(1, Math.min(die.sides, Math.floor(rolledNumber)));
  const matchedOption = category.options[clamped - 1] ?? null;

  if (matchedOption) {
    return {
      rollId,
      categoryId: category.id,
      dieType: die.type,
      dieSides: die.sides,
      rolledNumber: clamped,
      mode,
      status: 'option',
      winningOptionId: matchedOption.id,
      winningOptionText: matchedOption.text,
      rolledAt: Date.now(),
      rolledBy,
    };
  }

  return {
    rollId,
    categoryId: category.id,
    dieType: die.type,
    dieSides: die.sides,
    rolledNumber: clamped,
    mode,
    status: extraFaceRule === 'wild' ? 'wild' : 'reroll',
    winningOptionId: null,
    winningOptionText: extraFaceRule === 'wild' ? "Wild! Host's Choice" : 'Re-roll!',
    rolledAt: Date.now(),
    rolledBy,
  };
}

export function formatExtraFaceLabel(rule: ExtraFaceRule): string {
  return rule === 'wild' ? "Wild / Host's Choice" : 'Re-roll';
}

export function generateRoomCode(): string {
  // Unambiguous uppercase letters (excludes I, O, L to avoid confusion when read aloud)
  const alphabet = 'ABCDEFGHJKMNPQRSTUVWXYZ';
  let code = '';
  for (let i = 0; i < 4; i++) {
    code += alphabet[rollSecureInt(0, alphabet.length - 1)];
  }
  return code;
}

export function normalizeRoomCode(raw: string): string {
  return raw.toUpperCase().replace(/[^A-Z]/g, '').slice(0, 4);
}
