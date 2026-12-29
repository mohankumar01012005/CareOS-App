/** Buttons under a medicine reminder, so a dose is marked without looking for it in the app. */
export const GIVEN = 'given';
export const ADD_NOTE = 'note';

/** Which buttons a person gets. Android category names may not contain ":" or "-". */
export const CATEGORIES = { giveAndNote: 'medicine_give_note', give: 'medicine_give', routine: 'routine_done' } as const;
