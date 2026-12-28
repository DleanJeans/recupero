const IOS = process.env.EXPO_OS === 'ios';

/** What the phone's own settings call location while Recupero is closed. */
export const LOCATION_ALWAYS_LABEL = IOS ? 'Always' : 'Allow all the time';
/** The answer to pick when the phone asks for it. */
export const LOCATION_ALWAYS_ANSWER = IOS ? 'Change to Always Allow' : 'Allow all the time';
