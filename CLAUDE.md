# Project rules

## Tooltips

Never use the HTML `title` attribute for tooltips. Always use the React `Tooltip` component (`app/components/Tooltip.tsx`), e.g. `<Tooltip content="Download" placement="bottom">…</Tooltip>`. For icon-only buttons, set `aria-label` for screen readers alongside the `Tooltip`.
