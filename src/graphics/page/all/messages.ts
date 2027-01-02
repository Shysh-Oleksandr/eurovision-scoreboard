import type { FillEntry } from '../../templates/countryParts';
import { knownStatuses } from '../../templates/own/participation';
import type { NewsMessage, OwnFacts } from '../../templates/own/types';

import type { AllChoices } from './rows';

/** A country's news for all: one message, or by what's known of each. */
export type MessageMode = 'auto' | NewsMessage;

export const MESSAGES: readonly NewsMessage[] = ['in', 'back', 'debut', 'out'];

/** Back, or here for the first time, in a real edition; else confirmed. */
export function knownMessages(
  facts: Pick<OwnFacts, 'edition' | 'groups'>,
): (code: string) => NewsMessage {
  const { statuses } = knownStatuses(facts);

  return (code) =>
    statuses[code] === 'new'
      ? 'debut'
      : statuses[code] === 'back'
      ? 'back'
      : 'in';
}

/** What it opens with: the form's, when the fan chose one there. */
export const openingMode = (
  isEdition: boolean,
  inForm: NewsMessage,
): MessageMode => (inForm !== 'in' ? inForm : isEdition ? 'auto' : 'in');

export const messageOf = (
  { messages }: Pick<AllChoices, 'messages'>,
  mode: MessageMode,
  known: (code: string) => NewsMessage,
  code: string,
): NewsMessage => messages[code] ?? (mode === 'auto' ? known(code) : mode);

/** A row's own message; the one it would have anyway isn't its own. */
export function setRowMessage(
  choices: AllChoices,
  mode: MessageMode,
  known: (code: string) => NewsMessage,
  code: string,
  message: NewsMessage,
): AllChoices {
  const messages = { ...choices.messages };

  if (message === messageOf({ messages: {} }, mode, known, code)) {
    delete messages[code];
  } else {
    messages[code] = message;
  }

  return { ...choices, messages };
}

/** Beyond this many they're counted, not named. */
const MOST_NAMES = 3;

export interface MessageGroup {
  message: NewsMessage;
  count: number;
  /** Empty when there are too many to name. */
  names: string[];
}

/** Who says something else than Confirmed, by message. */
export function differing(
  entries: readonly FillEntry[],
  of: (code: string) => NewsMessage,
): MessageGroup[] {
  return (['debut', 'back', 'out'] as const).flatMap((message) => {
    const who = entries.filter((e) => of(e.code) === message);

    return who.length
      ? [
          {
            message,
            count: who.length,
            names: who.length <= MOST_NAMES ? who.map((e) => e.name) : [],
          },
        ]
      : [];
  });
}
