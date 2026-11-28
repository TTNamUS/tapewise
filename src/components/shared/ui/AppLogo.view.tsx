import { clsx } from 'clsx';
import type { JSX } from 'preact';

interface AppLogoProps {
  class?: string;
}

const BARS = [
  { x: 2.5, height: 5 },
  { x: 5.5, height: 10 },
  { x: 8.5, height: 7 },
  { x: 11.5, height: 12 }
];

export const AppLogo = ({ class: classProp }: AppLogoProps): JSX.Element => (
  <div
    aria-label='Tapewise'
    class={clsx('flex shrink-0 items-center justify-center rounded-lg bg-accent', classProp)}
    role='img'
  >
    <svg aria-hidden='true' class='h-3/5 w-3/5 text-on-accent' fill='none' viewBox='0 0 16 16'>
      {BARS.map((bar) => (
        <line
          key={bar.x}
          stroke='currentColor'
          stroke-linecap='round'
          stroke-width='1.8'
          x1={bar.x}
          x2={bar.x}
          y1={8 - bar.height / 2}
          y2={8 + bar.height / 2}
        />
      ))}
    </svg>
  </div>
);
