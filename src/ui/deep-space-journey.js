import { DEEP_SPACE_STOPS } from '../data/deep-space.js';

const HELIOSPHERE_STOPS = new Set(['termination-shock', 'heliosheath', 'heliopause']);
const REGION_COPY = {
  'termination-shock': {
    active: 'shock',
    caption: 'The solar wind becomes subsonic as it encounters pressure from the surrounding interstellar medium. Voyager 1 and 2 crossed this boundary at different distances.'
  },
  heliosheath: {
    active: 'sheath',
    caption: 'Inside the heliopause, the slowed solar wind occupies a broad, changing region. The 105 AU camera target is illustrative—not a hard boundary.'
  },
  heliopause: {
    active: 'interstellar',
    caption: 'The heliopause marks the transition out of the solar-wind bubble. It is not the Sun’s gravitational boundary; the hypothesized Oort Cloud lies much farther out.'
  }
};

function formatMissionElapsed(launchValue) {
  const launch = new Date(launchValue);
  const now = new Date();
  if (!Number.isFinite(launch.getTime())) return '—';
  let years = now.getUTCFullYear() - launch.getUTCFullYear();
  const anniversary = new Date(Date.UTC(
    now.getUTCFullYear(),
    launch.getUTCMonth(),
    launch.getUTCDate(),
    launch.getUTCHours(),
    launch.getUTCMinutes()
  ));
  if (now < anniversary) years -= 1;
  const lastAnniversary = new Date(Date.UTC(
    launch.getUTCFullYear() + years,
    launch.getUTCMonth(),
    launch.getUTCDate(),
    launch.getUTCHours(),
    launch.getUTCMinutes()
  ));
  const days = Math.max(0, Math.floor((now.getTime() - lastAnniversary.getTime()) / 86400000));
  return `${years} yr · ${days} d`;
}

export function createDeepSpaceJourney({ renderer }) {
  const panel = document.getElementById('journeyHud');
  const startButton = document.getElementById('journeyStart');
  const closeButton = document.getElementById('journeyClose');
  const previousButton = document.getElementById('journeyPrevious');
  const nextButton = document.getElementById('journeyNext');
  const stopSelect = document.getElementById('journeyStopSelect');
  const title = document.getElementById('journeyTitle');
  const category = document.getElementById('journeyCategory');
  const description = document.getElementById('journeyDescription');
  const distance = document.getElementById('journeyDistance');
  const lightTime = document.getElementById('journeyLightTime');
  const stepCount = document.getElementById('journeyStepCount');
  const progress = document.getElementById('journeyProgressFill');
  const scienceNote = document.getElementById('journeyScienceNote');
  const nasaLink = document.getElementById('journeyNasaLink');
  const regionMap = document.getElementById('journeyHeliosphereMap');
  const regionCaption = document.getElementById('journeyRegionCaption');
  const paleBlueDotCard = document.getElementById('paleBlueDotCard');
  const missionControl = document.getElementById('journeyMissionControl');
  const elapsedNodes = [...document.querySelectorAll('[data-mission-elapsed]')];
  let activeId = null;

  function updateMissionElapsed() {
    for (const node of elapsedNodes) {
      node.textContent = formatMissionElapsed(node.dataset.missionElapsed);
    }
  }

  function renderStop(stopId) {
    const index = DEEP_SPACE_STOPS.findIndex((stop) => stop.id === stopId);
    if (index < 0) return;
    const stop = DEEP_SPACE_STOPS[index];
    activeId = stop.id;
    title.textContent = stop.name;
    category.textContent = stop.category;
    description.textContent = stop.description;
    distance.textContent = stop.distanceText;
    lightTime.textContent = stop.lightTimeText;
    scienceNote.textContent = stop.scienceNote;
    stepCount.textContent = `STOP ${String(index + 1).padStart(2, '0')} / ${String(DEEP_SPACE_STOPS.length).padStart(2, '0')}`;
    progress.style.width = `${((index + 1) / DEEP_SPACE_STOPS.length) * 100}%`;
    stopSelect.value = stop.id;
    previousButton.disabled = index === 0;
    nextButton.disabled = index === DEEP_SPACE_STOPS.length - 1;
    nasaLink.href = stop.nasaUrl;
    nasaLink.hidden = !stop.nasaUrl;

    const region = REGION_COPY[stop.id];
    regionMap.hidden = !HELIOSPHERE_STOPS.has(stop.id);
    regionMap.dataset.activeRegion = region?.active || '';
    if (region) regionCaption.textContent = region.caption;

    paleBlueDotCard.hidden = stop.id !== 'pale-blue-dot';
    const isVoyagerStop = stop.id === 'voyager-1' || stop.id === 'voyager-2';
    missionControl.hidden = !isVoyagerStop;
    if (!isVoyagerStop) missionControl.open = false;
    if (isVoyagerStop) updateMissionElapsed();

    panel.hidden = false;
    panel.setAttribute('aria-hidden', 'false');
  }

  function setActive(stopId) {
    if (!stopId) {
      activeId = null;
      panel.hidden = true;
      panel.setAttribute('aria-hidden', 'true');
      regionMap.hidden = true;
      paleBlueDotCard.hidden = true;
      missionControl.hidden = true;
      missionControl.open = false;
      return;
    }
    renderStop(stopId);
  }

  function open(stopId = 'solar-neighborhood') {
    if (!renderer.enterJourney?.(stopId)) return false;
    setActive(stopId);
    return true;
  }

  function goTo(stopId) {
    if (!renderer.setJourneyStop?.(stopId)) return false;
    setActive(stopId);
    return true;
  }

  function step(direction) {
    const index = DEEP_SPACE_STOPS.findIndex((stop) => stop.id === activeId);
    if (index < 0) return;
    const next = Math.max(0, Math.min(DEEP_SPACE_STOPS.length - 1, index + direction));
    goTo(DEEP_SPACE_STOPS[next].id);
  }

  function close() {
    renderer.exitJourney?.();
  }

  const onStart = () => open('solar-neighborhood');
  const onClose = () => close();
  const onPrevious = () => step(-1);
  const onNext = () => step(1);
  const onSelect = () => goTo(stopSelect.value);

  function onKeyDown(event) {
    const target = event.target;
    const editing = target instanceof HTMLElement && (
      target.isContentEditable || ['INPUT', 'SELECT', 'TEXTAREA', 'SUMMARY'].includes(target.tagName)
    );
    if (!activeId || editing) return;
    if (event.key === 'Escape') {
      event.preventDefault();
      close();
    } else if (event.key === 'ArrowLeft') {
      event.preventDefault();
      step(-1);
    } else if (event.key === 'ArrowRight') {
      event.preventDefault();
      step(1);
    }
  }

  startButton.addEventListener('click', onStart);
  closeButton.addEventListener('click', onClose);
  previousButton.addEventListener('click', onPrevious);
  nextButton.addEventListener('click', onNext);
  stopSelect.addEventListener('change', onSelect);
  window.addEventListener('keydown', onKeyDown);
  updateMissionElapsed();
  const elapsedTimer = window.setInterval(updateMissionElapsed, 60000);

  return {
    open, setActive, close,
    destroy() {
      window.clearInterval(elapsedTimer);
      startButton.removeEventListener('click', onStart);
      closeButton.removeEventListener('click', onClose);
      previousButton.removeEventListener('click', onPrevious);
      nextButton.removeEventListener('click', onNext);
      stopSelect.removeEventListener('change', onSelect);
      window.removeEventListener('keydown', onKeyDown);
    }
  };
}
