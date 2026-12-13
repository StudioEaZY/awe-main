import type { WindowChromeMode } from '@awe/dom';

export const shellState = $state<{ windowChrome: WindowChromeMode }>({
  windowChrome: 'embedded',
});
