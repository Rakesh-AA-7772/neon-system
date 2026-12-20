/** Connect the control panel to the renderer and own its keyboard shortcuts. */
export function bindControls(renderer, { onZoomChange, onExplore } = {}) {
  const $ = (id) => document.getElementById(id);
  const sidebar = $('sidebar');
  const sidebarToggle = $('sidebarToggle');
  const mobileQuery = window.matchMedia('(max-width: 820px)');
  const pause = $('pause');
  const timeScale = $('timeScale');
  const scaleValue = $('scaleValue');
  const zoom = $('zoom');
  const zoomValue = $('zoomValue');
  const showOrbits = $('showOrbits');
  const showTrails = $('showTrails');
  const showLabels = $('showLabels');
  const centerOn = $('centerOn');
  const performanceMode = $('perfMode');
  const resetButton = $('resetBtn');
  const saveButton = $('saveBtn');
  const exploreButton = $('exploreFocusBtn');
  const fullSystemView = $('fullSystemView');
  const innerSystemView = $('innerSystemView');
  const extendedSystemView = $('extendedSystemView');
  const deepSpaceToggles = [
    ['showAsteroidBelt', 'asteroid-belt'],
    ['showKuiperBelt', 'kuiper-belt'],
    ['showHeliosphere', 'heliosphere'],
    ['showOortCloud', 'oort-cloud'],
    ['showVoyagers', 'voyagers']
  ].map(([id, layerId]) => ({ input: $(id), layerId }));

  const syncZoom = (value) => {
    zoom.value = String(value);
    zoomValue.textContent = Number(value).toFixed(2);
    onZoomChange?.(Number(value));
  };

  const updateSidebarState = () => {
    const expanded = !sidebar.classList.contains('is-collapsed');
    // On desktop, a closed panel is removed from layout completely. On mobile,
    // keep it mounted as an off-canvas drawer above the scene.
    sidebar.hidden = !expanded && !mobileQuery.matches;
    sidebarToggle.setAttribute('aria-expanded', String(expanded));
    sidebarToggle.setAttribute('aria-label', expanded ? 'Collapse controls' : 'Open controls');
    sidebarToggle.title = expanded ? 'Collapse controls (H)' : 'Open controls (H)';
    sidebarToggle.querySelector('span').textContent = expanded ? '×' : '☰';
    window.dispatchEvent(new Event('resize'));
  };

  const toggleSidebar = () => {
    sidebar.classList.toggle('is-collapsed');
    updateSidebarState();
  };

  const applyResponsiveSidebar = () => {
    sidebar.classList.toggle('is-collapsed', mobileQuery.matches);
    updateSidebarState();
  };

  const onPauseChange = () => renderer.setPaused(pause.checked);
  const onTimeScaleInput = () => {
    const value = Number(timeScale.value);
    scaleValue.textContent = `${value.toFixed(2)}x`;
    renderer.setTimeScale(value);
  };
  const onZoomInput = () => {
    zoomValue.textContent = Number(zoom.value).toFixed(2);
    renderer.setZoom(zoom.value);
  };
  const onShowOrbitsChange = () => renderer.setShowOrbits(showOrbits.checked);
  const onShowTrailsChange = () => renderer.setShowTrails(showTrails.checked);
  const onShowLabelsChange = () => renderer.setShowLabels(showLabels.checked);
  const onCenterChange = () => renderer.setCenterOn(centerOn.value);
  const onExploreSelected = () => onExplore?.(centerOn.value);
  const onPerformanceChange = () => renderer.setPerformanceMode(performanceMode.checked);
  const syncViewMode = (mode) => {
    const buttons = [
      [fullSystemView, 'full'],
      [innerSystemView, 'inner'],
      [extendedSystemView, 'extended']
    ];
    for (const [button, buttonMode] of buttons) {
      const selected = mode === buttonMode;
      button.setAttribute('aria-pressed', String(selected));
      button.classList.toggle('button-primary', selected);
      button.classList.toggle('button-secondary', !selected);
    }
  };
  const onFullSystemView = () => {
    renderer.setViewMode?.('full');
    syncViewMode('full');
  };
  const onInnerSystemView = () => {
    renderer.setViewMode?.('inner');
    syncViewMode('inner');
  };
  const onExtendedSystemView = () => {
    renderer.setViewMode?.('extended');
    syncViewMode('extended');
  };
  const layerListeners = deepSpaceToggles.map(({ input, layerId }) => {
    const handler = () => renderer.setDeepSpaceLayer?.(layerId, input.checked);
    input.addEventListener('change', handler);
    return { input, handler };
  });

  const onReset = () => {
    renderer.reset();
    pause.checked = false;
    timeScale.value = '1';
    scaleValue.textContent = '1.00x';
    zoom.value = '1';
    zoomValue.textContent = '1.00';
    showOrbits.checked = true;
    showTrails.checked = false;
    showLabels.checked = true;
    centerOn.value = 'sun';
    performanceMode.checked = false;
    for (const { input, layerId } of deepSpaceToggles) {
      input.checked = true;
      renderer.setDeepSpaceLayer?.(layerId, true);
    }
    syncViewMode('full');
    syncZoom(1);
  };

  const onKeyDown = (event) => {
    const target = event.target;
    const isTyping = target instanceof HTMLElement && (
      target.isContentEditable || ['INPUT', 'SELECT', 'TEXTAREA', 'BUTTON'].includes(target.tagName)
    );

    if (event.code === 'Space' && !isTyping) {
      event.preventDefault();
      pause.checked = !pause.checked;
      onPauseChange();
    }
    if ((event.key === 'h' || event.key === 'H') && !isTyping) toggleSidebar();
  };

  sidebarToggle.addEventListener('click', toggleSidebar);
  mobileQuery.addEventListener('change', applyResponsiveSidebar);
  pause.addEventListener('change', onPauseChange);
  timeScale.addEventListener('input', onTimeScaleInput);
  zoom.addEventListener('input', onZoomInput);
  showOrbits.addEventListener('change', onShowOrbitsChange);
  showTrails.addEventListener('change', onShowTrailsChange);
  showLabels.addEventListener('change', onShowLabelsChange);
  centerOn.addEventListener('change', onCenterChange);
  performanceMode.addEventListener('change', onPerformanceChange);
  resetButton.addEventListener('click', onReset);
  saveButton.addEventListener('click', () => renderer.saveImage());
  exploreButton.addEventListener('click', onExploreSelected);
  fullSystemView.addEventListener('click', onFullSystemView);
  innerSystemView.addEventListener('click', onInnerSystemView);
  extendedSystemView.addEventListener('click', onExtendedSystemView);
  window.addEventListener('keydown', onKeyDown);
  applyResponsiveSidebar();
  onTimeScaleInput();
  onZoomInput();

  return {
    syncZoom,
    destroy() {
      sidebarToggle.removeEventListener('click', toggleSidebar);
      mobileQuery.removeEventListener('change', applyResponsiveSidebar);
      pause.removeEventListener('change', onPauseChange);
      timeScale.removeEventListener('input', onTimeScaleInput);
      zoom.removeEventListener('input', onZoomInput);
      showOrbits.removeEventListener('change', onShowOrbitsChange);
      showTrails.removeEventListener('change', onShowTrailsChange);
      showLabels.removeEventListener('change', onShowLabelsChange);
      centerOn.removeEventListener('change', onCenterChange);
      performanceMode.removeEventListener('change', onPerformanceChange);
      resetButton.removeEventListener('click', onReset);
      exploreButton.removeEventListener('click', onExploreSelected);
      fullSystemView.removeEventListener('click', onFullSystemView);
      innerSystemView.removeEventListener('click', onInnerSystemView);
      extendedSystemView.removeEventListener('click', onExtendedSystemView);
      for (const { input, handler } of layerListeners) input.removeEventListener('change', handler);
      window.removeEventListener('keydown', onKeyDown);
    }
  };
}
