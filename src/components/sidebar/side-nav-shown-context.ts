import { createContext } from 'react';

/** Whether the rail or sidebar is beside the current screen. Running timers then sit at its top instead of floating. */
export const SideNavShownContext = createContext(false);
