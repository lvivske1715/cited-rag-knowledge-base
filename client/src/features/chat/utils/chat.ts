import type { AssistantInfo, OrganizationIndustry } from '@/api';

export const SUGGESTED_QUESTIONS: Record<OrganizationIndustry, string[]> = {
  healthcare: [
    'What is in the sepsis hour-1 bundle?',
    'When must hands be washed with soap instead of alcohol rub?',
    'How is apixaban dosed for atrial fibrillation?',
    'How do we reverse warfarin before urgent surgery?',
  ],
  legal: [
    'How long does a client have to pay an invoice under the MSA?',
    'How quickly must custodians acknowledge a litigation hold?',
    'When can either party terminate the master services agreement?',
    'Can client data be pasted into AI tools?',
  ],
  other: [
    'What are the key deadlines in our policies?',
    'Who is responsible for approving exceptions?',
    'What has to be documented, and where?',
  ],
};

export function describeModel(model: string) {
  if (!model.startsWith('claude-')) {
    return model;
  }

  const parts = model.split('-');
  const name = parts.filter((part) => !/^\d+$/.test(part));
  const version = parts.filter((part) => /^\d+$/.test(part)).join('.');

  return [...name.map((part) => part.charAt(0).toUpperCase() + part.slice(1)), version]
    .filter(Boolean)
    .join(' ');
}

export function describeAssistant(assistant: AssistantInfo | undefined) {
  if (!assistant) {
    return null;
  }

  return assistant.provider === 'extractive'
    ? 'Extractive mode: quotes the best-matching passages. Set ANTHROPIC_API_KEY for written answers.'
    : `Answers by ${describeModel(assistant.model)}, only from your library. Every citation is checked.`;
}

export function truncate(text: string, max: number) {
  return text.length > max ? `${text.slice(0, max - 1).trimEnd()}…` : text;
}
