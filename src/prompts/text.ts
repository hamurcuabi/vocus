/** Small helpers for putting user and store text into prompts. */

/** Cuts a long text and marks the cut, so one review or page cannot fill the prompt. */
export const clip = (text: string, max: number) => (text.length > max ? `${text.slice(0, max)}…` : text);

/** Puts a text on one line, so one item stays on one line of a list. */
export const oneLine = (text: string) => text.replace(/\s+/g, ' ').trim();
