import { clsx } from 'clsx';
import type { JSX } from 'preact';
import { Tooltip } from '../../shared/ui/Tooltip.view';
import type { ShellModel } from '../hooks/useShell.hook';

interface NavRailProps {
  shell: ShellModel;
}

type NavItem = ShellModel['data']['nav']['main'][number];

const RailButton = ({ item }: { item: NavItem }): JSX.Element => (
  <Tooltip label={item.label}>
    <button
      aria-current={item.isActive ? 'page' : undefined}
      aria-label={item.label}
      class={clsx(
        'focus-ring relative flex h-10 w-10 items-center justify-center rounded-lg transition-colors duration-fast',
        item.isActive ? 'bg-accent-soft text-accent' : 'text-ink-2 hover:bg-canvas-3 hover:text-ink'
      )}
      onClick={item.onSelect}
      type='button'
    >
      <item.icon aria-hidden='true' size={20} stroke={1.6} />
      {item.badge === null ? null : (
        <span class='absolute top-0.5 right-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-accent px-1 font-mono text-[10px] text-on-accent tabular-nums'>
          {item.badge}
        </span>
      )}
    </button>
  </Tooltip>
);

export const NavRail = ({ shell }: NavRailProps): JSX.Element => (
  <nav
    aria-label='Primary'
    class='flex w-14 shrink-0 flex-col items-center justify-between border-line border-r bg-canvas-2/50 py-3'
  >
    <div class='flex flex-col items-center gap-1'>
      {shell.data.nav.main.map((item) => (
        <RailButton item={item} key={item.path} />
      ))}
    </div>
    <div class='flex flex-col items-center gap-1'>
      {shell.data.nav.footer.map((item) => (
        <RailButton item={item} key={item.path} />
      ))}
    </div>
  </nav>
);
