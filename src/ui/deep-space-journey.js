import { DEEP_SPACE_STOPS } from '../data/deep-space.js';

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
  let activeId = null;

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
    panel.hidden = false;
    panel.setAttribute('aria-hidden', 'false');
  }

  function setActive(stopId) {
    if (!stopId) {
      activeId = null;
      panel.hidden = true;
      panel.setAttribute('aria-hidden', 'true');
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
      target.isContentEditable || ['INPUT', 'SELECT', 'TEXTAREA'].includes(target.tagName)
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

  return {
    open, setActive, close,
    destroy() {
      startButton.removeEventListener('click', onStart);
      closeButton.removeEventListener('click', onClose);
      previousButton.removeEventListener('click', onPrevious);
      nextButton.removeEventListener('click', onNext);
      stopSelect.removeEventListener('change', onSelect);
      window.removeEventListener('keydown', onKeyDown);
    }
  };
}
