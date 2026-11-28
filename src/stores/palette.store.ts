import { type Signal, signal } from '@preact/signals';

interface PaletteStore {
  open: Signal<boolean>;
}

export const paletteStore: PaletteStore = {
  open: signal(false)
};
