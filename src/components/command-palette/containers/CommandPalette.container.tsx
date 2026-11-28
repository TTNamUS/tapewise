import type { JSX } from 'preact';
import { useCommandPalette } from '../hooks/useCommandPalette.hook';
import { CommandPaletteView } from '../ui/CommandPalette.view';

export const CommandPaletteContainer = (): JSX.Element => (
  <CommandPaletteView palette={useCommandPalette()} />
);
