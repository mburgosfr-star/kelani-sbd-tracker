import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import SheetHeader from './SheetHeader';

test('only the top sheet handles Android back, Escape and its close button', () => {
  const parent = vi.fn();
  const child = vi.fn();
  const mounted = disabled => <>
    <div className="sheet-overlay" style={{ zIndex: 700 }}>
      <SheetHeader title="Child" closeLabel="Close child" onClose={child} disabled={disabled} />
    </div>
    <div className="sheet-overlay" style={{ zIndex: 650 }}>
      <SheetHeader title="Parent" closeLabel="Close parent" onClose={parent} />
    </div>
  </>;
  const view = render(mounted(true));
  const back = () => fireEvent(window, new Event('kelani-data-back', { cancelable: true }));
  expect(back()).toBe(false);
  fireEvent.keyDown(document, { key: 'Escape' });
  expect(child).not.toHaveBeenCalled();
  view.rerender(mounted(false));
  expect(back()).toBe(false);
  expect(child).toHaveBeenCalledTimes(1);
  fireEvent.keyDown(document, { key: 'Escape' });
  expect(child).toHaveBeenCalledTimes(2);
  fireEvent.click(screen.getByRole('button', { name: 'Close child' }));
  expect(child).toHaveBeenCalledTimes(3);
  expect(parent).not.toHaveBeenCalled();
  view.unmount();
  expect(back()).toBe(true);
});
