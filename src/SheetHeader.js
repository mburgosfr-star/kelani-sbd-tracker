import React from 'react';
import { createPortal } from 'react-dom';

// Escape the stacking contexts of fixed toolbars and scrollable screens.
export function SheetOverlay({ children, zIndex = 650, inactive = false, nested = false, onClick }) {
  return createPortal(
    <div className="sheet-overlay" aria-hidden={inactive} inert={inactive} onClick={onClick}
      style={{ position: 'fixed', inset: 0, zIndex, display: 'flex', justifyContent: 'center',
        overscrollBehavior: 'none', background: nested ? 'rgb(0 0 0 / 45%)' : 'rgb(0 0 0 / 68%)' }}>
      {children}
    </div>, document.body);
}


export default function SheetHeader({ title, action, closeLabel, onClose, back = false, disabled = false, headingId, heading: Heading = 'h3' }) {
  const ref = React.useRef(null);
  React.useEffect(() => {
    const overlay = ref.current?.closest('.sheet-overlay');
    // Native dialogs own Escape and back handling. Explicit confirmation
    // dialogs keep their own cancellation and validation rules.
    if (!overlay || !closeLabel) return;
    function dismiss(event) {
      if (event.defaultPrevented || (event.type === 'keydown' && event.key !== 'Escape')) return;
      if (document.querySelector('dialog[open]')) return;
      const panels = [...document.querySelectorAll('.sheet-overlay:not([inert])')];
      const top = panels.sort((a, b) => Number(a.style.zIndex) - Number(b.style.zIndex)).at(-1);
      if (top !== overlay) return;
      event.preventDefault();
      event.stopImmediatePropagation();
      if (!disabled) onClose();
    }
    window.addEventListener('kelani-data-back', dismiss, true);
    window.addEventListener('keydown', dismiss, true);
    return () => {
      window.removeEventListener('kelani-data-back', dismiss, true);
      window.removeEventListener('keydown', dismiss, true);
    };
  }, [closeLabel, disabled, onClose]);

  return <header ref={ref} className="sheet-heading" data-back={back || undefined}>
    <Heading id={headingId}>{title}</Heading>
    {action}
    {closeLabel && <button type="button" data-kelani-button-size="contextual"
      aria-label={closeLabel} disabled={disabled} onClick={onClose}>
      <svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true">
        <path d={back ? 'M20 12H4m7-7-7 7 7 7' : 'M7 7l10 10M17 7L7 17'} strokeLinejoin="round"  stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
      </svg>
    </button>}
  </header>;
}
