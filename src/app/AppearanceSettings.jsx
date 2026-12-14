// "Appearance" section of the layout dialog: two presets, then every option on its own.
import { Button } from '../components/Button.jsx';
import { Field, Select } from '../components/Form.jsx';
import { ColorSwatchPicker } from '../components/ColorSwatchPicker.jsx';
import { useStore } from '../lib/store.js';
import { t } from '../lib/i18n.js';
import { appearanceStore, APPEARANCE_OPTIONS, applyPreset, matchingPreset, setAppearance } from '../store/appearance.js';
import './AppearanceSettings.css';

// Options shown as drop-downs, in this order. (accent has its own colour picker.)
const SELECTS = ['scheme', 'palette', 'contrast', 'font', 'icons', 'shape', 'avatar', 'navStyle', 'deck', 'card', 'columnHeader', 'wording'];

export function AppearanceSettings() {
  const a = useStore(appearanceStore);
  const preset = matchingPreset(a);
  return (
    <fieldset class="dialog-form__group">
      <legend class="dialog-form__legend">{t('appearance.title')}</legend>
      <div class="appearance-settings__presets">
        <span class="appearance-settings__presets-label">{t('appearance.presets')}</span>
        {['m4', 'm5'].map((name) => (
          <Button key={name} size="sm" variant={preset === name ? 'primary' : 'secondary'} onClick={() => applyPreset(name)} aria-pressed={preset === name}>
            {t(`appearance.preset.${name}`)}
          </Button>
        ))}
      </div>
      <p class="dialog-form__hint">{t('appearance.presetsHint')}</p>

      <Field label={t('appearance.accent')}>
        <ColorSwatchPicker
          name="appearance-accent"
          label={t('appearance.accent')}
          value={a.accent}
          onChange={(v) => setAppearance('accent', v)}
          options={APPEARANCE_OPTIONS.accent.map((v) => ({ value: v, label: t(`appearance.accent.${v}`), color: `var(--swatch-${v})` }))}
        />
      </Field>

      <div class="appearance-settings__grid">
        {SELECTS.map((key) => (
          <Field key={key} id={`appearance-${key}`} label={t(`appearance.${key}`)}>
            <Select
              id={`appearance-${key}`}
              value={a[key]}
              onChange={(v) => setAppearance(key, v)}
              options={APPEARANCE_OPTIONS[key].map((v) => ({ value: v, label: t(`appearance.${key}.${v}`) }))}
            />
          </Field>
        ))}
      </div>
    </fieldset>
  );
}
