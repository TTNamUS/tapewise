import { useSignal } from '@preact/signals';
import { useEffect, useRef } from 'preact/hooks';
import {
  deleteExtraSummary,
  generateExtraSummary,
  listExtraSummaries
} from '../../../services/desktop/recording-content.service';
import type { ExtraSummary, SummaryTemplateInfo } from '../../../types/desktop';
import { parseMarkdown } from '../../../utils/markdown';
import { errorMessage } from '../../app-shell/hooks/appRuntime.helpers';
import type { MenuItem } from '../../shared/ui/Menu.view';
import type { TabItem } from '../../shared/ui/Tabs.view';

export const MAIN_SUMMARY_KEY = 'main';

export const useExtraSummaries = (
  recordingId: string | null,
  templates: SummaryTemplateInfo[],
  aiConfigured: boolean,
  announce: (ok: boolean, text: string) => void
) => {
  const items = useSignal<ExtraSummary[]>([]);
  const active = useSignal(MAIN_SUMMARY_KEY);
  const generating = useSignal<string | null>(null);
  const error = useSignal<string | null>(null);
  const latestId = useRef(recordingId);

  latestId.current = recordingId;

  useEffect(() => {
    items.value = [];
    active.value = MAIN_SUMMARY_KEY;
    generating.value = null;
    error.value = null;

    if (recordingId === null) {
      return undefined;
    }

    let cancelled = false;

    listExtraSummaries(recordingId)
      .then((loaded) => {
        if (!cancelled) {
          items.value = loaded;
        }
      })
      .catch(() => {
        if (!cancelled) {
          items.value = [];
        }
      });

    return () => {
      cancelled = true;
    };
  }, [recordingId]);

  const generate = async (templateId: string) => {
    const target = recordingId;

    if (target === null || generating.value !== null) {
      return;
    }

    generating.value = templateId;
    error.value = null;

    try {
      const next = await generateExtraSummary(target, templateId);

      if (latestId.current === target) {
        items.value = next;
        active.value = templateId;
      }
    } catch (failure) {
      if (latestId.current === target) {
        error.value = errorMessage(failure, 'Unable to write the summary');
      }
    } finally {
      if (latestId.current === target) {
        generating.value = null;
      }
    }
  };

  const remove = async (templateId: string) => {
    if (recordingId === null) {
      return;
    }

    try {
      items.value = await deleteExtraSummary(recordingId, templateId);
      active.value = MAIN_SUMMARY_KEY;
    } catch (failure) {
      error.value = errorMessage(failure, 'Unable to delete the summary');
    }
  };

  const copy = async (markdown: string) => {
    try {
      await navigator.clipboard.writeText(markdown);
      announce(true, 'Summary copied');
    } catch (failure) {
      announce(false, errorMessage(failure, 'Unable to copy summary'));
    }
  };

  const activeItem = items.value.find((item) => item.templateId === active.value) ?? null;
  const activeKey = activeItem === null ? MAIN_SUMMARY_KEY : active.value;
  const generatingName =
    templates.find((template) => template.id === generating.value)?.name ?? generating.value;
  const tabs: TabItem[] = [
    { value: MAIN_SUMMARY_KEY, label: 'Summary' },
    ...items.value.map((item) => ({ value: item.templateId, label: item.templateName }))
  ];
  const addItems: MenuItem[] = templates.map((template) => ({
    label: items.value.some((item) => item.templateId === template.id)
      ? `${template.name} (rewrite)`
      : template.name,
    disabled: generating.value !== null || !aiConfigured,
    onSelect: () => {
      void generate(template.id);
    }
  }));

  return {
    data: {
      available: aiConfigured && templates.length > 0,
      isMain: activeItem === null,
      tabs,
      activeKey,
      activeName: activeItem?.templateName ?? '',
      activeBlocks: activeItem === null ? null : parseMarkdown(activeItem.markdown),
      addItems,
      generatingName: generating.value === null ? null : generatingName,
      error: error.value
    },
    actions: {
      onSelect: (key: string) => {
        active.value = key;
      },
      onRewrite: () => {
        if (activeItem !== null) {
          void generate(activeItem.templateId);
        }
      },
      onDelete: () => {
        if (activeItem !== null) {
          void remove(activeItem.templateId);
        }
      },
      onCopy: () => {
        if (activeItem !== null) {
          void copy(activeItem.markdown);
        }
      }
    }
  };
};
