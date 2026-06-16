import { format, formatDistanceToNow } from 'date-fns';

export function msToDate(epochMs: number): Date {
  return new Date(epochMs);
}

export function formatDateString(epochMs: number, formatStr: string = "PPP p"): string {
  if (!epochMs) return "Unknown Date";
  return format(msToDate(epochMs), formatStr);
}

export function relativeTime(epochMs: number): string {
  if (!epochMs) return "Unknown time";
  return formatDistanceToNow(msToDate(epochMs), { addSuffix: true });
}
