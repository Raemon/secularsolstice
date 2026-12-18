import { useCallback, useEffect, useRef, useState } from 'react';
import { useCloseOnOutsideClick } from './useCloseOnOutsideClick';

const ARROW_STEPS: Record<string, number> = { ArrowDown: 1, ArrowUp: -1 };

const itemsIn = (root: HTMLElement | null) => Array.from(root?.querySelectorAll<HTMLElement>('[role^="menuitem"]') ?? []);

const focusCheckedOrFirst = (root: HTMLElement | null) => {
  const items = itemsIn(root);
  const checked = items.find(item => item.getAttribute('aria-checked') === 'true');
  (checked ?? items[0])?.focus({ preventScroll: true });
};

const focusNeighbour = (root: HTMLElement | null, step: number) => {
  const items = itemsIn(root);
  const focused = items.indexOf(document.activeElement as HTMLElement);
  const from = focused < 0 && step < 0 ? 0 : focused; // nothing focused: Up wraps to the last item
  items[(from + step + items.length) % items.length]?.focus();
};

const focusTrigger = (root: HTMLElement | null) => root?.querySelector<HTMLElement>('[aria-haspopup="menu"]')?.focus();

// A trigger button (aria-haspopup="menu") and its MenuPanel, both inside the element given rootRef.
export const useMenu = () => {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);

  const dismiss = useCallback(() => setOpen(false), []);
  useCloseOnOutsideClick(open, rootRef, dismiss);

  useEffect(() => {
    if (open) focusCheckedOrFirst(rootRef.current);
  }, [open]);

  // Else Tab resumes from the removed item, not from the trigger.
  const close = () => {
    setOpen(false);
    focusTrigger(rootRef.current);
  };

  const onClosedKeyDown = (e: React.KeyboardEvent) => {
    if (!ARROW_STEPS[e.key]) return;
    e.preventDefault();
    setOpen(true);
  };

  const onOpenKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Escape') e.preventDefault(); // tells page-level Escape shortcuts this one is taken
    if (e.key === 'Escape' || e.key === 'Tab') return close();
    const step = ARROW_STEPS[e.key];
    if (!step) return;
    e.preventDefault();
    focusNeighbour(rootRef.current, step);
  };

  return { open, rootRef, close, toggle: () => setOpen(current => !current), onKeyDown: open ? onOpenKeyDown : onClosedKeyDown };
};
