import { Colors } from '../../utils/colors';
import type { ContactTone } from '../../utils/people-utils';

/** How long since you were in touch, as a colour. */
export const CONTACT_TONE_COLORS: Record<ContactTone, string> = {
  fresh: Colors.type.desirable,
  ok: Colors.text.light,
  due: Colors.type.neutral,
  overdue: Colors.type.undesirable,
  never: Colors.text.faint,
};
