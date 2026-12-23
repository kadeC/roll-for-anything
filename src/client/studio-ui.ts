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
  type ThemeMeta,
} from './appearance';
import { renderDieSvg } from './dice-svg';
import { soundEngine } from './sound';

export interface StudioControllerOptions {
  getAppearance: () => AppearanceSettings;
  setAppearance: (next: AppearanceSettings) => void;
  onThemeCycled?: (theme: ThemeMeta) => void;
}

export type StudioTabId = 'themes' | 'backdrops' | 'dice';

const PREVIEW_DICE: readonly DieType[] = ['d20', 'd12', 'd10', 'd8', 'd6', 'd4', 'd2'];

export function initStudioCustomizer(opts: StudioControllerOptions): {
  open: (initialTab?: StudioTabId) => void;
  toggle: () => void;
  cycleTheme: (direction?: 1 | -1) => ThemeMeta;
  refreshLabels: () => void;
} {
  const studioDialog = document.getElementById('studio-dialog') as HTMLDialogElement;
  const previewBtn = document.getElementById('studio-preview-btn') as HTMLButtonElement;
  const previewDie = document.getElementById('studio-preview-die') as HTMLElement;
  const dieSwitcher = document.getElementById('studio-die-switcher') as HTMLElement;
  const tabButtons = Array.from(
    studioDialog.querySelectorAll<HTMLButtonElement>('[data-studio-tab]'),
  );
  const tabPanels = Array.from(
    studioDialog.querySelectorAll<HTMLElement>('[data-studio-panel]'),
  );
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
  const studioDot = document.getElementById('studio-dot') as HTMLElement | null;
  const statusThemeName = document.getElementById('status-theme-name') as HTMLElement | null;

  let activeTab: StudioTabId = 'themes';
  let previewDieType: DieType = 'd20';
  let previewValue = 20;

  function setTab(tab: StudioTabId): void {
    activeTab = tab;
    for (const btn of tabButtons) {
      const isSelected = btn.dataset.studioTab === tab;
      btn.setAttribute('aria-selected', String(isSelected));
      btn.tabIndex = isSelected ? 0 : -1;
    }
    for (const panel of tabPanels) {
      panel.hidden = panel.dataset.studioPanel !== tab;
    }
  }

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
      size: 92,
    });
  }

  function refreshLabels(): void {
    const app = opts.getAppearance();
    const themeMeta = THEMES.find((t) => t.id === app.theme) ?? THEMES[0];
    const styleMeta = DICE_STYLES.find((d) => d.id === app.diceStyle) ?? DICE_STYLES[0];
    if (studioDot) {
      studioDot.style.background =
        app.diceStyle === 'custom' ? app.customDiceColor : themeMeta.swatches[3];
    }
    if (statusThemeName) {
      statusThemeName.textContent = themeMeta.name;
    }
    const trayStyleLabel = document.getElementById('tray-dice-style-label');
    if (trayStyleLabel) {
      trayStyleLabel.textContent =
        app.diceStyle === 'custom' ? `Custom (${app.customDiceFinish})` : styleMeta.name;
    }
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

    // Theme cards with 5-chip palette strips (inspired by aprescyber.com's "Pick a run")
    themeGrid.innerHTML = '';
    for (const theme of THEMES) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'studio-theme-row';
      btn.setAttribute('role', 'radio');
      btn.setAttribute('aria-checked', String(app.theme === theme.id));

      const chipBar = document.createElement('span');
      chipBar.className = 'palette-strip';
      chipBar.setAttribute('aria-hidden', 'true');
      chipBar.style.backgroundColor = theme.swatches[0];
      const topRow = document.createElement('span');
      topRow.className = 'palette-strip-top';
      for (const hex of theme.swatches) {
        const seg = document.createElement('span');
        seg.style.backgroundColor = hex;
        topRow.appendChild(seg);
      }
      const accentCorner = document.createElement('span');
      accentCorner.className = 'palette-strip-accent';
      accentCorner.style.backgroundColor = theme.swatches[3];
      chipBar.append(topRow, accentCorner);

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
      btn.append(chipBar, textWrap);
      btn.addEventListener('click', () => update({ theme: theme.id }));
      themeGrid.appendChild(btn);
    }

    // Atmospheric Background tiles with live texture swatch previews
    bgGrid.innerHTML = '';
    for (const bg of BACKGROUNDS) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'studio-bg-card';
      btn.setAttribute('role', 'radio');
      btn.setAttribute('aria-checked', String(app.background === bg.id));

      const preview = document.createElement('span');
      preview.className = `bg-preview-thumb bg-thumb-${bg.id}`;
      preview.setAttribute('aria-hidden', 'true');

      const textWrap = document.createElement('span');
      textWrap.className = 'studio-card-text';

      const title = document.createElement('span');
      title.className = 'studio-card-title';
      title.textContent = bg.name;

      const sub = document.createElement('span');
      sub.className = 'studio-card-sub';
      sub.textContent = bg.tagline;

      textWrap.append(title, sub);
      btn.append(preview, textWrap);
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

  // Bind studio tab navigation (click + ArrowLeft/ArrowRight roving focus)
  tabButtons.forEach((btn, idx) => {
    btn.addEventListener('click', () => {
      setTab(btn.dataset.studioTab as StudioTabId);
    });
    btn.addEventListener('keydown', (event) => {
      if (event.key !== 'ArrowRight' && event.key !== 'ArrowLeft') return;
      event.preventDefault();
      const nextIdx =
        event.key === 'ArrowRight'
          ? (idx + 1) % tabButtons.length
          : (idx - 1 + tabButtons.length) % tabButtons.length;
      const target = tabButtons[nextIdx];
      setTab(target.dataset.studioTab as StudioTabId);
      target.focus();
    });
  });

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

  setTab(activeTab);
  renderStudio();

  return {
    open(initialTab?: StudioTabId) {
      if (initialTab) setTab(initialTab);
      renderStudio();
      if (!studioDialog.open) {
        studioDialog.showModal();
      }
    },
    toggle() {
      if (studioDialog.open) {
        studioDialog.close();
      } else {
        renderStudio();
        studioDialog.showModal();
      }
    },
    cycleTheme(direction: 1 | -1 = 1): ThemeMeta {
      const current = opts.getAppearance().theme;
      const idx = THEMES.findIndex((t) => t.id === current);
      const nextIndex = ((idx === -1 ? 0 : idx) + direction + THEMES.length) % THEMES.length;
      const nextTheme = THEMES[nextIndex];
      update({ theme: nextTheme.id });
      opts.onThemeCycled?.(nextTheme);
      return nextTheme;
    },
    refreshLabels,
  };
}
