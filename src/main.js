import './style.css';
import { createSolarSystemRenderer } from './core/renderer.js';
import { createCanvasFallbackRenderer } from './core/renderer-2d.js';
import { setupAudio } from './services/audio.js';
import { bindControls } from './ui/controls.js';
import { createPlanetModal } from './ui/planet-modal.js';
import { createExplorationHud } from './ui/exploration-hud.js';
import { createDeepSpaceJourney } from './ui/deep-space-journey.js';

let canvas = document.getElementById('canvas');
const tooltip = document.getElementById('tooltip');
const zoomInput = document.getElementById('zoom');
const zoomValue = document.getElementById('zoomValue');
const simulationDateTime = document.getElementById('simulationDateTime');
const simulationUtcReadout = document.getElementById('simulationUtcReadout');
const planetModal = createPlanetModal();
let explorationHud = null;
let journeyHud = null;
let renderer = null;

const rendererOptions = {
  tooltip,
  onSelect: (bodyId) => explorationHud?.open(bodyId),
  onExploreChange: (bodyId) => {
    explorationHud?.setActive(bodyId);
    const focusSelect = document.getElementById('centerOn');
    if (focusSelect) focusSelect.value = bodyId || 'sun';
    const worldSearch = document.getElementById('worldSearch');
    if (worldSearch && focusSelect) worldSearch.value = focusSelect.selectedOptions[0]?.textContent.trim() || 'Sun';
  },
  onJourneyChange: (stopId) => journeyHud?.setActive(stopId),
  onSimulationTime: (timestampUTC) => {
    const date = new Date(timestampUTC);
    if (!Number.isFinite(date.getTime())) return;
    const utcValue = date.toISOString().slice(0, 19);
    if (simulationDateTime && document.activeElement !== simulationDateTime) {
      simulationDateTime.value = utcValue;
    }
    if (simulationUtcReadout) simulationUtcReadout.textContent = utcValue.replace('T', ' ') + ' UTC';
  },
  onZoomChange: (value) => {
    zoomInput.value = String(value);
    zoomValue.textContent = Number(value).toFixed(2);
  }
};

try {
  renderer = createSolarSystemRenderer({ canvas, ...rendererOptions });
  document.documentElement.dataset.renderer = 'webgl';
} catch (error) {
  console.warn('WebGL 2 is unavailable. Using the lighter 2D compatibility renderer.', error);
  const replacement = canvas.cloneNode(true);
  canvas.replaceWith(replacement);
  canvas = replacement;
  renderer = createCanvasFallbackRenderer({ canvas, ...rendererOptions });
  document.documentElement.dataset.renderer = 'canvas';
}

explorationHud = createExplorationHud({ renderer, onOpenDetails: (bodyId) => planetModal.open(bodyId) });
journeyHud = createDeepSpaceJourney({ renderer });
if (document.documentElement.dataset.renderer === 'canvas') {
  const notice = document.getElementById('deepSpaceNotice');
  if (notice) notice.textContent = 'The 3D outer-system layers and scale journey require WebGL on this device.';
  document.getElementById('journeyStart').disabled = true;
  document.querySelectorAll('[data-deep-space-toggle]').forEach((input) => { input.disabled = true; });
}
const controls = bindControls(renderer, { onExplore: (bodyId) => explorationHud.open(bodyId) });
const destroyAudio = setupAudio({
  audio: document.getElementById('bgAudio'),
  toggleButton: document.getElementById('audioToggle'),
  status: document.getElementById('audioStatus')
});

function bindPatchNotes() {
  const modal = document.getElementById('patchNotesModal');
  const closeButton = document.getElementById('patchNotesClose');
  const openButtons = [...document.querySelectorAll('[data-open-patch-notes]')];
  if (!modal || !closeButton || !openButtons.length) return () => {};
  let lastTrigger = null;
  const open = (event) => {
    lastTrigger = event.currentTarget;
    modal.hidden = false;
    modal.setAttribute('aria-hidden', 'false');
    closeButton.focus();
  };
  const close = () => {
    if (modal.hidden) return;
    modal.hidden = true;
    modal.setAttribute('aria-hidden', 'true');
    lastTrigger?.focus();
  };
  const onBackdropClick = (event) => { if (event.target === modal) close(); };
  const onKeyDown = (event) => { if (event.key === 'Escape') close(); };
  openButtons.forEach((button) => button.addEventListener('click', open));
  closeButton.addEventListener('click', close);
  modal.addEventListener('click', onBackdropClick);
  document.addEventListener('keydown', onKeyDown);
  modal.setAttribute('aria-hidden', 'true');
  return () => {
    openButtons.forEach((button) => button.removeEventListener('click', open));
    closeButton.removeEventListener('click', close);
    modal.removeEventListener('click', onBackdropClick);
    document.removeEventListener('keydown', onKeyDown);
  };
}
const destroyPatchNotes = bindPatchNotes();

window.addEventListener('pagehide', () => {
  controls.destroy();
  renderer.destroy();
  explorationHud?.destroy();
  journeyHud?.destroy();
  planetModal.destroy();
  destroyAudio();
  destroyPatchNotes();
}, { once: true });
