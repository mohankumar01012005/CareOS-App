let at = 0;

/** The landing page just filled the screen with the panel's colour: the page opened next starts like that. */
export const startCovered = (now = Date.now()) => {
  at = now;
};

/** Only the page that opens right after it, not a later one (log in ↔ create account). */
export const startsCovered = (now = Date.now()) => now - at < 1200;
