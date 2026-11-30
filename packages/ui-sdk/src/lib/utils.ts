import { clsx, type ClassValue } from 'clsx'
import { twMerge } from 'tailwind-merge'

/** 合并条件类名，后传入的同组 Tailwind 工具类优先。 */
export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}
