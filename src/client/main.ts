import './styles.css';
import { renderSVG } from 'uqr';
import {
  evaluateRoll,
  formatExtraFaceLabel,
  normalizeRoomCode,
  rollSecureInt,
  selectDieForCount,
} from '../shared/dice';
import { ROLL_TEMPLATES } from '../shared/templates';
import type {
  CategoryStep,
  CreateRoomResponse,
  ExtraFaceRule,
  RollMode,
  RollOutcome,
  RoomLookupResponse,
  RoomState,
  TemplateCategory,
} from '../shared/types';
import {
  applyAppearanceToDocument,
  loadAppearance,
  type AppearanceSettings,
} from './appearance';
import { initAmbientCanvas } from './canvas-bg';
import { renderDieSvg } from './dice-svg';
import {
  clearPartyCredentials,
  loadPartyCredentials,
  PartySocketClient,
  savePartyCredentials,
} from './party-client';
import { soundEngine } from './sound';
import { initStudioCustomizer } from './studio-ui';

// Modern Web Guidance: conditionally load Popover polyfill only when native support is missing
if (!Object.hasOwn(HTMLElement.prototype, 'popover')) {
  void import('@oddbird/popover-polyfill');
}

const SOLO_STORAGE_KEY = 'rfa_solo_board_v1';
const NICKNAME_STORAGE_KEY = 'rfa_last_nickname_v1';

interface SoloBoardState {
  title: string;
  categories: CategoryStep[];
  activeCategoryId: string;
  rollMode: RollMode;
  extraFaceRule: ExtraFaceRule;
}

// --- DOM References ---
const el = {
  ambientCanvas: document.getElementById('ambient-canvas') as HTMLCanvasElement | null,
  siteHeader: document.getElementById('site-header') as HTMLElement,
  sessionModeLabel: document.getElementById('session-mode-label') as HTMLElement,
  btnSoundToggle: document.getElementById('btn-sound-toggle') as HTMLButtonElement,
  soundIconOn: document.getElementById('sound-icon-on') as unknown as SVGElement,
  soundIconOff: document.getElementById('sound-icon-off') as unknown as SVGElement,
  btnOpenStudio: document.getElementById('btn-open-studio') as HTMLButtonElement,
  btnOpenShortcuts: document.getElementById('btn-open-shortcuts') as HTMLButtonElement,
  btnTrayCustomize: document.getElementById('btn-tray-customize') as HTMLButtonElement,
  btnOpenTemplates: document.getElementById('btn-open-templates') as HTMLButtonElement,
  btnOpenJoin: document.getElementById('btn-open-join') as HTMLButtonElement,
  btnStartParty: document.getElementById('btn-start-party') as HTMLButtonElement,

  partyBar: document.getElementById('party-bar') as HTMLElement,
  partyRoleTag: document.getElementById('party-role-tag') as HTMLElement,
  partyCodeDisplay: document.getElementById('party-code-display') as HTMLElement,
  partyConnectionStatus: document.getElementById('party-connection-status') as HTMLElement,
  partyParticipants: document.getElementById('party-participants') as HTMLElement,
  btnShareParty: document.getElementById('btn-share-party') as HTMLButtonElement,
  btnToggleSubmissions: document.getElementById('btn-toggle-submissions') as HTMLButtonElement,
  btnLeaveParty: document.getElementById('btn-leave-party') as HTMLButtonElement,

  statusStepSquares: document.getElementById('status-step-squares') as HTMLElement,
  statusTelemetry: document.getElementById('status-telemetry') as HTMLElement,
  btnCycleTheme: document.getElementById('btn-cycle-theme') as HTMLButtonElement,
  btnStatusKeys: document.getElementById('btn-status-keys') as HTMLButtonElement,

  eyebrowIndex: document.getElementById('eyebrow-index') as HTMLElement,
  eyebrowPath: document.getElementById('eyebrow-path') as HTMLElement,
  sessionHeadingDisplay: document.getElementById('session-heading-display') as HTMLHeadingElement,
  sessionTitleInput: document.getElementById('session-title-input') as HTMLInputElement,
  categoryRail: document.getElementById('category-rail') as HTMLElement,

  boardStepIndex: document.getElementById('board-step-index') as HTMLElement,
  boardHeading: document.getElementById('board-heading') as HTMLHeadingElement,
  categoryNameInput: document.getElementById('category-name-input') as HTMLInputElement,
  boardSlotMeter: document.getElementById('board-slot-meter') as HTMLElement,
  btnRemoveCategory: document.getElementById('btn-remove-category') as HTMLButtonElement,

  addOptionForm: document.getElementById('add-option-form') as HTMLFormElement,
  newOptionInput: document.getElementById('new-option-input') as HTMLInputElement,
  btnAddOption: document.getElementById('btn-add-option') as HTMLButtonElement,
  submissionNotice: document.getElementById('submission-notice') as HTMLElement,
  rollTable: document.getElementById('roll-table') as HTMLOListElement,
  extraFaceControls: document.getElementById('extra-face-controls') as HTMLElement,
  extraFaceSummary: document.getElementById('extra-face-summary') as HTMLElement,
  btnRuleReroll: document.getElementById('btn-rule-reroll') as HTMLButtonElement,
  btnRuleWild: document.getElementById('btn-rule-wild') as HTMLButtonElement,

  trayDieBadge: document.getElementById('tray-die-badge') as HTMLElement,
  trayDieDesc: document.getElementById('tray-die-desc') as HTMLElement,
  btnModeVirtual: document.getElementById('btn-mode-virtual') as HTMLButtonElement,
  btnModePhysical: document.getElementById('btn-mode-physical') as HTMLButtonElement,
  diceStage: document.getElementById('dice-stage') as HTMLButtonElement,
  diceActor: document.getElementById('dice-actor') as HTMLElement,
  outcomeBanner: document.getElementById('outcome-banner') as HTMLElement,
  outcomeKicker: document.getElementById('outcome-kicker') as HTMLElement,
  outcomeWinner: document.getElementById('outcome-winner') as HTMLElement,
  outcomeMeta: document.getElementById('outcome-meta') as HTMLElement,
  virtualControls: document.getElementById('virtual-controls') as HTMLElement,
  btnRollVirtual: document.getElementById('btn-roll-virtual') as HTMLButtonElement,
  btnRollLabel: document.getElementById('btn-roll-label') as HTMLElement,
  btnNextStep: document.getElementById('btn-next-step') as HTMLButtonElement,

  physicalControls: document.getElementById('physical-controls') as HTMLElement,
  physicalDieName: document.getElementById('physical-die-name') as HTMLElement,
  physicalNumberGrid: document.getElementById('physical-number-grid') as HTMLElement,
  physicalHoverPreview: document.getElementById('physical-hover-preview') as HTMLElement,
  physicalCustomForm: document.getElementById('physical-custom-form') as HTMLFormElement,
  physicalNumberInput: document.getElementById('physical-number-input') as HTMLInputElement,
  btnNextStepPhysical: document.getElementById('btn-next-step-physical') as HTMLButtonElement,
  guestTrayHint: document.getElementById('guest-tray-hint') as HTMLElement,

  verdictCard: document.getElementById('verdict-card') as HTMLElement,
  verdictList: document.getElementById('verdict-list') as HTMLUListElement,
  btnCopyVerdict: document.getElementById('btn-copy-verdict') as HTMLButtonElement,
  btnResetRolls: document.getElementById('btn-reset-rolls') as HTMLButtonElement,

  studioDialog: document.getElementById('studio-dialog') as HTMLDialogElement,
  shortcutsDialog: document.getElementById('shortcuts-dialog') as HTMLDialogElement,

  startPartyDialog: document.getElementById('start-party-dialog') as HTMLDialogElement,
  startPartyForm: document.getElementById('start-party-form') as HTMLFormElement,
  hostNameInput: document.getElementById('host-name-input') as HTMLInputElement,
  startPartyError: document.getElementById('start-party-error') as HTMLElement,
  btnConfirmStartParty: document.getElementById('btn-confirm-start-party') as HTMLButtonElement,

  joinDialog: document.getElementById('join-dialog') as HTMLDialogElement,
  joinPartyForm: document.getElementById('join-party-form') as HTMLFormElement,
  joinCodeInput: document.getElementById('join-code-input') as HTMLInputElement,
  joinNameInput: document.getElementById('join-name-input') as HTMLInputElement,
  joinError: document.getElementById('join-error') as HTMLElement,
  btnConfirmJoin: document.getElementById('btn-confirm-join') as HTMLButtonElement,

  shareDialog: document.getElementById('share-dialog') as HTMLDialogElement,
  shareCodeBig: document.getElementById('share-code-big') as HTMLElement,
  shareQrContainer: document.getElementById('share-qr-container') as HTMLElement,
  shareUrlInput: document.getElementById('share-url-input') as HTMLInputElement,
  btnCopyShareUrl: document.getElementById('btn-copy-share-url') as HTMLButtonElement,

  templatesDialog: document.getElementById('templates-dialog') as HTMLDialogElement,
  templatesGrid: document.getElementById('templates-grid') as HTMLElement,

  srLive: document.getElementById('sr-live') as HTMLElement,
  toastRegion: document.getElementById('toast-region') as HTMLElement,
};

// --- App State ---
let appearance: AppearanceSettings = loadAppearance();
let soloState: SoloBoardState = loadSoloState();
let partyState: RoomState | null = null;
let partyYou: { clientId: string; name: string; isHost: boolean } | null = null;
let partyClient: PartySocketClient | null = null;
let partyConnStatus: 'connecting' | 'connected' | 'reconnecting' | 'disconnected' = 'disconnected';
let isAnimatingRoll = false;
let lastAnimatedRollId: string | null = null;
let activeShuffleInterval: number | null = null;
let activeRollTimeout: number | null = null;
let titleSyncTimer: number | null = null;
let catNameSyncTimer: number | null = null;

const ambientCanvas = initAmbientCanvas(el.ambientCanvas);

function createDefaultSoloState(): SoloBoardState {
  const starter = ROLL_TEMPLATES[0];
  const now = Date.now();
  const categories: CategoryStep[] = starter.categories.map((cat) => ({
    id: crypto.randomUUID(),
    name: cat.name,
    options: cat.options.map((text) => ({
      id: crypto.randomUUID(),
      text,
      addedBy: 'You',
      addedByClientId: 'solo',
      createdAt: now,
    })),
    result: null,
  }));
  return {
    title: starter.title,
    categories,
    activeCategoryId: categories[0].id,
    rollMode: 'virtual',
    extraFaceRule: 'reroll',
  };
}

function loadSoloState(): SoloBoardState {
  try {
    const raw = localStorage.getItem(SOLO_STORAGE_KEY);
    if (!raw) return createDefaultSoloState();
    const parsed = JSON.parse(raw) as Partial<SoloBoardState>;
    if (!Array.isArray(parsed.categories) || parsed.categories.length === 0) {
      return createDefaultSoloState();
    }
    return {
      title: typeof parsed.title === 'string' ? parsed.title : 'Where to Go to Dinner',
      categories: parsed.categories,
      activeCategoryId:
        typeof parsed.activeCategoryId === 'string' &&
        parsed.categories.some((c) => c.id === parsed.activeCategoryId)
          ? parsed.activeCategoryId
          : parsed.categories[0].id,
      rollMode: parsed.rollMode === 'physical' ? 'physical' : 'virtual',
      extraFaceRule: parsed.extraFaceRule === 'wild' ? 'wild' : 'reroll',
    };
  } catch {
    return createDefaultSoloState();
  }
}

function saveSoloState(): void {
  try {
    localStorage.setItem(SOLO_STORAGE_KEY, JSON.stringify(soloState));
  } catch {
    // ignore storage quota errors
  }
}

function getActiveBoard(): {
  title: string;
  categories: CategoryStep[];
  activeCategoryId: string;
  rollMode: RollMode;
  extraFaceRule: ExtraFaceRule;
  submissionsOpen: boolean;
} {
  if (partyState) {
    return partyState;
  }
  return {
    ...soloState,
    submissionsOpen: true,
  };
}

function isInParty(): boolean {
  return partyState !== null;
}

function canControlFlow(): boolean {
  return !isInParty() || Boolean(partyYou?.isHost);
}

function getActiveCategory(): CategoryStep {
  const board = getActiveBoard();
  return (
    board.categories.find((c) => c.id === board.activeCategoryId) ?? board.categories[0]
  );
}

function prefersReducedMotion(): boolean {
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

function triggerDieBurst(): void {
  const rect = el.diceStage.getBoundingClientRect();
  ambientCanvas.triggerBurst(rect.left + rect.width / 2, rect.top + rect.height / 2);
}

// --- Screen Reader Announcements & Accessible Popover Toasts ---
function announce(text: string): void {
  const docWithAria = document as Document & {
    ariaNotify?: (message: string, opts?: { priority?: 'normal' | 'high' }) => void;
  };
  if (typeof docWithAria.ariaNotify === 'function') {
    docWithAria.ariaNotify(text);
  } else {
    el.srLive.textContent = '';
    window.setTimeout(() => {
      el.srLive.textContent = text;
    }, 30);
  }
}

function isAnyModalOpen(): boolean {
  return Boolean(document.querySelector('dialog[open]'));
}

function showToast(message: string, tone: 'info' | 'error' = 'info'): void {
  announce(message);
  // Modern Web Guidance: do not surface toasts behind an open modal dialog
  if (isAnyModalOpen()) return;

  // Replace existing active toast so notifications stay tidy
  el.toastRegion.querySelectorAll<HTMLElement>('.toast').forEach((existing) => {
    try {
      if (typeof existing.hidePopover === 'function' && existing.matches(':popover-open')) {
        existing.hidePopover();
      }
    } catch {
      // ignore
    }
    existing.remove();
  });

  const toast = document.createElement('div');
  const id = `toast-${crypto.randomUUID().slice(0, 8)}`;
  toast.id = id;
  toast.className = 'toast';
  toast.setAttribute('popover', 'manual');
  toast.dataset.tone = tone;

  const span = document.createElement('span');
  span.textContent = message;

  const closeBtn = document.createElement('button');
  closeBtn.type = 'button';
  closeBtn.className = 'toast-close';
  closeBtn.textContent = 'Dismiss';
  closeBtn.setAttribute('popovertarget', id);
  closeBtn.setAttribute('popovertargetaction', 'hide');

  toast.append(span, closeBtn);
  el.toastRegion.appendChild(toast);

  const dismiss = () => {
    try {
      if (typeof toast.hidePopover === 'function' && toast.matches(':popover-open')) {
        toast.hidePopover();
      }
    } catch {
      // ignore
    }
    toast.remove();
  };

  closeBtn.addEventListener('click', dismiss);

  try {
    if (typeof toast.showPopover === 'function') {
      toast.showPopover();
    } else {
      toast.classList.add(':popover-open');
    }
  } catch {
    toast.classList.add(':popover-open');
  }

  let hideTimer = window.setTimeout(() => {
    if (!toast.contains(document.activeElement)) {
      dismiss();
    }
  }, 3600);

  toast.addEventListener('focusin', () => window.clearTimeout(hideTimer));
  toast.addEventListener('focusout', () => {
    hideTimer = window.setTimeout(dismiss, 2200);
  });
}

// --- Native Dialog Light-Dismiss Fallback (Safari) ---
function setupDialogs(): void {
  const dialogs = document.querySelectorAll<HTMLDialogElement>('dialog[closedby="any"]');
  dialogs.forEach((dialog) => {
    dialog.querySelectorAll('[data-close-dialog]').forEach((btn) => {
      btn.addEventListener('click', () => dialog.close());
    });

    if (!('closedBy' in HTMLDialogElement.prototype)) {
      dialog.addEventListener('click', (event) => {
        if (event.target !== dialog) return;
        const rect = dialog.getBoundingClientRect();
        const inside =
          rect.top <= event.clientY &&
          event.clientY <= rect.top + rect.height &&
          rect.left <= event.clientX &&
          event.clientX <= rect.left + rect.width;
        if (!inside) {
          dialog.close();
        }
      });
    }
  });
}

// --- Render Sound Button ---
function renderSoundButton(): void {
  const muted = soundEngine.isMuted();
  el.soundIconOn.toggleAttribute('hidden', muted);
  el.soundIconOff.toggleAttribute('hidden', !muted);
  el.btnSoundToggle.setAttribute('aria-pressed', String(!muted));
  el.btnSoundToggle.title = muted ? 'Unmute dice sounds (M)' : 'Mute dice sounds (M)';
}

// --- Dice Animation Engine ---
function cancelRollAnimation(): void {
  if (activeShuffleInterval !== null) {
    window.clearInterval(activeShuffleInterval);
    activeShuffleInterval = null;
  }
  if (activeRollTimeout !== null) {
    window.clearTimeout(activeRollTimeout);
    activeRollTimeout = null;
  }
  isAnimatingRoll = false;
  el.diceStage.classList.remove('is-rolling', 'is-landed');
}

function playRollAnimation(outcome: RollOutcome): void {
  cancelRollAnimation();
  lastAnimatedRollId = outcome.rollId;

  const isVirtual = outcome.mode === 'virtual';
  const reduced = prefersReducedMotion();

  if (!isVirtual || reduced) {
    el.diceActor.innerHTML = renderDieSvg(outcome.dieType, outcome.rolledNumber, {
      highlight:
        outcome.status === 'option' ? 'winner' : outcome.status === 'wild' ? 'wild' : 'reroll',
      appearance,
    });
    soundEngine.playLand(outcome.status);
    if (outcome.status !== 'reroll') triggerDieBurst();
    render();
    announce(buildRollAnnouncement(outcome));
    return;
  }

  isAnimatingRoll = true;
  el.outcomeBanner.hidden = true;
  el.btnRollVirtual.disabled = true;
  el.diceStage.disabled = true;
  el.diceStage.classList.remove('is-landed');
  void el.diceStage.offsetWidth;
  el.diceStage.classList.add('is-rolling');

  soundEngine.playRattle();

  let ticks = 0;
  const maxTicks = 14;
  activeShuffleInterval = window.setInterval(() => {
    ticks += 1;
    const tempVal = rollSecureInt(1, outcome.dieSides);
    el.diceActor.innerHTML = renderDieSvg(outcome.dieType, tempVal, { appearance });
    if (ticks >= maxTicks && activeShuffleInterval !== null) {
      window.clearInterval(activeShuffleInterval);
      activeShuffleInterval = null;
    }
  }, 72);

  activeRollTimeout = window.setTimeout(() => {
    if (activeShuffleInterval !== null) {
      window.clearInterval(activeShuffleInterval);
      activeShuffleInterval = null;
    }
    isAnimatingRoll = false;
    el.diceStage.classList.remove('is-rolling');
    el.diceStage.classList.add('is-landed');

    el.diceActor.innerHTML = renderDieSvg(outcome.dieType, outcome.rolledNumber, {
      highlight:
        outcome.status === 'option' ? 'winner' : outcome.status === 'wild' ? 'wild' : 'reroll',
      appearance,
    });

    soundEngine.playLand(outcome.status);
    if (outcome.status !== 'reroll') triggerDieBurst();
    render();
    announce(buildRollAnnouncement(outcome));
  }, 1150);
}

function buildRollAnnouncement(outcome: RollOutcome): string {
  if (outcome.status === 'option' && outcome.winningOptionText) {
    return `Rolled ${outcome.rolledNumber} on ${outcome.dieType}. Winner: ${outcome.winningOptionText}.`;
  }
  if (outcome.status === 'wild') {
    return `Rolled ${outcome.rolledNumber} on ${outcome.dieType}. Wild! Host's choice.`;
  }
  return `Rolled ${outcome.rolledNumber} on ${outcome.dieType}. Extra face — roll again!`;
}

// --- Render Functions ---
function renderOutcomeBanner(result: RollOutcome | null): void {
  if (!result || isAnimatingRoll) {
    el.outcomeBanner.hidden = true;
    return;
  }

  el.outcomeBanner.hidden = false;
  el.outcomeBanner.dataset.status = result.status;
  const modeNote = result.mode === 'physical' ? 'In-person' : 'Virtual';
  el.outcomeKicker.textContent = `${modeNote} · Rolled ${result.rolledNumber} on ${result.dieType}`;

  if (result.status === 'option' && result.winningOptionText) {
    el.outcomeWinner.textContent = result.winningOptionText;
    el.outcomeMeta.textContent = isInParty() ? `Rolled by ${result.rolledBy}` : '';
  } else if (result.status === 'wild') {
    el.outcomeWinner.textContent = "WILD! Host's Choice";
    el.outcomeMeta.textContent = `Face ${result.rolledNumber} is an extra slot on this ${result.dieType}.`;
  } else {
    el.outcomeWinner.textContent = 'Re-roll!';
    el.outcomeMeta.textContent = `Face ${result.rolledNumber} is an extra slot — roll again.`;
  }
}

function renderPartyBar(): void {
  if (!partyState || !partyYou) {
    el.partyBar.hidden = true;
    el.sessionModeLabel.textContent = 'solo';
    el.btnStartParty.hidden = false;
    el.btnOpenJoin.hidden = false;
    el.btnOpenTemplates.hidden = false;
    return;
  }

  el.partyBar.hidden = false;
  el.btnStartParty.hidden = true;
  el.btnOpenJoin.hidden = true;
  el.btnOpenTemplates.hidden = !partyYou.isHost;

  el.sessionModeLabel.textContent = partyYou.isHost
    ? `host · ${partyState.code}`
    : `guest · ${partyState.code}`;
  el.partyRoleTag.textContent = partyYou.isHost ? 'HOST' : 'JOINED';
  el.partyCodeDisplay.textContent = partyState.code;

  el.partyConnectionStatus.dataset.state = partyConnStatus;
  el.partyConnectionStatus.textContent =
    partyConnStatus === 'connected'
      ? '● Live'
      : partyConnStatus === 'reconnecting'
        ? 'Reconnecting…'
        : partyConnStatus === 'connecting'
          ? 'Connecting…'
          : 'Offline';

  el.partyParticipants.innerHTML = '';
  for (const p of partyState.participants) {
    const chip = document.createElement('span');
    chip.className = `participant-chip${p.isHost ? ' is-host' : ''}`;
    const isMe = p.clientId === partyYou.clientId;
    chip.textContent = `${p.name}${p.isHost ? ' ★' : ''}${isMe ? ' (you)' : ''}`;
    el.partyParticipants.appendChild(chip);
  }

  if (partyYou.isHost) {
    el.btnToggleSubmissions.hidden = false;
    el.btnToggleSubmissions.textContent = partyState.submissionsOpen
      ? 'Lock Submissions'
      : 'Open Submissions';
    el.btnLeaveParty.textContent = 'End Party';
  } else {
    el.btnToggleSubmissions.hidden = true;
    el.btnLeaveParty.textContent = 'Leave';
  }
}

function renderStatusStrip(): void {
  const board = getActiveBoard();
  const cat = getActiveCategory();
  const canEdit = canControlFlow();
  const die = selectDieForCount(cat.options.length);
  const extraCount = cat.options.length >= 2 ? Math.max(0, die.sides - cat.options.length) : 0;

  el.statusStepSquares.innerHTML = '';
  board.categories.forEach((step, idx) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    const isRolled = Boolean(step.result && step.result.status !== 'reroll');
    btn.className = `ws-square${isRolled ? ' is-rolled' : ''}`;
    btn.textContent = String(idx + 1);
    btn.title = `${idx + 1}. ${step.name}${isRolled ? ' (rolled)' : ''}`;
    if (step.id === board.activeCategoryId) {
      btn.setAttribute('aria-current', 'step');
    }
    btn.disabled = !canEdit && step.id !== board.activeCategoryId;
    btn.addEventListener('click', () => {
      if (canEdit) selectCategory(step.id);
    });
    el.statusStepSquares.appendChild(btn);
  });

  const optLabel = `${cat.options.length} ${cat.options.length === 1 ? 'option' : 'options'}`;
  const extraPart = extraCount > 0 ? ` · ${extraCount} extra` : '';
  el.statusTelemetry.textContent = `${die.name} · ${optLabel}${extraPart}`;
}

function renderCategoryRail(): void {
  const board = getActiveBoard();
  const canEdit = canControlFlow();
  el.categoryRail.innerHTML = '';

  board.categories.forEach((cat, idx) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'category-tab';
    btn.setAttribute('role', 'tab');
    btn.setAttribute('aria-selected', String(cat.id === board.activeCategoryId));
    btn.disabled = !canEdit && cat.id !== board.activeCategoryId;

    const num = document.createElement('span');
    num.className = 'category-tab-num';
    num.textContent = String(idx + 1);

    const name = document.createElement('span');
    name.textContent = cat.name;

    btn.append(num, name);

    if (cat.result && cat.result.status !== 'reroll') {
      const check = document.createElement('span');
      check.className = 'category-tab-check';
      check.setAttribute('aria-label', 'Rolled');
      check.textContent = '✓';
      btn.appendChild(check);
    }

    btn.addEventListener('click', () => {
      if (!canEdit) return;
      selectCategory(cat.id);
    });

    el.categoryRail.appendChild(btn);
  });

  if (canEdit && board.categories.length < 12) {
    const addBtn = document.createElement('button');
    addBtn.type = 'button';
    addBtn.className = 'category-tab category-tab-add';
    addBtn.id = 'btn-add-category';
    addBtn.textContent = '+ Add Step';
    addBtn.addEventListener('click', () => addCategory());
    el.categoryRail.appendChild(addBtn);
  }
}

function renderRollTable(): void {
  const board = getActiveBoard();
  const cat = getActiveCategory();
  const die = selectDieForCount(cat.options.length);
  const canHostEdit = canControlFlow();
  const extraCount = cat.options.length >= 2 ? Math.max(0, die.sides - cat.options.length) : 0;

  // Update board header slot meter & contextual extra-faces footer
  el.boardSlotMeter.textContent = `${cat.options.length} / ${die.sides}`;
  el.extraFaceControls.dataset.hasExtra = String(extraCount > 0);
  el.extraFaceSummary.textContent =
    extraCount > 0
      ? `${extraCount} extra ${extraCount === 1 ? 'face' : 'faces'} on ${die.name}:`
      : `All ${die.sides} faces filled on ${die.name}`;

  el.rollTable.innerHTML = '';

  if (cat.options.length === 0) {
    const empty = document.createElement('li');
    empty.className = 'empty-options-state';
    empty.textContent = 'No options yet — add 2+ options above to auto-select a die.';
    el.rollTable.appendChild(empty);
    return;
  }

  const winningNum = !isAnimatingRoll && cat.result ? cat.result.rolledNumber : null;

  cat.options.forEach((opt, idx) => {
    const faceNumber = idx + 1;
    const isWinner = winningNum === faceNumber;

    const li = document.createElement('li');
    li.className = `roll-row is-option${isWinner ? ' is-winner' : ''}`;

    const badge = document.createElement('span');
    badge.className = 'roll-face-num';
    badge.textContent = String(faceNumber).padStart(2, '0');

    const body = document.createElement('div');
    body.className = 'roll-row-body';

    const textEl = document.createElement('span');
    textEl.className = 'roll-row-text';
    textEl.textContent = opt.text;
    body.appendChild(textEl);

    if (isInParty()) {
      const authorEl = document.createElement('span');
      authorEl.className = 'roll-row-author';
      authorEl.textContent = `by ${opt.addedBy}`;
      body.appendChild(authorEl);
    }

    li.append(badge, body);

    const canRemove =
      canHostEdit ||
      (isInParty() &&
        board.submissionsOpen &&
        partyYou !== null &&
        opt.addedByClientId === partyYou.clientId);

    if (canRemove) {
      const rmBtn = document.createElement('button');
      rmBtn.type = 'button';
      rmBtn.className = 'roll-row-remove';
      rmBtn.setAttribute('aria-label', `Remove ${opt.text}`);
      rmBtn.textContent = '✕';
      rmBtn.addEventListener('click', () => deleteOption(cat.id, opt.id));
      li.appendChild(rmBtn);
    }

    el.rollTable.appendChild(li);
  });

  if (extraCount > 0 && cat.options.length >= 2) {
    const extraLabel = formatExtraFaceLabel(board.extraFaceRule);
    if (die.sides <= 20) {
      for (let face = cat.options.length + 1; face <= die.sides; face++) {
        const isHit = winningNum === face;
        const li = document.createElement('li');
        li.className = `roll-row is-extra${isHit ? ' is-winner' : ''}`;

        const badge = document.createElement('span');
        badge.className = 'roll-face-num';
        badge.textContent = String(face).padStart(2, '0');

        const body = document.createElement('div');
        body.className = 'roll-row-body';
        const textEl = document.createElement('span');
        textEl.className = 'roll-row-text';
        textEl.textContent = extraLabel;
        body.appendChild(textEl);

        li.append(badge, body);
        el.rollTable.appendChild(li);
      }
    } else {
      const li = document.createElement('li');
      li.className = `roll-row is-extra${winningNum !== null && winningNum > cat.options.length ? ' is-winner' : ''}`;
      const badge = document.createElement('span');
      badge.className = 'roll-face-num';
      badge.textContent = `${cat.options.length + 1}–${die.sides}`;
      const body = document.createElement('div');
      body.className = 'roll-row-body';
      const textEl = document.createElement('span');
      textEl.className = 'roll-row-text';
      textEl.textContent = `${extraLabel} (${extraCount} extra faces on d100)`;
      body.appendChild(textEl);
      li.append(badge, body);
      el.rollTable.appendChild(li);
    }
  }
}

function renderTray(): void {
  const board = getActiveBoard();
  const cat = getActiveCategory();
  const die = selectDieForCount(cat.options.length);
  const canHost = canControlFlow();
  const hasEnough = cat.options.length >= 2;
  const currentIndex = board.categories.findIndex((c) => c.id === cat.id);
  const hasNext = currentIndex >= 0 && currentIndex < board.categories.length - 1;
  const showNextStep = Boolean(hasNext && cat.result && cat.result.status !== 'reroll');

  el.trayDieBadge.textContent = die.name;
  el.trayDieDesc.textContent = `${die.shapeName} · ${cat.options.length} ${cat.options.length === 1 ? 'opt' : 'opts'}`;

  el.btnModeVirtual.setAttribute('aria-pressed', String(board.rollMode === 'virtual'));
  el.btnModePhysical.setAttribute('aria-pressed', String(board.rollMode === 'physical'));
  el.btnModeVirtual.disabled = !canHost;
  el.btnModePhysical.disabled = !canHost;

  // Allow clicking directly on the die in virtual mode
  const canClickDie = canHost && board.rollMode === 'virtual' && hasEnough && !isAnimatingRoll;
  el.diceStage.disabled = !canClickDie;

  if (!isAnimatingRoll) {
    const result = cat.result;
    const displayFace = result ? result.rolledNumber : die.name.toUpperCase();
    const highlight = result
      ? result.status === 'option'
        ? 'winner'
        : result.status === 'wild'
          ? 'wild'
          : 'reroll'
      : null;
    el.diceActor.innerHTML = renderDieSvg(die.type, displayFace, {
      highlight,
      appearance,
      size: 136,
    });
  }

  renderOutcomeBanner(cat.result);

  if (!canHost) {
    el.virtualControls.hidden = true;
    el.physicalControls.hidden = true;
    el.guestTrayHint.hidden = false;
    el.guestTrayHint.textContent = board.submissionsOpen
      ? 'Submit options on the board — the host rolls live for everyone.'
      : 'Submissions locked — watching the host’s roll.';
    return;
  }

  el.guestTrayHint.hidden = true;

  if (board.rollMode === 'virtual') {
    el.virtualControls.hidden = false;
    el.physicalControls.hidden = true;
    el.btnRollVirtual.disabled = !hasEnough || isAnimatingRoll;
    el.btnRollLabel.textContent = !hasEnough
      ? 'Add 2+ options'
      : cat.result
        ? `Re-roll ${die.name}`
        : `Roll ${die.name}`;
    el.btnNextStep.hidden = !showNextStep;
  } else {
    el.virtualControls.hidden = true;
    el.physicalControls.hidden = false;
    el.physicalDieName.textContent = die.name;
    el.physicalHoverPreview.textContent = '';
    el.btnNextStepPhysical.hidden = !showNextStep;

    if (!hasEnough) {
      el.physicalNumberGrid.innerHTML = '';
      el.physicalCustomForm.hidden = true;
      el.physicalNumberGrid.textContent = 'Add at least 2 options first.';
      return;
    }

    if (die.sides <= 20) {
      el.physicalCustomForm.hidden = true;
      el.physicalNumberGrid.innerHTML = '';
      for (let n = 1; n <= die.sides; n++) {
        const btn = document.createElement('button');
        btn.type = 'button';
        const isExtra = n > cat.options.length;
        const isSelected = cat.result?.rolledNumber === n;
        const previewText = isExtra
          ? `${n} → ${formatExtraFaceLabel(board.extraFaceRule)}`
          : `${n} → ${cat.options[n - 1].text}`;
        btn.className = `phys-num-btn${isExtra ? ' is-extra' : ''}${isSelected ? ' is-selected' : ''}`;
        btn.textContent = String(n);
        btn.title = previewText;
        btn.addEventListener('pointerenter', () => {
          el.physicalHoverPreview.textContent = previewText;
        });
        btn.addEventListener('focus', () => {
          el.physicalHoverPreview.textContent = previewText;
        });
        btn.addEventListener('pointerleave', () => {
          el.physicalHoverPreview.textContent = '';
        });
        btn.addEventListener('blur', () => {
          el.physicalHoverPreview.textContent = '';
        });
        btn.addEventListener('click', () => submitPhysicalRoll(cat.id, n));
        el.physicalNumberGrid.appendChild(btn);
      }
    } else {
      el.physicalNumberGrid.innerHTML = '';
      el.physicalCustomForm.hidden = false;
      el.physicalNumberInput.max = String(die.sides);
    }
  }
}

function renderVerdict(): void {
  const board = getActiveBoard();
  const canEdit = canControlFlow();
  const rolledCats = board.categories.filter((c) => c.result !== null);

  if (rolledCats.length === 0) {
    el.verdictCard.hidden = true;
    return;
  }

  el.verdictCard.hidden = false;
  el.btnResetRolls.hidden = !canEdit;
  el.verdictList.innerHTML = '';

  board.categories.forEach((cat, idx) => {
    const li = document.createElement('li');
    li.className = 'verdict-item';

    const rowBtn = document.createElement('button');
    rowBtn.type = 'button';
    rowBtn.className = 'verdict-item-btn';
    rowBtn.disabled = !canEdit;
    rowBtn.addEventListener('click', () => {
      if (canEdit) selectCategory(cat.id);
    });

    const catSpan = document.createElement('span');
    catSpan.className = 'verdict-cat';
    catSpan.textContent = `${String(idx + 1).padStart(2, '0')} ${cat.name}`;

    const pickSpan = document.createElement('span');
    pickSpan.className = 'verdict-pick';

    if (cat.result) {
      pickSpan.textContent = cat.result.winningOptionText ?? '—';
      const rollTag = document.createElement('span');
      rollTag.className = 'verdict-roll-tag';
      rollTag.textContent = `${cat.result.dieType}:${cat.result.rolledNumber}`;
      pickSpan.appendChild(rollTag);
    } else {
      pickSpan.textContent = 'pending';
      pickSpan.style.color = 'var(--ink-muted)';
      pickSpan.style.fontWeight = '500';
      pickSpan.style.fontFamily = 'var(--font-mono)';
      pickSpan.style.fontSize = '0.76rem';
    }

    rowBtn.append(catSpan, pickSpan);
    li.appendChild(rowBtn);
    el.verdictList.appendChild(li);
  });
}

function render(): void {
  const board = getActiveBoard();
  const cat = getActiveCategory();
  const canHost = canControlFlow();
  const activeIdx = Math.max(
    0,
    board.categories.findIndex((c) => c.id === cat.id),
  );
  const stepNumFormatted = String(activeIdx + 1).padStart(2, '0');

  el.eyebrowIndex.textContent = stepNumFormatted;
  el.eyebrowPath.textContent =
    board.categories.length > 1
      ? `~/table/step-${activeIdx + 1}-of-${board.categories.length}`
      : isInParty()
        ? `~/party/${partyState?.code.toLowerCase()}`
        : '~/table';
  el.boardStepIndex.textContent = stepNumFormatted;

  renderSoundButton();
  renderPartyBar();
  renderStatusStrip();

  if (canHost) {
    el.sessionTitleInput.hidden = false;
    el.sessionHeadingDisplay.hidden = true;
    if (document.activeElement !== el.sessionTitleInput) {
      el.sessionTitleInput.value = board.title;
    }
  } else {
    el.sessionTitleInput.hidden = true;
    el.sessionHeadingDisplay.hidden = false;
    el.sessionHeadingDisplay.textContent = board.title;
  }

  if (canHost) {
    el.categoryNameInput.hidden = false;
    el.boardHeading.hidden = true;
    if (document.activeElement !== el.categoryNameInput) {
      el.categoryNameInput.value = cat.name;
    }
    el.btnRemoveCategory.hidden = board.categories.length <= 1;
  } else {
    el.categoryNameInput.hidden = true;
    el.boardHeading.hidden = false;
    el.boardHeading.textContent = cat.name;
    el.btnRemoveCategory.hidden = true;
  }

  const canAdd = canHost || board.submissionsOpen;
  el.newOptionInput.disabled = !canAdd;
  el.btnAddOption.disabled = !canAdd;
  if (!canAdd) {
    el.submissionNotice.hidden = false;
    el.submissionNotice.textContent = 'Submissions are locked by the host while rolling.';
  } else if (isInParty() && !canHost) {
    el.submissionNotice.hidden = false;
    el.submissionNotice.textContent = `Submissions open — add your suggestions for “${cat.name}”.`;
  } else {
    el.submissionNotice.hidden = true;
  }

  el.btnRuleReroll.setAttribute('aria-pressed', String(board.extraFaceRule === 'reroll'));
  el.btnRuleWild.setAttribute('aria-pressed', String(board.extraFaceRule === 'wild'));
  el.btnRuleReroll.disabled = !canHost;
  el.btnRuleWild.disabled = !canHost;

  renderCategoryRail();
  renderRollTable();
  renderTray();
  renderVerdict();
}

// --- Actions (Dual Solo / Party Routing) ---
function updateTitle(title: string): void {
  const clean = title.trim();
  if (!clean) return;
  if (partyClient && isInParty()) {
    partyClient.send({ type: 'update_title', title: clean });
  } else {
    soloState.title = clean;
    saveSoloState();
  }
}

function addCategory(): void {
  const board = getActiveBoard();
  const nextName = `Step ${board.categories.length + 1}`;
  if (partyClient && isInParty()) {
    partyClient.send({ type: 'add_category', name: nextName });
  } else {
    if (soloState.categories.length >= 12) return;
    const cat: CategoryStep = {
      id: crypto.randomUUID(),
      name: nextName,
      options: [],
      result: null,
    };
    soloState.categories.push(cat);
    soloState.activeCategoryId = cat.id;
    saveSoloState();
    render();
    el.categoryNameInput.focus();
    el.categoryNameInput.select();
  }
}

function renameCategory(categoryId: string, name: string): void {
  const clean = name.trim();
  if (!clean) return;
  if (partyClient && isInParty()) {
    partyClient.send({ type: 'rename_category', categoryId, name: clean });
  } else {
    const cat = soloState.categories.find((c) => c.id === categoryId);
    if (!cat) return;
    cat.name = clean;
    saveSoloState();
    renderCategoryRail();
    renderStatusStrip();
    renderVerdict();
  }
}

function removeCategory(categoryId: string): void {
  if (partyClient && isInParty()) {
    partyClient.send({ type: 'remove_category', categoryId });
  } else {
    if (soloState.categories.length <= 1) return;
    const idx = soloState.categories.findIndex((c) => c.id === categoryId);
    if (idx === -1) return;
    soloState.categories.splice(idx, 1);
    if (soloState.activeCategoryId === categoryId) {
      soloState.activeCategoryId = soloState.categories[Math.max(0, idx - 1)].id;
    }
    saveSoloState();
    render();
  }
}

function selectCategory(categoryId: string): void {
  if (partyClient && isInParty()) {
    partyClient.send({ type: 'select_category', categoryId });
  } else {
    soloState.activeCategoryId = categoryId;
    saveSoloState();
    render();
  }
}

function goNextStep(): void {
  const board = getActiveBoard();
  const idx = board.categories.findIndex((c) => c.id === board.activeCategoryId);
  if (idx >= 0 && idx < board.categories.length - 1) {
    selectCategory(board.categories[idx + 1].id);
  }
}

function goPrevStep(): void {
  const board = getActiveBoard();
  const idx = board.categories.findIndex((c) => c.id === board.activeCategoryId);
  if (idx > 0) {
    selectCategory(board.categories[idx - 1].id);
  }
}

function addOption(text: string): void {
  const clean = text.replace(/\s+/g, ' ').trim();
  if (!clean) return;
  const cat = getActiveCategory();
  if (partyClient && isInParty()) {
    partyClient.send({ type: 'add_option', categoryId: cat.id, text: clean });
  } else {
    if (cat.options.length >= 100) {
      showToast('Maximum of 100 options per step.', 'error');
      return;
    }
    cat.options.push({
      id: crypto.randomUUID(),
      text: clean,
      addedBy: 'You',
      addedByClientId: 'solo',
      createdAt: Date.now(),
    });
    saveSoloState();
    render();
  }
}

function deleteOption(categoryId: string, optionId: string): void {
  if (partyClient && isInParty()) {
    partyClient.send({ type: 'delete_option', categoryId, optionId });
  } else {
    const cat = soloState.categories.find((c) => c.id === categoryId);
    if (!cat) return;
    const idx = cat.options.findIndex((o) => o.id === optionId);
    if (idx === -1) return;
    cat.options.splice(idx, 1);
    if (cat.result?.winningOptionId === optionId) {
      cat.result = null;
    }
    saveSoloState();
    render();
  }
}

function setRollMode(mode: RollMode): void {
  if (partyClient && isInParty()) {
    partyClient.send({ type: 'set_roll_mode', mode });
  } else {
    soloState.rollMode = mode;
    saveSoloState();
    render();
  }
}

function setExtraFaceRule(rule: ExtraFaceRule): void {
  if (partyClient && isInParty()) {
    partyClient.send({ type: 'set_extra_face_rule', rule });
  } else {
    soloState.extraFaceRule = rule;
    saveSoloState();
    render();
  }
}

function triggerVirtualRoll(): void {
  if (!canControlFlow() || isAnimatingRoll) return;
  const board = getActiveBoard();
  if (board.rollMode !== 'virtual') return;
  const cat = getActiveCategory();
  if (cat.options.length < 2) {
    showToast('Add at least 2 options before rolling.', 'error');
    return;
  }
  if (partyClient && isInParty()) {
    partyClient.send({ type: 'roll_virtual', categoryId: cat.id });
  } else {
    const die = selectDieForCount(cat.options.length);
    const rolled = rollSecureInt(1, die.sides);
    const outcome = evaluateRoll(cat, rolled, 'virtual', soloState.extraFaceRule, 'You');
    cat.result = outcome;
    saveSoloState();
    playRollAnimation(outcome);
  }
}

function submitPhysicalRoll(categoryId: string, rolledNumber: number): void {
  const cat = getActiveBoard().categories.find((c) => c.id === categoryId);
  if (!cat || cat.options.length < 2) return;
  const die = selectDieForCount(cat.options.length);
  if (!Number.isInteger(rolledNumber) || rolledNumber < 1 || rolledNumber > die.sides) {
    showToast(`Enter a whole number between 1 and ${die.sides}.`, 'error');
    return;
  }

  if (partyClient && isInParty()) {
    partyClient.send({ type: 'submit_physical_roll', categoryId, rolledNumber });
  } else {
    const outcome = evaluateRoll(cat, rolledNumber, 'physical', soloState.extraFaceRule, 'You');
    cat.result = outcome;
    saveSoloState();
    playRollAnimation(outcome);
  }
}

function resetAllRolls(): void {
  if (partyClient && isInParty()) {
    partyClient.send({ type: 'reset_all_rolls' });
  } else {
    for (const cat of soloState.categories) {
      cat.result = null;
    }
    saveSoloState();
    render();
  }
}

function applyTemplate(title: string, categories: TemplateCategory[]): void {
  if (partyClient && isInParty()) {
    partyClient.send({ type: 'load_template', title, categories });
  } else {
    const now = Date.now();
    const built: CategoryStep[] = categories.map((cat) => ({
      id: crypto.randomUUID(),
      name: cat.name,
      options: cat.options.map((text) => ({
        id: crypto.randomUUID(),
        text,
        addedBy: 'You',
        addedByClientId: 'solo',
        createdAt: now,
      })),
      result: null,
    }));
    soloState.title = title;
    soloState.categories = built;
    soloState.activeCategoryId = built[0].id;
    saveSoloState();
    render();
  }
  el.templatesDialog.close();
  showToast(`Loaded “${title}”.`);
}

// --- Party Mode Connection & Lifecycle ---
function connectToParty(creds: {
  code: string;
  name: string;
  clientId: string;
  hostToken?: string;
}): void {
  if (partyClient) {
    partyClient.disconnect();
    partyClient = null;
  }

  savePartyCredentials(creds);
  try {
    localStorage.setItem(NICKNAME_STORAGE_KEY, creds.name);
  } catch {
    // ignore
  }

  partyClient = new PartySocketClient(creds, {
    onState(state, you) {
      partyState = state;
      partyYou = you;
      render();
    },
    onRollEvent(roll, state) {
      partyState = state;
      if (roll.rollId !== lastAnimatedRollId) {
        playRollAnimation(roll);
      } else {
        render();
      }
    },
    onError(message) {
      showToast(message, 'error');
    },
    onPartyEnded(message) {
      leavePartyLocal(false);
      showToast(message, 'info');
    },
    onStatusChange(status) {
      partyConnStatus = status;
      renderPartyBar();
    },
  });

  partyClient.connect();
}

function leavePartyLocal(notifyServerEnd: boolean): void {
  if (notifyServerEnd && partyClient && partyYou?.isHost) {
    partyClient.send({ type: 'end_party' });
  }
  if (partyClient) {
    partyClient.disconnect();
    partyClient = null;
  }
  partyState = null;
  partyYou = null;
  partyConnStatus = 'disconnected';
  clearPartyCredentials();

  if (window.location.search.includes('join=')) {
    window.history.replaceState({}, '', window.location.pathname);
  }

  render();
}

async function openShareDialog(): Promise<void> {
  if (!partyState) return;
  const code = partyState.code;
  const shareUrl = `${window.location.origin}/?join=${encodeURIComponent(code)}`;
  el.shareCodeBig.textContent = code;
  el.shareUrlInput.value = shareUrl;

  try {
    const svg = renderSVG(shareUrl, {
      border: 1,
      blackColor: '#1E1812',
      whiteColor: '#FFFFFF',
    });
    el.shareQrContainer.innerHTML = svg;
  } catch {
    el.shareQrContainer.textContent = shareUrl;
  }

  el.shareDialog.showModal();
}

function populateTemplatesDialog(): void {
  el.templatesGrid.innerHTML = '';
  for (const tpl of ROLL_TEMPLATES) {
    const card = document.createElement('button');
    card.type = 'button';
    card.className = 'template-card';

    const meta = document.createElement('span');
    meta.className = 'template-card-meta';
    meta.textContent = tpl.categoryCountLabel;

    const title = document.createElement('strong');
    title.className = 'template-card-title';
    title.textContent = tpl.name;

    const desc = document.createElement('span');
    desc.className = 'template-card-desc';
    desc.textContent = tpl.tagline;

    card.append(meta, title, desc);
    card.addEventListener('click', () => applyTemplate(tpl.title, [...tpl.categories]));
    el.templatesGrid.appendChild(card);
  }
}

function isEditableTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  const tag = target.tagName;
  return (
    tag === 'INPUT' ||
    tag === 'TEXTAREA' ||
    tag === 'SELECT' ||
    target.isContentEditable
  );
}

// --- Event Listeners ---
function bindEvents(studio: ReturnType<typeof initStudioCustomizer>): void {
  // Sticky header bottom hairline on scroll
  const syncHeaderScroll = () => {
    el.siteHeader.classList.toggle('is-scrolled', window.scrollY > 4);
  };
  syncHeaderScroll();
  window.addEventListener('scroll', syncHeaderScroll, { passive: true });

  el.btnSoundToggle.addEventListener('click', () => {
    const muted = soundEngine.toggleMute();
    renderSoundButton();
    showToast(muted ? 'Sound effects muted.' : 'Sound effects enabled.');
  });

  el.btnOpenStudio.addEventListener('click', () => studio.toggle());
  el.btnTrayCustomize.addEventListener('click', () => studio.open('dice'));
  el.btnCycleTheme.addEventListener('click', () => studio.cycleTheme(1));

  const openShortcuts = () => {
    if (el.shortcutsDialog.open) {
      el.shortcutsDialog.close();
    } else {
      el.shortcutsDialog.showModal();
    }
  };
  el.btnOpenShortcuts.addEventListener('click', openShortcuts);
  el.btnStatusKeys.addEventListener('click', openShortcuts);

  el.btnOpenTemplates.addEventListener('click', () => {
    el.templatesDialog.showModal();
  });

  el.btnStartParty.addEventListener('click', () => {
    el.startPartyError.hidden = true;
    try {
      const saved = localStorage.getItem(NICKNAME_STORAGE_KEY);
      if (saved) el.hostNameInput.value = saved;
    } catch {
      // ignore
    }
    el.startPartyDialog.showModal();
    el.hostNameInput.focus();
    el.hostNameInput.select();
  });

  el.btnOpenJoin.addEventListener('click', () => {
    el.joinError.hidden = true;
    try {
      const saved = localStorage.getItem(NICKNAME_STORAGE_KEY);
      if (saved && !el.joinNameInput.value) el.joinNameInput.value = saved;
    } catch {
      // ignore
    }
    el.joinDialog.showModal();
    el.joinCodeInput.focus();
  });

  // Start Party Form
  el.startPartyForm.addEventListener('submit', async (event) => {
    event.preventDefault();
    const hostName = el.hostNameInput.value.trim() || 'Host';
    el.startPartyError.hidden = true;
    el.btnConfirmStartParty.disabled = true;
    el.btnConfirmStartParty.textContent = 'Creating…';

    try {
      const res = await fetch('/api/rooms', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          hostName,
          title: soloState.title,
          rollMode: soloState.rollMode,
          extraFaceRule: soloState.extraFaceRule,
          categories: soloState.categories.map((c) => ({
            name: c.name,
            options: c.options.map((o) => o.text),
          })),
        }),
      });

      if (!res.ok) {
        const err = (await res.json().catch(() => ({}))) as { error?: string };
        throw new Error(err.error || 'Could not create party room.');
      }

      const data = (await res.json()) as CreateRoomResponse;
      partyState = data.state;
      partyYou = { clientId: data.clientId, name: hostName, isHost: true };
      el.startPartyDialog.close();

      connectToParty({
        code: data.code,
        name: hostName,
        clientId: data.clientId,
        hostToken: data.hostToken,
      });

      render();
      void openShareDialog();
    } catch (err) {
      el.startPartyError.textContent =
        err instanceof Error ? err.message : 'Failed to start party. Please try again.';
      el.startPartyError.hidden = false;
    } finally {
      el.btnConfirmStartParty.disabled = false;
      el.btnConfirmStartParty.textContent = 'Create Party Room';
    }
  });

  // Join Party Form
  el.joinCodeInput.addEventListener('input', () => {
    el.joinCodeInput.value = normalizeRoomCode(el.joinCodeInput.value);
    el.joinError.hidden = true;
  });

  el.joinPartyForm.addEventListener('submit', async (event) => {
    event.preventDefault();
    const code = normalizeRoomCode(el.joinCodeInput.value);
    const name = el.joinNameInput.value.trim();

    if (code.length !== 4) {
      el.joinError.textContent = 'Please enter a valid 4-letter party code.';
      el.joinError.hidden = false;
      return;
    }
    if (!name) {
      el.joinError.textContent = 'Please enter your nickname.';
      el.joinError.hidden = false;
      return;
    }

    el.btnConfirmJoin.disabled = true;
    el.btnConfirmJoin.textContent = 'Joining…';
    el.joinError.hidden = true;

    try {
      const res = await fetch(`/api/rooms/${encodeURIComponent(code)}`);
      const summary = (await res.json().catch(() => ({ exists: false }))) as RoomLookupResponse;
      if (!res.ok || !summary.exists) {
        el.joinError.textContent = `No active party found for code “${code}”. Double-check the host’s screen.`;
        el.joinError.hidden = false;
        return;
      }

      const clientId = crypto.randomUUID();
      el.joinDialog.close();
      connectToParty({ code, name, clientId });
      showToast(`Joined party ${code} as ${name}.`);
    } catch {
      el.joinError.textContent = 'Network error checking room code. Please try again.';
      el.joinError.hidden = false;
    } finally {
      el.btnConfirmJoin.disabled = false;
      el.btnConfirmJoin.textContent = 'Join Room';
    }
  });

  // Party Bar Controls
  el.btnShareParty.addEventListener('click', () => void openShareDialog());

  el.btnCopyShareUrl.addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(el.shareUrlInput.value);
      el.btnCopyShareUrl.textContent = 'Copied!';
      window.setTimeout(() => {
        el.btnCopyShareUrl.textContent = 'Copy Link';
      }, 1800);
    } catch {
      el.shareUrlInput.select();
    }
  });

  el.btnToggleSubmissions.addEventListener('click', () => {
    if (!partyClient || !partyState || !partyYou?.isHost) return;
    partyClient.send({
      type: 'set_submissions_open',
      open: !partyState.submissionsOpen,
    });
  });

  el.btnLeaveParty.addEventListener('click', () => {
    const wasHost = Boolean(partyYou?.isHost);
    leavePartyLocal(wasHost);
    showToast(wasHost ? 'Party ended. Returned to solo table.' : 'Left the party room.');
  });

  // Title & Category Inline Editing
  el.sessionTitleInput.addEventListener('input', () => {
    const val = el.sessionTitleInput.value;
    if (!isInParty()) {
      soloState.title = val;
      saveSoloState();
      return;
    }
    if (titleSyncTimer !== null) window.clearTimeout(titleSyncTimer);
    titleSyncTimer = window.setTimeout(() => updateTitle(val), 400);
  });

  el.sessionTitleInput.addEventListener('keydown', (event) => {
    if (event.key === 'Enter') {
      if (event.isComposing || event.keyCode === 229) return;
      event.preventDefault();
      updateTitle(el.sessionTitleInput.value);
      el.sessionTitleInput.blur();
    }
  });

  el.categoryNameInput.addEventListener('input', () => {
    const cat = getActiveCategory();
    const val = el.categoryNameInput.value;
    if (!isInParty()) {
      renameCategory(cat.id, val);
      return;
    }
    if (catNameSyncTimer !== null) window.clearTimeout(catNameSyncTimer);
    catNameSyncTimer = window.setTimeout(() => renameCategory(cat.id, val), 400);
  });

  el.categoryNameInput.addEventListener('keydown', (event) => {
    if (event.key === 'Enter') {
      if (event.isComposing || event.keyCode === 229) return;
      event.preventDefault();
      renameCategory(getActiveCategory().id, el.categoryNameInput.value);
      el.categoryNameInput.blur();
    }
  });

  el.btnRemoveCategory.addEventListener('click', () => {
    removeCategory(getActiveCategory().id);
  });

  // Add Option Form (IME-safe Enter submit)
  el.newOptionInput.addEventListener('keydown', (event) => {
    if (event.key === 'Enter') {
      event.preventDefault();
      if (event.isComposing || event.keyCode === 229) return;
      el.addOptionForm.requestSubmit();
    }
  });

  el.addOptionForm.addEventListener('submit', (event) => {
    event.preventDefault();
    const value = el.newOptionInput.value.trim();
    if (!value) return;
    addOption(value);
    el.newOptionInput.value = '';
    el.newOptionInput.focus();
  });

  // Extra Face Rule & Roll Mode Controls
  el.btnRuleReroll.addEventListener('click', () => setExtraFaceRule('reroll'));
  el.btnRuleWild.addEventListener('click', () => setExtraFaceRule('wild'));
  el.btnModeVirtual.addEventListener('click', () => setRollMode('virtual'));
  el.btnModePhysical.addEventListener('click', () => setRollMode('physical'));

  // Virtual Roll, Click-on-Die & Next Step
  el.btnRollVirtual.addEventListener('click', () => triggerVirtualRoll());
  el.diceStage.addEventListener('click', () => triggerVirtualRoll());
  el.btnNextStep.addEventListener('click', () => goNextStep());
  el.btnNextStepPhysical.addEventListener('click', () => goNextStep());

  // Physical d100 Custom Form
  el.physicalCustomForm.addEventListener('submit', (event) => {
    event.preventDefault();
    const num = Number.parseInt(el.physicalNumberInput.value, 10);
    submitPhysicalRoll(getActiveCategory().id, num);
    el.physicalNumberInput.value = '';
  });

  // Verdict Receipt Actions
  el.btnCopyVerdict.addEventListener('click', async () => {
    const board = getActiveBoard();
    const lines = [
      `🎲 ${board.title}`,
      ...board.categories.map((cat) => {
        if (!cat.result) return `• ${cat.name}: (not rolled)`;
        return `• ${cat.name}: ${cat.result.winningOptionText} (${cat.result.dieType} → ${cat.result.rolledNumber})`;
      }),
    ];
    try {
      await navigator.clipboard.writeText(lines.join('\n'));
      showToast('Copied rolled picks to clipboard.');
    } catch {
      showToast('Could not access clipboard.', 'error');
    }
  });

  el.btnResetRolls.addEventListener('click', () => {
    resetAllRolls();
    showToast('Cleared all rolled results.');
  });

  // Global Keyboard-First Shortcuts (inspired by aprescyber.com)
  document.addEventListener('keydown', (event) => {
    if (event.metaKey || event.ctrlKey || event.altKey) return;
    if (isEditableTarget(event.target)) return;

    const key = event.key;

    // Allow theme cycling even while Studio drawer is open
    if (key === 't' || key === 'T') {
      const openDialog = document.querySelector('dialog[open]');
      if (!openDialog || openDialog === el.studioDialog) {
        event.preventDefault();
        studio.cycleTheme(event.shiftKey ? -1 : 1);
      }
      return;
    }

    if (key === '?') {
      event.preventDefault();
      if (!isAnyModalOpen() || el.shortcutsDialog.open) {
        openShortcuts();
      }
      return;
    }

    if (key === 'p' || key === 'P') {
      if (!isAnyModalOpen() || el.studioDialog.open) {
        event.preventDefault();
        studio.toggle();
      }
      return;
    }

    // Remaining shortcuts apply only when no modal dialog is open
    if (isAnyModalOpen()) return;

    if (key === 'r' || key === 'R') {
      event.preventDefault();
      triggerVirtualRoll();
      return;
    }

    if (key === ' ' && !(event.target instanceof HTMLButtonElement)) {
      event.preventDefault();
      triggerVirtualRoll();
      return;
    }

    if (key === 'm' || key === 'M') {
      event.preventDefault();
      const muted = soundEngine.toggleMute();
      renderSoundButton();
      showToast(muted ? 'Sound effects muted.' : 'Sound effects enabled.');
      return;
    }

    if (key === '[') {
      if (canControlFlow()) {
        event.preventDefault();
        goPrevStep();
      }
      return;
    }

    if (key === ']') {
      if (canControlFlow()) {
        event.preventDefault();
        goNextStep();
      }
      return;
    }

    if (/^[1-9]$/.test(key) && canControlFlow()) {
      const board = getActiveBoard();
      const targetIdx = Number.parseInt(key, 10) - 1;
      if (board.categories[targetIdx]) {
        event.preventDefault();
        selectCategory(board.categories[targetIdx].id);
      }
    }
  });
}

// --- Bootstrap ---
function init(): void {
  applyAppearanceToDocument(appearance);
  ambientCanvas.refreshPalette();
  setupDialogs();
  populateTemplatesDialog();

  const studio = initStudioCustomizer({
    getAppearance: () => appearance,
    setAppearance: (next) => {
      appearance = next;
      ambientCanvas.refreshPalette();
      renderTray();
    },
    onThemeCycled: (theme) => {
      showToast(`Theme: ${theme.name}`);
    },
  });

  bindEvents(studio);
  render();

  // Check for direct invite link: /?join=CODE or /join/CODE
  const params = new URLSearchParams(window.location.search);
  const pathJoinMatch = window.location.pathname.match(/^\/join\/([A-Za-z]{4})\/?$/);
  const invitedCode = normalizeRoomCode(params.get('join') ?? pathJoinMatch?.[1] ?? '');

  const existingCreds = loadPartyCredentials();
  if (invitedCode.length === 4) {
    if (existingCreds && existingCreds.code === invitedCode) {
      connectToParty(existingCreds);
    } else {
      el.joinCodeInput.value = invitedCode;
      try {
        const savedName = localStorage.getItem(NICKNAME_STORAGE_KEY);
        if (savedName) el.joinNameInput.value = savedName;
      } catch {
        // ignore
      }
      el.joinDialog.showModal();
      el.joinNameInput.focus();
    }
  } else if (existingCreds) {
    connectToParty(existingCreds);
  }
}

init();
