// "Appearance" section of the layout dialog: two presets, then every option on its own.
import { Button } from '../components/Button.jsx';
import { Field, Select } from '../components/Form.jsx';
import { ColorSwatchPicker } from '../components/ColorSwatchPicker.jsx';
import { useStore } from '../lib/store.js';
import { locale, t } from '../lib/i18n.js';
import { appearanceStore, APPEARANCE_OPTIONS, applyPreset, matchingPreset, setAppearance } from '../store/appearance.js';
import './AppearanceSettings.css';

// Options shown as drop-downs, in groups, in this order. The accent colour has its own colour
// picker at the head of its group; deck, which only the multi-column layout uses, is shown with
// the layout mode.
const GROUPS = [
  { key: 'language', options: ['language', 'wording'] },
  { key: 'colors', accent: true, options: ['scheme', 'palette', 'contrast', 'font'] },
  { key: 'shapes', options: ['icons', 'shape', 'avatar'] },
  { key: 'layout', options: ['navStyle', 'columnHeader', 'compose', 'profile'] },
  { key: 'posts', options: ['card', 'actionBar', 'counts', 'postText', 'autoplay', 'emojiSize'] },
];

/**
 * One appearance option as a labelled drop-down. hideLabel: no visible label (the label is
 * still given to screen readers), for places where the options speak for themselves.
 * The language is offered only as actual languages: "auto" (the browser's, used until the
 * user picks one) is not a choice, and while it is saved the language in use is selected.
 */
export function AppearanceSelect({ option, hideLabel = false }) {
  const saved = useStore(appearanceStore, (a) => a[option]);
  const omit = option === 'language' ? ['auto'] : [];
  const value = omit.includes(saved) ? locale : saved;
  const select = (
    <Select
      id={`appearance-${option}`}
      value={value}
      onChange={(v) => setAppearance(option, v)}
      options={APPEARANCE_OPTIONS[option].filter((v) => !omit.includes(v)).map((v) => ({ value: v, label: t(`appearance.${option}.${v}`) }))}
      aria-label={hideLabel ? t(`appearance.${option}`) : undefined}
    />
  );
  if (hideLabel) return select;
  return <Field id={`appearance-${option}`} label={t(`appearance.${option}`)}>{select}</Field>;
}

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

      {GROUPS.map((group) => (
        <section key={group.key} class="appearance-settings__group" aria-labelledby={`appearance-group-${group.key}`}>
          <h3 id={`appearance-group-${group.key}`} class="appearance-settings__group-title">{t(`appearance.group.${group.key}`)}</h3>
          {group.accent && (
            <Field label={t('appearance.accent')}>
              <ColorSwatchPicker
                name="appearance-accent"
                label={t('appearance.accent')}
                value={a.accent}
                onChange={(v) => setAppearance('accent', v)}
                options={APPEARANCE_OPTIONS.accent.map((v) => ({ value: v, label: t(`appearance.accent.${v}`), color: `var(--swatch-${v})` }))}
              />
            </Field>
          )}
          <div class="appearance-settings__grid">
            {group.options.map((key) => <AppearanceSelect key={key} option={key} />)}
          </div>
        </section>
      ))}
    </fieldset>
  );
}
