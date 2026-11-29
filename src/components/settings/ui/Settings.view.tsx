import type { JSX } from 'preact';
import { Button } from '../../shared/ui/Button.view';
import { useSettingsContext } from '../context/SettingsContext';
import { SettingsAiSection } from './SettingsAiSection.view';
import { SettingsGeneralSection } from './SettingsGeneralSection.view';
import { SettingsNav } from './SettingsNav.view';
import { SettingsRecordingSection } from './SettingsRecordingSection.view';
import { SettingsSpeakersSection } from './SettingsSpeakersSection.view';
import { SettingsSystemSection } from './SettingsSystemSection.view';
import { SettingsTranscriptionSection } from './SettingsTranscriptionSection.view';

export const SettingsView = (): JSX.Element => {
  const { actions, data, status } = useSettingsContext();

  return (
    <div class='flex h-full min-h-0'>
      <aside class='flex w-[220px] shrink-0 flex-col gap-3 border-line border-r p-3'>
        <h1 class='px-3 pt-1 font-semibold text-[15px] tracking-tight'>Settings</h1>
        <SettingsNav items={data.nav} />
      </aside>

      <div class='scroll-pane min-w-0 flex-1'>
        <div class='mx-auto flex w-full max-w-2xl flex-col gap-6 px-8 pb-8'>
          <div class='sticky top-0 z-10 flex items-center justify-between gap-4 bg-canvas/90 py-4 backdrop-blur'>
            <p class='text-[13px] text-ink-2'>Everything stays on this computer.</p>
            <Button disabled={!status.canSave} onClick={actions.save} variant='primary'>
              Save settings
            </Button>
          </div>

          {data.validationErrors.length === 0 ? null : (
            <div class='flex flex-col gap-1 rounded-lg bg-amber-soft p-4 text-sm'>
              {data.validationErrors.map((error) => (
                <span key={error}>{error}</span>
              ))}
            </div>
          )}

          {data.section === 'general' ? <SettingsGeneralSection /> : null}
          {data.section === 'recording' ? <SettingsRecordingSection /> : null}
          {data.section === 'transcription' ? <SettingsTranscriptionSection /> : null}
          {data.section === 'speakers' ? <SettingsSpeakersSection /> : null}
          {data.section === 'ai' ? <SettingsAiSection /> : null}
          {data.section === 'system' ? <SettingsSystemSection /> : null}
        </div>
      </div>
    </div>
  );
};
