import { DIE_LADDER, rollSecureInt } from '../shared/dice';
import type { DieType } from '../shared/types';
import {
  applyAppearanceToDocument,
  BACKGROUNDS,
  CUSTOM_COLOR_PRESETS,
  DEFAULT_APPEARANCE,
  DICE_STYLES,
  saveAppearance,
  THEMES,
  type AppearanceSettings,
  type DiceFinish,
} from './appearance';
import { renderDieSvg } from './dice-svg';
import { soundEngine } from './sound';

export interface StudioControllerOptions {
  getAppearance: () => AppearanceSettings;
  setAppearance: (next: AppearanceSettings) => void;
}

const PREVIEW_DICE: readonly DieType[] = ['d20', 'd12', 'd10', 'd8', 'd6', 'd4', 'd2'];

export function initStudioCustomizer(opts: StudioControllerOptions): {
  open: () => void;
  refreshLabels: () => void;
} {
  const studioDialog = document.getElementById('studio-dialog') as HTMLDialogElement;
  const previewBtn = document.getElementById('studio-preview-btn') as HTMLButtonElement;
  const previewDie = document.getElementById('studio-preview-die') as HTMLElement;
  const dieSwitcher = document.getElementById('studio-die-switcher') as HTMLElement;
  const themeGrid = document.getElementById('studio-theme-grid') as HTMLElement;
  const bgGrid = document.getElementById('studio-bg-grid') as HTMLElement;
  const diceGrid = document.getElementById('studio-dice-grid') as HTMLElement;
  const customForgePanel = document.getElementById('custom-forge-panel') as HTMLElement;
  const forgeSwatches = document.getElementById('forge-swatches') as HTMLElement;
  const forgeColorInput = document.getElementById('forge-color-input') as HTMLInputElement;
  const forgeColorHex = document.getElementById('forge-color-hex') as HTMLElement;
  const btnD6Pips = document.getElementById('btn-d6-pips') as HTMLButtonElement;
  const btnD6Numerals = document.getElementById('btn-d6-numerals') as HTMLButtonElement;
  const btnReset = document.getElementById('btn-reset-appearance') as HTMLButtonElement;
  const studioDot = document.getElementById('studio-dot') as HTMLElement;
  const trayStyleLabel = document.getElementById('tray-dice-style-label') as HTMLElement;

  let previewDieType: DieType = 'd20';
  let previewValue: number = 20;

  function update(patch: Partial<AppearanceSettings>): void {
    const next: AppearanceSettings = { ...opts.getAppearance(), ...patch };
    saveAppearance(next);
    applyAppearanceToDocument(next);
    opts.setAppearance(next);
    renderStudio();
  }

  function renderPreview(): void {
    const app = opts.getAppearance();
    previewDie.innerHTML = renderDieSvg(previewDieType, previewValue, {
      appearance: app,
      size: 108,
    });
  }

  function refreshLabels(): void {
    const app = opts.getAppearance();
    const styleMeta = DICE_STYLES.find((d) => d.id === app.diceStyle) ?? DICE_STYLES[0];
    trayStyleLabel.textContent =
      app.diceStyle === 'custom' ? `Custom (${app.customDiceFinish})` : styleMeta.name;
    studioDot.style.background =
      app.diceStyle === 'custom' ? app.customDiceColor : styleMeta.previewBg;
  }

  function renderStudio(): void {
    const app = opts.getAppearance();
    refreshLabels();
    renderPreview();

    // Preview die shape chips
    dieSwitcher.innerHTML = '';
    for (const dt of PREVIEW_DICE) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'studio-die-chip';
      btn.textContent = dt;
      btn.setAttribute('aria-pressed', String(dt === previewDieType));
      btn.addEventListener('click', () => {
        previewDieType = dt;
        const spec = DIE_LADDER.find((d) => d.type === dt);
        previewValue = spec ? spec.sides : 6;
        renderStudio();
      });
      dieSwitcher.appendChild(btn);
    }

    // Theme cards
    themeGrid.innerHTML = '';
    for (const theme of THEMES) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'studio-option-card';
      btn.setAttribute('role', 'radio');
      btn.setAttribute('aria-checked', String(app.theme === theme.id));

      const textWrap = document.createElement('span');
      textWrap.className = 'studio-card-text';

      const title = document.createElement('span');
      title.className = 'studio-card-title';
      title.textContent = theme.name;

      const modeBadge = document.createElement('span');
      modeBadge.className = 'studio-mode-badge';
      modeBadge.textContent = theme.mode;
      title.appendChild(modeBadge);

      const sub = document.createElement('span');
      sub.className = 'studio-card-sub';
      sub.textContent = theme.tagline;

      textWrap.append(title, sub);

      const swatches = document.createElement('span');
      swatches.className = 'swatch-trio';
      swatches.setAttribute('aria-hidden', 'true');
      for (const hex of theme.swatches) {
        const dot = document.createElement('span');
        dot.className = 'swatch-dot';
        dot.style.backgroundColor = hex;
        swatches.appendChild(dot);
      }

      btn.append(textWrap, swatches);
      btn.addEventListener('click', () => update({ theme: theme.id }));
      themeGrid.appendChild(btn);
    }

    // Atmospheric Background cards
    bgGrid.innerHTML = '';
    for (const bg of BACKGROUNDS) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'studio-option-card';
      btn.setAttribute('role', 'radio');
      btn.setAttribute('aria-checked', String(app.background === bg.id));

      const textWrap = document.createElement('span');
      textWrap.className = 'studio-card-text';

      const title = document.createElement('span');
      title.className = 'studio-card-title';
      title.textContent = bg.name;

      const sub = document.createElement('span');
      sub.className = 'studio-card-sub';
      sub.textContent = bg.tagline;

      textWrap.append(title, sub);
      btn.appendChild(textWrap);
      btn.addEventListener('click', () => update({ background: bg.id }));
      bgGrid.appendChild(btn);
    }

    // Dice Style cards
    diceGrid.innerHTML = '';
    for (const style of DICE_STYLES) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'studio-option-card dice-style-card';
      btn.setAttribute('role', 'radio');
      btn.setAttribute('aria-checked', String(app.diceStyle === style.id));

      const top = document.createElement('span');
      top.className = 'dice-style-top';

      const title = document.createElement('span');
      title.className = 'studio-card-title';
      title.textContent = style.name;

      const badge = document.createElement('span');
      badge.className = 'dice-mini-badge';
      badge.setAttribute('aria-hidden', 'true');
      badge.textContent = '20';
      const bgHex = style.id === 'custom' ? app.customDiceColor : style.previewBg;
      badge.style.backgroundColor = bgHex;
      badge.style.color = style.previewInk;
      badge.style.borderColor = style.previewAccent;

      top.append(title, badge);

      const sub = document.createElement('span');
      sub.className = 'studio-card-sub';
      sub.textContent = style.tagline;

      btn.append(top, sub);
      btn.addEventListener('click', () => update({ diceStyle: style.id }));
      diceGrid.appendChild(btn);
    }

    // Custom Forge Panel
    customForgePanel.hidden = app.diceStyle !== 'custom';
    forgeColorInput.value = app.customDiceColor;
    forgeColorHex.textContent = app.customDiceColor.toUpperCase();

    forgeSwatches.innerHTML = '';
    for (const hex of CUSTOM_COLOR_PRESETS) {
      const sw = document.createElement('button');
      sw.type = 'button';
      sw.className = 'forge-swatch-btn';
      sw.style.backgroundColor = hex;
      sw.setAttribute('aria-label', `Select die color ${hex}`);
      sw.setAttribute(
        'aria-pressed',
        String(app.customDiceColor.toLowerCase() === hex.toLowerCase()),
      );
      sw.addEventListener('click', () => update({ customDiceColor: hex }));
      forgeSwatches.appendChild(sw);
    }

    customForgePanel.querySelectorAll<HTMLButtonElement>('[data-ink]').forEach((btn) => {
      btn.setAttribute('aria-pressed', String(btn.dataset.ink === app.customInkMode));
    });

    customForgePanel.querySelectorAll<HTMLButtonElement>('[data-finish]').forEach((btn) => {
      btn.setAttribute('aria-pressed', String(btn.dataset.finish === app.customDiceFinish));
    });

    btnD6Pips.setAttribute('aria-pressed', String(app.d6UsePips));
    btnD6Numerals.setAttribute('aria-pressed', String(!app.d6UsePips));
  }

  // Bind one-time listeners
  previewBtn.addEventListener('click', () => {
    const spec = DIE_LADDER.find((d) => d.type === previewDieType);
    const max = spec ? spec.sides : 20;
    previewValue = rollSecureInt(1, max);
    previewDie.classList.remove('is-spinning');
    void previewDie.offsetWidth;
    previewDie.classList.add('is-spinning');
    soundEngine.playLand('option');
    renderPreview();
  });

  forgeColorInput.addEventListener('input', () => {
    update({ customDiceColor: forgeColorInput.value });
  });

  customForgePanel.querySelectorAll<HTMLButtonElement>('[data-ink]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const mode = btn.dataset.ink as AppearanceSettings['customInkMode'];
      update({ customInkMode: mode });
    });
  });

  customForgePanel.querySelectorAll<HTMLButtonElement>('[data-finish]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const finish = btn.dataset.finish as DiceFinish;
      update({ customDiceFinish: finish });
    });
  });

  btnD6Pips.addEventListener('click', () => {
    previewDieType = 'd6';
    previewValue = 5;
    update({ d6UsePips: true });
  });

  btnD6Numerals.addEventListener('click', () => {
    previewDieType = 'd6';
    previewValue = 5;
    update({ d6UsePips: false });
  });

  btnReset.addEventListener('click', () => {
    update({ ...DEFAULT_APPEARANCE });
  });

  renderStudio();

  return {
    open() {
      renderStudio();
      studioDialog.showModal();
    },
    refreshLabels,
  };
}
