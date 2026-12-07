import clsx, { type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';

/** Merge class names; later Tailwind utilities override conflicting earlier ones. */
export const cn = (...v: ClassValue[]) => twMerge(clsx(v));
