import React, { useState, useRef, useLayoutEffect } from 'react';
import { createPortal } from 'react-dom';
import SheetHeader from './SheetHeader';

export function StatsInfoIcon() {
  return <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
    <circle cx="12" cy="12" r="10" />
    <path d="M12 11v6M12 7v2" />
  </svg>;
}

export default function HelpSheet({ t, title, children, moreLabel, icon, triggerLabel, subpanel }) {
  const [open, setOpen] = useState(false);
  const [nested, setNested] = useState(false);
  const dismiss = React.useCallback(() => setNested(false), []);
  const panelId = React.useId();
  const trigger = useRef(null);
  return (
    <>
      <button ref={trigger} type="button" className={icon ? "note-trigger" : "focus-trigger"} aria-label={triggerLabel || (icon ? title : undefined)} data-kelani-button-size="contextual"
        aria-haspopup="dialog" aria-expanded={open} aria-controls={open ? panelId : undefined}
        onClick={() => setOpen(true)}>
        {icon || <strong>{title}</strong>}
        {moreLabel && <span>{moreLabel}</span>}
      </button>
      {open && <AppSheet {...{ t, trigger, panelId }} back={nested} closeLabel={nested ? t.back : t.close}
        title={nested ? t.variantOpen : title} setOpen={nested ? dismiss : setOpen}>
        {nested ? subpanel?.(() => { setNested(false); setOpen(false); }) : <>
          {children}
          {subpanel && <button type="button" className="variant-open" data-kelani-button-size="contextual"
            onClick={() => setNested(true)}>
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor"
              strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M4 8h16l-4-4M20 16H4l4 4" />
            </svg>
            <span>{t.variantOpen}</span>
            <svg width="18" height="18" viewBox="0 0 20 20" fill="none" stroke="currentColor"
              strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="m7 5 5 5-5 5" />
            </svg>
          </button>}
        </>}
      </AppSheet>}
    </>
  );
}

export function AppSheet({ t, action, closeLabel = t.close, title, trigger, panelId, setOpen, children, back = false, route = false }) {
  const dialog = useRef(null);
  useLayoutEffect(() => {
    if (!dialog.current) return;
    const sheet = dialog.current;
    const button = trigger.current;
    if (sheet.showModal) sheet.showModal();
    else sheet.open = true;
    const dismiss = event => {
      if (event.type === 'keydown' && event.key !== 'Escape') return;
      event.preventDefault();
      setOpen(false);
    };
    window.addEventListener('kelani-data-back', dismiss);
    document.addEventListener('keydown', dismiss);
    return () => {
      window.removeEventListener('kelani-data-back', dismiss);
      document.removeEventListener('keydown', dismiss);
      sheet.close?.();
      button?.focus({ preventScroll: true });
    };
  }, [setOpen, trigger]);
  return createPortal(
    <dialog ref={dialog} id={panelId} className={route ? "focus-sheet route-sheet" : "focus-sheet"} aria-labelledby={panelId + '-heading'}
      onCancel={() => setOpen(false)}
      onClick={event => {
        if (event.target !== event.currentTarget) return;
        const rect = event.currentTarget.getBoundingClientRect();
        if (event.clientY < rect.top || event.clientY > rect.bottom || event.clientX < rect.left || event.clientX > rect.right) setOpen(false);
      }}>
      <SheetHeader action={action} back={back} heading="h2" headingId={panelId + '-heading'} title={title}
        closeLabel={closeLabel} onClose={() => setOpen(false)} />
      <div className="focus-content">
        {children}
      </div>
    </dialog>, document.body);
}
