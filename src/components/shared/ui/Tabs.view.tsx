import { Tabs as BaseTabs } from '@base-ui/react/tabs';
import { clsx } from 'clsx';
import type { JSX } from 'preact';

export interface TabItem {
  disabled?: boolean;
  label: string;
  title?: string;
  value: string;
}

interface TabsProps {
  class?: string;
  items: TabItem[];
  onValueChange: (value: string) => void;
  /** `line` is the underlined page tabs; `segment` is a compact switch for secondary choices. */
  variant?: 'line' | 'segment';
  value: string;
}

const LIST_CLASS = {
  line: 'inline-flex items-center gap-1',
  segment: 'inline-flex max-w-full flex-wrap items-center gap-0.5 rounded-md bg-canvas-3 p-0.5'
};

const TAB_CLASS = {
  line: 'h-9 border-transparent border-b-2 px-3 font-medium text-sm data-active:border-accent',
  segment:
    'h-6 max-w-56 truncate rounded-sm px-2.5 font-medium text-[12px] data-active:bg-canvas data-active:shadow-card'
};

export const Tabs = ({
  class: classProp,
  items,
  onValueChange,
  value,
  variant = 'line'
}: TabsProps): JSX.Element => (
  <BaseTabs.Root
    class='min-w-0 max-w-full'
    onValueChange={(next) => onValueChange(String(next))}
    value={value}
  >
    <BaseTabs.List class={clsx(LIST_CLASS[variant], classProp)}>
      {items.map((item) => (
        <BaseTabs.Tab
          class={clsx(
            'focus-ring text-ink-2 transition-colors duration-fast data-active:text-ink disabled:cursor-not-allowed disabled:opacity-50',
            TAB_CLASS[variant]
          )}
          disabled={item.disabled}
          key={item.value}
          title={item.title}
          value={item.value}
        >
          {item.label}
        </BaseTabs.Tab>
      ))}
    </BaseTabs.List>
  </BaseTabs.Root>
);
