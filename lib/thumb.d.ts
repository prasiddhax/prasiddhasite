export type Template = 'flower' | 'garden' | 'weave' | 'letter' | 'poster' | 'interface';
export interface Thumb { mode: 'auto' | 'photo' | 'own'; template: Template | ''; seed: number; words: string; photo: string; url: string }
export interface ThumbItem { title: string; category: string; year: string; value: string }
export const TEMPLATES: [Template, string][];
export function readThumb(value?: string): Thumb;
export function writeThumb(t: Partial<Thumb>): string;
export function templateFor(item: ThumbItem): Template;
export function pinThumb(item: ThumbItem): string;
export function pictureOf(value?: string): string;
export function drawThumb(item: ThumbItem, options?: { share?: boolean; wide?: boolean; photo?: string }): string;
