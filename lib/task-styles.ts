// Single source of truth for task status/priority labels and colours.

export const STATUS_LABELS: Record<string, string> = {
  TODO: 'To Do',
  IN_PROGRESS: 'In Progress',
  DONE: 'Done',
  REJECTED: 'Rejected',
  CANCELLED: 'Cancelled',
};

export const PRIORITY_LABELS: Record<string, string> = {
  LOW: 'Low',
  MEDIUM: 'Medium',
  HIGH: 'High',
  URGENT: 'Urgent',
};

export const STATUS_DOT: Record<string, string> = {
  TODO: 'bg-slate-400',
  IN_PROGRESS: 'bg-blue-500',
  DONE: 'bg-green-500',
  REJECTED: 'bg-red-500',
  CANCELLED: 'bg-gray-400',
};

export const PRIORITY_DOT: Record<string, string> = {
  LOW: 'bg-sky-500',
  MEDIUM: 'bg-amber-500',
  HIGH: 'bg-orange-500',
  URGENT: 'bg-red-500',
};

export const STATUS_BADGE: Record<string, string> = {
  TODO: 'bg-slate-400/10 text-slate-700 dark:text-slate-300',
  IN_PROGRESS: 'bg-blue-500/10 text-blue-700 dark:text-blue-400',
  DONE: 'bg-green-500/10 text-green-700 dark:text-green-400',
  REJECTED: 'bg-red-500/10 text-red-700 dark:text-red-400',
  CANCELLED: 'bg-gray-400/10 text-gray-600 dark:text-gray-400',
};

export const PRIORITY_BADGE: Record<string, string> = {
  LOW: 'bg-sky-500/10 text-sky-700 dark:text-sky-400',
  MEDIUM: 'bg-amber-500/10 text-amber-700 dark:text-amber-400',
  HIGH: 'bg-orange-500/10 text-orange-700 dark:text-orange-400',
  URGENT: 'bg-red-500/10 text-red-700 dark:text-red-400',
};

export const STATUS_HEX: Record<string, string> = {
  TODO: '#94a3b8',
  IN_PROGRESS: '#3b82f6',
  DONE: '#22c55e',
  REJECTED: '#ef4444',
  CANCELLED: '#9ca3af',
};

export const PRIORITY_HEX: Record<string, string> = {
  LOW: '#0ea5e9',
  MEDIUM: '#f59e0b',
  HIGH: '#f97316',
  URGENT: '#ef4444',
};
