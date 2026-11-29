/** Readable message for a thrown value, with a fallback for non-Error values. */
export const errorMessage = (error: unknown, fallback: string) => (error instanceof Error && error.message ? error.message : fallback);
