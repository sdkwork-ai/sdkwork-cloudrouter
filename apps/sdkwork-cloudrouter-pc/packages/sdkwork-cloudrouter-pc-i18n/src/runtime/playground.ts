import { playgroundAssetsMessages } from '../resources/playground/assets.ts';
import { playgroundChatMessages } from '../resources/playground/chat.ts';
import { playgroundCoreMessages } from '../resources/playground/core.ts';
import { playgroundFiltersMessages } from '../resources/playground/filters.ts';
import { playgroundGenerationMessages } from '../resources/playground/generation.ts';
import { playgroundInputMessages } from '../resources/playground/input.ts';
import { playgroundModalitiesMessages } from '../resources/playground/modalities.ts';
import { playgroundPreviewMessages } from '../resources/playground/preview.ts';

/** Playground host copy; loaded only when the playground route opens. */
export const playgroundI18nBundles = [
  playgroundAssetsMessages,
  playgroundChatMessages,
  playgroundCoreMessages,
  playgroundFiltersMessages,
  playgroundGenerationMessages,
  playgroundInputMessages,
  playgroundModalitiesMessages,
  playgroundPreviewMessages,
] as const;
