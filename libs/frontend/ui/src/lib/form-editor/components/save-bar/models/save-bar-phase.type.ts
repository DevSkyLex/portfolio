/**
 * Type SaveBarPhase
 *
 * @description
 * What the save bar shows: a new entry not saved yet, unsaved changes, a running save, or its success
 * for a moment.
 */
export type SaveBarPhase = 'new' | 'unsaved' | 'saving' | 'saved';
