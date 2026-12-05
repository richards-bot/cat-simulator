import { LOOK_SPEED, lookSpeedLabel, normalizeSettings } from './settings.js';

const TOGGLES = [
  ['invertLook', 'Invert up / down look'],
  ['leftHanded', 'Left-handed touch controls'],
  ['tips', 'Show how-to-play tips'],
];

function buildPanel() {
  const details = document.createElement('details');
  details.className = 'settings';
  const summary = document.createElement('summary');
  summary.textContent = '⚙️ Comfort settings';

  const speed = document.createElement('label');
  speed.className = 'setting setting-range';
  const speedName = document.createElement('span');
  speedName.textContent = 'Look speed';
  const range = document.createElement('input');
  Object.assign(range, { type: 'range', min: LOOK_SPEED.min, max: LOOK_SPEED.max, step: LOOK_SPEED.step });
  range.dataset.setting = 'lookSpeed';
  const readout = document.createElement('output');
  speed.append(speedName, range, readout);

  const toggles = TOGGLES.map(([key, text]) => {
    const label = document.createElement('label');
    label.className = 'setting';
    const box = document.createElement('input');
    box.type = 'checkbox';
    box.dataset.setting = key;
    const name = document.createElement('span');
    name.textContent = text;
    label.append(box, name);
    return label;
  });
  details.append(summary, speed, ...toggles);
  return details;
}

/**
 * Puts a "Comfort settings" panel in every `.js-settings` slot (start and pause screens) and keeps
 * them in step. `onChange(settings)` runs once at start-up and again on every change.
 */
export function createSettingsPanel(storage, onChange) {
  let settings = normalizeSettings(storage.get('settings'));
  const panels = [...document.querySelectorAll('.js-settings')].map((slot) => {
    const panel = buildPanel();
    slot.append(panel);
    return panel;
  });

  function show() {
    for (const panel of panels) {
      for (const input of panel.querySelectorAll('[data-setting]')) {
        if (input.type === 'checkbox') input.checked = settings[input.dataset.setting];
        else input.value = settings[input.dataset.setting];
      }
      const range = panel.querySelector('input[type="range"]');
      panel.querySelector('output').textContent = lookSpeedLabel(settings);
      range.setAttribute('aria-valuetext', `${lookSpeedLabel(settings)} look speed`);
    }
  }

  function set(patch) {
    settings = normalizeSettings({ ...settings, ...patch });
    storage.set('settings', settings);
    show();
    onChange(settings);
  }

  for (const panel of panels) {
    panel.addEventListener('input', (event) => {
      const input = event.target;
      if (input.dataset.setting) set({ [input.dataset.setting]: input.type === 'checkbox' ? input.checked : Number(input.value) });
    });
  }
  show();
  onChange(settings);
  return { get: () => settings, set };
}
