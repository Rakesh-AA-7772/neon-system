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
  const showLabels = $('showLabels');
  const simulationDateTime = $('simulationDateTime');
  const utcNowButton = $('utcNowButton');
  const sceneModeLabel = $('sceneModeLabel');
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
  const worldSearch = $('worldSearch');
  const randomWorldButton = $('randomWorldBtn');
  const shareViewButton = $('shareViewBtn');
  const lightTimeValue = $('lightTimeValue');
  let activeViewMode = 'full';
  const syncSceneMode = () => {
    if (!sceneModeLabel) return;
    const viewName = { full:'FULL', inner:'INNER', extended:'EXTENDED' }[activeViewMode] || 'FULL';
    const focusName = centerOn.selectedOptions[0]?.textContent.trim().toUpperCase() || 'SUN';
    sceneModeLabel.textContent = `${focusName} · ${viewName} SYSTEM`;
  };
  const ORBITAL_AU = {
    sun: 0, mercury: 0.387098, venus: 0.723334, earth: 1, moon: 1,
    mars: 1.523706, jupiter: 5.202873, saturn: 9.536651,
    uranus: 19.189115, neptune: 30.069844
  };
  const updateLightTime = () => {
    if (!lightTimeValue) return;
    const seconds = Math.round((ORBITAL_AU[centerOn.value] || 0) * 499.0048);
    const hours = Math.floor(seconds / 3600);
    const minutes = Math.floor((seconds % 3600) / 60);
    const remaining = seconds % 60;
    lightTimeValue.textContent = seconds === 0 ? '0 seconds' :
      [hours ? hours + 'h' : '', minutes ? minutes + 'm' : '', remaining ? remaining + 's' : '']
        .filter(Boolean).join(' ');
  };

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
  const onShowLabelsChange = () => renderer.setShowLabels(showLabels.checked);
  const onSimulationDateChange = () => {
    if (!simulationDateTime?.value) return;
    const timestampUTC = Date.parse(`${simulationDateTime.value}Z`);
    if (Number.isFinite(timestampUTC)) renderer.setDateTimeUTC(timestampUTC);
  };
  const onUtcNow = () => {
    const now = new Date();
    if (simulationDateTime) simulationDateTime.value = now.toISOString().slice(0, 19);
    renderer.setDateTimeUTC(now.getTime());
  };
  const onCenterChange = () => {
    renderer.setCenterOn(centerOn.value);
    updateLightTime();
    syncSceneMode();
    if (worldSearch && document.activeElement !== worldSearch) {
      worldSearch.value = centerOn.selectedOptions[0]?.textContent.trim() || '';
    }
  };
  const onWorldSearch = () => {
    const query = worldSearch?.value.trim().toLocaleLowerCase();
    if (!query) return;
    const match = [...centerOn.options].find((option) =>
      option.value.toLocaleLowerCase() === query || option.textContent.toLocaleLowerCase() === query
    );
    if (!match) {
      if (worldSearch) worldSearch.setCustomValidity('Choose a listed Solar System object.');
      worldSearch?.reportValidity();
      return;
    }
    worldSearch.setCustomValidity('');
    centerOn.value = match.value;
    onCenterChange();
    onExploreSelected();
  };
  const onRandomWorld = () => {
    const worlds = [...centerOn.options].filter((option) => option.value !== 'sun');
    if (!worlds.length) return;
    const selected = worlds[Math.floor(Math.random() * worlds.length)];
    centerOn.value = selected.value;
    if (worldSearch) worldSearch.value = selected.textContent.trim();
    onCenterChange();
    onExploreSelected();
  };
  const onShareView = async () => {
    if (!shareViewButton) return;
    const url = new URL(window.location.href);
    url.searchParams.set('focus', centerOn.value);
    url.searchParams.set('view', activeViewMode);
    url.searchParams.set('zoom', Number(zoom.value).toFixed(2));
    if (simulationDateTime?.value) url.searchParams.set('utc', `${simulationDateTime.value}Z`);
    const value = url.toString();
    try {
      await navigator.clipboard.writeText(value);
    } catch {
      const field = document.createElement('textarea');
      field.value = value;
      field.setAttribute('readonly', '');
      field.style.position = 'fixed';
      field.style.opacity = '0';
      document.body.appendChild(field);
      field.select();
      try { document.execCommand('copy'); } finally { field.remove(); }
    }
    shareViewButton.textContent = 'Link copied ✓';
    window.setTimeout(() => { shareViewButton.textContent = 'Copy view link'; }, 1800);
  };
  const onExploreSelected = () => onExplore?.(centerOn.value);
  const onPerformanceChange = () => renderer.setPerformanceMode(performanceMode.checked);
  const syncViewMode = (mode) => {
    activeViewMode = mode;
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
    syncSceneMode();
  };
  const onInnerSystemView = () => {
    renderer.setViewMode?.('inner');
    syncViewMode('inner');
    syncSceneMode();
  };
  const onExtendedSystemView = () => {
    renderer.setViewMode?.('extended');
    syncViewMode('extended');
    syncSceneMode();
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
    showLabels.checked = true;
    onUtcNow();
    centerOn.value = 'sun';
    if (worldSearch) worldSearch.value = 'Sun';
    updateLightTime();
    performanceMode.checked = false;
    for (const { input, layerId } of deepSpaceToggles) {
      input.checked = true;
      renderer.setDeepSpaceLayer?.(layerId, true);
    }
    syncViewMode('full');
    syncZoom(1);
    syncSceneMode();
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
    if (!isTyping && !event.repeat) {
      const shortcutInputs = { KeyO:showOrbits, KeyL:showLabels };
      const input = shortcutInputs[event.code];
      if (input) {
        event.preventDefault();
        input.checked = !input.checked;
        input.dispatchEvent(new Event('change', { bubbles:true }));
      }
    }
    if ((event.key === 'h' || event.key === 'H') && !isTyping) toggleSidebar();
  };

  sidebarToggle.addEventListener('click', toggleSidebar);
  mobileQuery.addEventListener('change', applyResponsiveSidebar);
  pause.addEventListener('change', onPauseChange);
  timeScale.addEventListener('input', onTimeScaleInput);
  zoom.addEventListener('input', onZoomInput);
  showOrbits.addEventListener('change', onShowOrbitsChange);
  showLabels.addEventListener('change', onShowLabelsChange);
  simulationDateTime?.addEventListener('change', onSimulationDateChange);
  utcNowButton?.addEventListener('click', onUtcNow);
  centerOn.addEventListener('change', onCenterChange);
  performanceMode.addEventListener('change', onPerformanceChange);
  resetButton.addEventListener('click', onReset);
  saveButton.addEventListener('click', () => renderer.saveImage());
  worldSearch?.addEventListener('change', onWorldSearch);
  worldSearch?.addEventListener('keydown', (event) => {
    if (event.key === 'Enter') { event.preventDefault(); onWorldSearch(); }
  });
  randomWorldButton?.addEventListener('click', onRandomWorld);
  shareViewButton?.addEventListener('click', onShareView);
  exploreButton.addEventListener('click', onExploreSelected);
  fullSystemView.addEventListener('click', onFullSystemView);
  innerSystemView.addEventListener('click', onInnerSystemView);
  extendedSystemView.addEventListener('click', onExtendedSystemView);
  window.addEventListener('keydown', onKeyDown);
  const sharedParams = new URLSearchParams(window.location.search);
  const sharedFocus = sharedParams.get('focus');
  const sharedView = sharedParams.get('view');
  const sharedZoom = Number(sharedParams.get('zoom'));
  const sharedUTC = sharedParams.get('utc');
  if (sharedUTC && Number.isFinite(Date.parse(sharedUTC))) {
    const timestampUTC = Date.parse(sharedUTC);
    if (simulationDateTime) simulationDateTime.value = new Date(timestampUTC).toISOString().slice(0, 19);
    renderer.setDateTimeUTC(timestampUTC);
  } else {
    onUtcNow();
  }
  if (['full', 'inner', 'extended'].includes(sharedView)) {
    renderer.setViewMode(sharedView);
    syncViewMode(sharedView);
  }
  if (sharedFocus && [...centerOn.options].some((option) => option.value === sharedFocus)) {
    centerOn.value = sharedFocus;
    renderer.setCenterOn(sharedFocus);
    if (worldSearch) worldSearch.value = centerOn.selectedOptions[0]?.textContent.trim() || '';
  }
  if (Number.isFinite(sharedZoom) && sharedZoom >= 0.5 && sharedZoom <= 10) {
    zoom.value = String(sharedZoom);
    renderer.setZoom(sharedZoom);
  }
  updateLightTime();
  syncSceneMode();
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
      showLabels.removeEventListener('change', onShowLabelsChange);
      simulationDateTime?.removeEventListener('change', onSimulationDateChange);
      utcNowButton?.removeEventListener('click', onUtcNow);
      centerOn.removeEventListener('change', onCenterChange);
      performanceMode.removeEventListener('change', onPerformanceChange);
      resetButton.removeEventListener('click', onReset);
      worldSearch?.removeEventListener('change', onWorldSearch);
      randomWorldButton?.removeEventListener('click', onRandomWorld);
      shareViewButton?.removeEventListener('click', onShareView);
      exploreButton.removeEventListener('click', onExploreSelected);
      fullSystemView.removeEventListener('click', onFullSystemView);
      innerSystemView.removeEventListener('click', onInnerSystemView);
      extendedSystemView.removeEventListener('click', onExtendedSystemView);
      for (const { input, handler } of layerListeners) input.removeEventListener('change', handler);
      window.removeEventListener('keydown', onKeyDown);
    }
  };
}
