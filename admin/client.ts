import { createClient } from '@supabase/supabase-js';
import { SUPABASE_KEY, SUPABASE_URL, isConnected } from '../lib/content';

export type Role = 'admin' | 'editor' | 'author';
export interface Profile { id: string; email: string; name: string; role: Role; active: boolean; created_at: string }

// The password-reset link signs you in through the address; anything else in the address is ignored.
export const db = createClient(isConnected ? SUPABASE_URL : 'http://localhost', isConnected ? SUPABASE_KEY : 'none');

export const ROLE_INFO: Record<Role, { label: string; can: string }> = {
  admin: { label: 'Admin', can: 'Everything, including people, newsletter list and activity' },
  editor: { label: 'Editor', can: 'Publish articles and projects, edit website text, read messages' },
  author: { label: 'Author', can: 'Write their own articles and send them for review' },
};

/** Throws a readable error, otherwise returns the data. */
export async function run<T>(q: PromiseLike<{ data: T; error: { message: string; code?: string } | null }>): Promise<T> {
  const { data, error } = await q;
  if (!error) return data;
  if (error.code === '23505') throw new Error(/slug/.test(error.message) ? 'That web address is already used. Please choose another.' : 'That already exists.');
  if (error.code === '23514' && /slug/.test(error.message)) throw new Error('The web address can only use small letters, numbers and dashes.');
  if (error.code === '42501') throw new Error('Your role does not allow this.');
  if (/fetch/i.test(error.message)) throw new Error('No connection. Please check your internet and try again.');
  throw new Error(error.message);
}

export const slugify = (s: string) =>
  s.toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 80).replace(/-+$/, '');

export const when = (iso: string | null) => (iso ? new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit' }).format(new Date(iso)) : '');

/** Shrinks big photos in the browser so pages stay fast on phones. */
async function shrink(file: File): Promise<Blob> {
  if (!/^image\/(jpeg|png|webp)$/.test(file.type)) return file;
  const bmp = await createImageBitmap(file, { imageOrientation: 'from-image' });
  const scale = Math.min(1, 2200 / Math.max(bmp.width, bmp.height));
  const c = document.createElement('canvas');
  c.width = Math.round(bmp.width * scale); c.height = Math.round(bmp.height * scale);
  c.getContext('2d')!.drawImage(bmp, 0, 0, c.width, c.height);
  const out = await new Promise<Blob | null>((r) => c.toBlob(r, 'image/webp', 0.86));
  return out && out.type === 'image/webp' && out.size < file.size ? out : file;
}

const EXT: Record<string, string> = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp', 'image/gif': 'gif', 'application/pdf': 'pdf', 'video/mp4': 'mp4' };

export async function upload(file: File): Promise<string> {
  if (!EXT[file.type]) throw new Error('Please use a JPG, PNG, WebP, GIF, PDF or MP4 file.');
  const blob = await shrink(file);
  if (blob.size > 15 * 1024 * 1024) throw new Error('That file is over 15 MB. Please use a smaller one.');
  const name = `${Date.now()}-${slugify(file.name.replace(/\.[^.]+$/, '')) || 'file'}.${EXT[blob.type]}`;
  const { error } = await db.storage.from('media').upload(name, blob, { contentType: blob.type, cacheControl: '31536000' });
  if (error) throw new Error(error.message);
  return db.storage.from('media').getPublicUrl(name).data.publicUrl;
}
