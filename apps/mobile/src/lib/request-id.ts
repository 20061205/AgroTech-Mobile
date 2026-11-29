/** Client mutation ID used by the API to de-duplicate retried writes. */
export const requestId = () => String(Date.now()) + '-' + Math.random().toString(36).slice(2, 10);
