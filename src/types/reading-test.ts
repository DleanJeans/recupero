/** One label the reading test saw at the top of an app's screen. */
export interface ReadingTestLabel {
  /** Android view id without its package ("conversation_contact_name"); empty in apps that have none. */
  id: string;
  cls: string;
  text: string | null;
  desc: string | null;
  top: number;
  left: number;
  heading: boolean;
  tap: boolean;
}

/** One screen of WhatsApp, Messenger, Claude or Claude Duet: its top bar, never its messages. */
export interface ReadingTestScreen {
  /** When it was seen. */
  t: number;
  /** Package name. */
  p: string;
  /** App version. */
  v: string;
  labels: ReadingTestLabel[];
  /** The hint of an empty message box, e.g. "Message #recupero". */
  box: string | null;
  /** Scrolling lists on the screen that were skipped. */
  lists: number;
}

export interface ReadingTestResult {
  /** When the test ends; 0 when it is off. */
  until: number;
  screens: ReadingTestScreen[];
}
