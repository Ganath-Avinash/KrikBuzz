import { useRef } from 'react';

// Accessible tabs: arrow keys, Home and End move between tabs; only the selected tab is in the tab order.
export default function Tabs({ id, label, tabs, value, onChange, panels }) {
  const refs = useRef({});
  const onKey = (e) => {
    const i = tabs.findIndex(([k]) => k === value);
    const n = e.key === 'ArrowRight' ? i + 1 : e.key === 'ArrowLeft' ? i - 1 : e.key === 'Home' ? 0 : e.key === 'End' ? tabs.length - 1 : null;
    if (n === null) return;
    e.preventDefault();
    const k = tabs[(n + tabs.length) % tabs.length][0];
    onChange(k); refs.current[k]?.focus();
  };
  return (
    <>
      <div className="tabs-wrap"><div role="tablist" aria-label={label} className="tabs" onKeyDown={onKey}>
        {tabs.map(([k, name]) => (
          <button key={k} type="button" role="tab" id={`${id}-tab-${k}`} aria-selected={value === k} aria-controls={`${id}-panel-${k}`} tabIndex={value === k ? 0 : -1}
            ref={(el) => { refs.current[k] = el; }} onClick={() => onChange(k)}>{name}</button>
        ))}
      </div></div>
      <div role="tabpanel" id={`${id}-panel-${value}`} aria-labelledby={`${id}-tab-${value}`} tabIndex={0} className="panel">{panels[value]}</div>
    </>
  );
}
