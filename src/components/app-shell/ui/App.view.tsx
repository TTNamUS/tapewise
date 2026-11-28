import type { JSX } from 'preact';
import { AppRoutes } from '../../../routes/AppRoutes';
import { CommandPaletteContainer } from '../../command-palette/containers/CommandPalette.container';
import { RouteBoundaryContainer } from '../containers/RouteBoundary.container';
import type { ShellModel } from '../hooks/useShell.hook';
import { AppToasts } from './AppToasts.view';
import { NavRail } from './NavRail.view';
import { TopBar } from './TopBar.view';

interface AppViewProps {
  shell: ShellModel;
}

export const AppView = ({ shell }: AppViewProps): JSX.Element => (
  <main class='app-root flex h-screen flex-col overflow-hidden bg-canvas text-ink'>
    <TopBar shell={shell} />
    <div class='flex min-h-0 flex-1'>
      <NavRail shell={shell} />
      <section class='scroll-pane min-w-0 flex-1'>
        <RouteBoundaryContainer>
          <AppRoutes />
        </RouteBoundaryContainer>
      </section>
    </div>
    <AppToasts shell={shell} />
    <CommandPaletteContainer />
  </main>
);
