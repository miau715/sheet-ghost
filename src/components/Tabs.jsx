import './Tabs.css';

/**
 * Horizontal tabs. tabs: [{ value, label, href? }]. Uses links when href is given, buttons otherwise.
 */
export function Tabs({ tabs, value, onChange, label }) {
  return (
    <nav class="tabs" aria-label={label}>
      {tabs.map((tab) => {
        const active = tab.value === value;
        const cls = `tabs__tab${active ? ' is-active' : ''}`;
        return tab.href ? (
          <a key={tab.value} class={cls} href={tab.href} aria-current={active ? 'page' : undefined}>{tab.label}</a>
        ) : (
          <button key={tab.value} type="button" class={cls} aria-pressed={active} onClick={() => onChange?.(tab.value)}>
            {tab.label}
          </button>
        );
      })}
    </nav>
  );
}
