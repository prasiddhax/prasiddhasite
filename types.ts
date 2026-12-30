export type Aspect = 'auto' | '16/9' | '1/1' | '4/3' | '3/4' | '21/9';

export interface ImageBlock {
  src: string;
  alt?: string;
  caption?: string;
  aspect?: Aspect;
}

/** Everything an article or a project page can be built from. */
export type Block =
  | { type: 'paragraph'; text: string }
  | { type: 'heading'; level: 2 | 3; text: string }
  | { type: 'quote'; text: string; author?: string }
  | { type: 'image'; image: ImageBlock; width?: 'full' | 'half' }
  | { type: 'image-pair'; images: ImageBlock[] }
  | { type: 'text-image'; text: string; image: ImageBlock; imagePosition: 'left' | 'right' }
  | { type: 'gallery'; images: ImageBlock[] }
  | { type: 'video'; url: string; label?: string }
  | { type: 'color-grid'; colors: string[] }
  | { type: 'pixel-art' }
  | { type: 'flower-showcase'; flowerType: string; color: string };

export interface Post {
  slug: string;
  title: string;
  description: string;
  category: string;
  author_name: string;
  cover_url: string;
  published_at: string | null;
  blocks: Block[];
}

export interface Project {
  slug: string;
  title: string;
  category: string;
  year: string;
  intro: string;
  role: string;
  tech: string;
  thumbnail: string;
  flower_type: string;
  offset_top: boolean;
  sort_order: number;
  content: Block[];
}

/** on: turned on by hand (until: last day). skip: turned off by hand until that day. dates: your own dates instead of the saved ones. */
export interface FestivalSettings { auto: boolean; on: string; until: string; skip: Record<string, string>; dates: Record<string, [from: string, to: string][]> }

export interface Settings {
  seo: { title: string; description: string };
  hero: { left: string; right: string; topLabel: string; bottomLabel: string };
  about: {
    photo: string; heading: string; body: string; coordinates: string; place: string;
    columns: { title: string; items: string }[];
  };
  journey: { heading: string; items: { year: string; title: string; link: string; description: string }[] };
  /** `show: false` hides the whole portfolio. */
  works: { show: boolean; heading: string; note: string };
  marquee: { phrases: string[] };
  contact: {
    heading: string; body: string; available: boolean; statusText: string;
    replyNote: string; email: string;
  };
  socials: { links: { label: string; short: string; url: string }[] };
  archive: { heading: string; left: string; right: string; newsletter: string; showNewsletter: boolean };
  footer: { name: string };
  cv: { show: boolean; jobTitle: string; phone: string; languages: string; showProjects: boolean };
  festivals: FestivalSettings;
  privacy: { updated: string; sections: { title: string; body: string }[] };
}
