import { AIRPORTS } from '@aircourier/core';

export const airport = (code: string) => AIRPORTS[code as keyof typeof AIRPORTS]?.city ?? code;
export const dateLabel = (iso: string) =>
  new Date(`${iso}T12:00:00Z`).toLocaleDateString('en-US', { day: 'numeric', month: 'short', timeZone: 'UTC' });
export const stars = (sum: number, count: number) => (count < 3 ? `New${count ? ` · ${count} reviews` : ''}` : `★ ${(sum / count).toFixed(1)} · ${count}`);
