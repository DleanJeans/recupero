interface SlideCloseState {
  actionType: string;
  focused: boolean;
  /** The close slide has started. */
  leaving: boolean;
  /** The close slide has finished and is closing the page. */
  slidAway: boolean;
}

/**
 * What a sliding page does when it is about to be removed: slide away first, ignore another "back" while sliding (a
 * double tap used to close the screen underneath too), or let it through.
 */
export function getSlideCloseStep({ actionType, focused, leaving, slidAway }: SlideCloseState) {
  if (slidAway) return 'pass' as const;
  if (leaving) return actionType === 'GO_BACK' || actionType === 'POP' ? ('ignore' as const) : ('pass' as const);
  // Taken out from under another screen (the sidebar opened a fresh copy): nothing to animate
  return focused ? ('slide' as const) : ('pass' as const);
}
