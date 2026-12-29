/** Homepage sections with their own address, such as prasiddha.design/about. */
export const SECTIONS = ['about', 'works', 'contact'];
export const isHomePath = (path: string) => path === '/' || SECTIONS.includes(path.replace(/^\/|\/$/g, ''));

/** Only lets through link types that are safe to put on a page. */
export const safeUrl = (url?: string) => {
  const u = (url ?? '').trim();
  return /^(https?:|mailto:|tel:|\/(?!\/)|#)/i.test(u) ? u : '';
};

/** Turns a YouTube or Vimeo address into its embed address; other links return ''. */
export const embedUrl = (url: string) => {
  const yt = url.match(/(?:youtube\.com\/(?:watch\?(?:.*&)?v=|shorts\/|embed\/)|youtu\.be\/)([\w-]{11})/);
  if (yt) return `https://www.youtube-nocookie.com/embed/${yt[1]}`;
  const vimeo = url.match(/vimeo\.com\/(?:video\/)?(\d+)/);
  return vimeo ? `https://player.vimeo.com/video/${vimeo[1]}` : '';
};
