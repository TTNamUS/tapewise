import { Menu as BaseMenu } from '@base-ui/react/menu';
import { IconDots, IconDownload } from '@tabler/icons-react';
import { clsx } from 'clsx';
import type { JSX } from 'preact';

export interface MenuItem {
  danger?: boolean;
  disabled?: boolean;
  label: string;
  onSelect: () => void;
}

interface MenuProps {
  ariaLabel: string;
  class?: string;
  items: MenuItem[];
  /** Icon of the labelled trigger (download by default). */
  icon?: JSX.Element;
  /** Renders a labelled button trigger instead of the dots icon. */
  label?: string;
  restoreFocus?: boolean;
}

export const Menu = ({
  ariaLabel,
  class: classProp,
  icon,
  items,
  label,
  restoreFocus = true
}: MenuProps): JSX.Element => (
  <BaseMenu.Root>
    <BaseMenu.Trigger
      aria-label={ariaLabel}
      class={clsx(
        'focus-ring inline-flex items-center justify-center gap-1.5 rounded-md text-ink-2 transition-colors duration-fast hover:bg-canvas-3 hover:text-ink',
        label === undefined ? 'h-7 w-7' : 'h-8 border border-line px-3 text-sm',
        classProp
      )}
    >
      {label === undefined ? (
        <IconDots aria-hidden='true' size={16} stroke={1.75} />
      ) : (
        <>
          {icon ?? <IconDownload aria-hidden='true' size={15} stroke={1.75} />}
          {label}
        </>
      )}
    </BaseMenu.Trigger>
    <BaseMenu.Portal>
      <BaseMenu.Positioner
        align='end'
        class='z-50 outline-none'
        collisionPadding={8}
        sideOffset={4}
      >
        <BaseMenu.Popup
          finalFocus={restoreFocus}
          class='max-h-(--available-height) min-w-44 max-w-80 overflow-y-auto overscroll-contain rounded-lg border border-line bg-canvas p-1 shadow-float outline-none'
        >
          {items.map((item) => (
            <BaseMenu.Item
              class={clsx(
                'flex cursor-pointer items-center rounded-md px-3 py-2 text-sm outline-none data-highlighted:bg-canvas-3 data-disabled:cursor-not-allowed data-disabled:opacity-50',
                item.danger ? 'text-rec' : 'text-ink'
              )}
              disabled={item.disabled}
              key={item.label}
              onClick={item.onSelect}
            >
              {item.label}
            </BaseMenu.Item>
          ))}
        </BaseMenu.Popup>
      </BaseMenu.Positioner>
    </BaseMenu.Portal>
  </BaseMenu.Root>
);
