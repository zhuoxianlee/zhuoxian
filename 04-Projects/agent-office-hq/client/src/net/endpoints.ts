const host = () => import.meta.env.VITE_HOOK_HOST ?? (typeof location !== 'undefined' && location.hostname ? location.hostname : 'localhost');
export const HOOK_PORT = Number(import.meta.env.VITE_HOOK_PORT ?? 4310);
export const apiBase = () => `http://${host()}:${HOOK_PORT}`;
export const wsUrl = () => `ws://${host()}:${HOOK_PORT}`;
