import React from 'react';
import { Aspect, Block, ImageBlock } from '../types';
import { embedUrl, safeUrl } from '../lib/links';
import { reveal, wipe } from '../lib/reveal';
import { RichText } from './RichText';
import { PixelFlowerRenderer } from './PixelFlowerRenderer';
import { SunflowerPixelArt, ColorGridPixelArt } from './PixelArt';

const ASPECT: Record<Aspect, string> = {
  auto: '', '16/9': 'aspect-[16/9]', '1/1': 'aspect-square', '4/3': 'aspect-[4/3]', '3/4': 'aspect-[3/4]', '21/9': 'aspect-[21/9]',
};

const Figure: React.FC<{ image: ImageBlock; className?: string; ref?: React.Ref<HTMLElement> }> = ({ image, className = '', ref }) => {
  const aspect = image?.aspect ?? '16/9';
  if (!image?.src) return null;
  return (
    <figure ref={ref} className={`min-w-0 ${className}`}>
      <div className={`border border-line bg-card overflow-hidden ${ASPECT[aspect]}`}>
        <img src={safeUrl(image.src)} alt={image.alt || image.caption || ''} loading="lazy" decoding="async"
          className={`w-full ${aspect === 'auto' ? 'h-auto' : 'h-full object-cover'}`} />
      </div>
      {image.caption && <figcaption className="text-xs opacity-70 mt-3 leading-relaxed">{image.caption}</figcaption>}
    </figure>
  );
};

const VideoFrame: React.FC<{ url: string; label?: string }> = ({ url, label }) => {
  const embed = embedUrl(url ?? '');
  const frame = 'w-full aspect-video border border-line bg-card';
  if (embed) return <iframe src={embed} title={label || 'Video'} className={frame} loading="lazy" allowFullScreen allow="encrypted-media; picture-in-picture; fullscreen" />;
  if (safeUrl(url)) return <video src={safeUrl(url)} className={frame} controls playsInline preload="metadata" />;
  return (
    <div className={`${frame} relative flex items-center justify-center`}>
      <span className="absolute bottom-4 left-4 label opacity-60">{label}</span>
      <span className="w-12 h-12 border-2 border-accent rounded-full flex items-center justify-center opacity-80">
        <span className="border-y-[7px] border-y-transparent border-l-[10px] border-l-accent ml-1" />
      </span>
    </div>
  );
};

const Video: React.FC<{ url: string; label?: string; ref?: React.Ref<HTMLDivElement> }> = ({ ref, ...video }) => <div ref={ref}><VideoFrame {...video} /></div>;

/** Draws the body of an article ("post") or a project page ("project"). */
export const Blocks: React.FC<{ blocks: Block[]; variant: 'post' | 'project' }> = ({ blocks, variant }) => {
  const body = `leading-relaxed opacity-90 whitespace-pre-line break-words ${variant === 'post' ? 'text-base md:text-lg' : 'text-base md:text-xl max-w-3xl'}`;
  return (
    <div className={variant === 'post' ? 'space-y-7 md:space-y-10' : 'space-y-9 md:space-y-20'}>
      {(blocks ?? []).map((b, i) => {
        switch (b.type) {
          case 'paragraph':
            return <p key={i} ref={reveal} className={body}><RichText text={b.text} /></p>;
          case 'heading':
            return b.level === 3
              ? <h3 key={i} ref={reveal} className="font-serif-italic text-2xl md:text-3xl pt-2 break-words">{b.text}</h3>
              : <h2 key={i} ref={reveal} className="font-serif-italic text-3xl md:text-5xl pt-4 break-words">{b.text}</h2>;
          case 'quote':
            return (
              <blockquote key={i} ref={reveal} className="border-l-2 border-accent pl-5 md:pl-8 py-1">
                <p className="font-serif-italic text-2xl md:text-3xl leading-snug break-words">{b.text}</p>
                {b.author && <cite className="block mt-3 text-xs uppercase tracking-widest opacity-70 not-italic">— {b.author}</cite>}
              </blockquote>
            );
          case 'image':
            return <Figure key={i} ref={wipe} image={b.image} className={b.width === 'half' ? 'md:w-1/2' : ''} />;
          case 'image-pair':
            return <div key={i} ref={reveal} className="grid grid-cols-1 sm:grid-cols-2 gap-6 md:gap-12">{(b.images ?? []).map((im, j) => <Figure key={j} image={im} />)}</div>;
          case 'text-image':
            return (
              <div key={i} ref={reveal} className="grid grid-cols-1 md:grid-cols-2 gap-5 md:gap-12 items-center">
                <Figure image={b.image} className={b.imagePosition === 'right' ? 'md:order-2' : ''} />
                <p className={body}><RichText text={b.text} /></p>
              </div>
            );
          case 'gallery': {
            // One picture fills the page, two share it, three or more sit in columns.
            const images = (b.images ?? []).filter((im) => im?.src);
            if (images.length === 1) return <Figure key={i} ref={wipe} image={images[0]} />;
            return <div key={i} ref={reveal} className={`grid grid-cols-2 gap-3 md:gap-6 ${images.length > 2 ? 'md:grid-cols-3' : ''}`}>{images.map((im, j) => <Figure key={j} image={im} />)}</div>;
          }
          case 'video':
            return <Video key={i} ref={reveal} url={b.url} label={b.label} />;
          case 'color-grid':
            return <div key={i} ref={reveal} className="grid grid-cols-3 gap-3">{(b.colors ?? []).map((c, j) => <div key={j} className="aspect-square border border-line" style={{ backgroundColor: c }} />)}</div>;
          case 'pixel-art':
            return (
              <div key={i} ref={reveal} className="grid grid-cols-2 gap-3 md:gap-8">
                <div className="border border-line aspect-square bg-card flex items-center justify-center"><SunflowerPixelArt /></div>
                <div className="border border-line aspect-square bg-card flex items-center justify-center"><ColorGridPixelArt /></div>
              </div>
            );
          case 'flower-showcase':
            return (
              <div key={i} ref={reveal} className="border border-line aspect-[4/3] md:aspect-[16/9] flex items-center justify-center overflow-hidden" style={{ backgroundColor: b.color }}>
                <PixelFlowerRenderer flowerType={b.flowerType || 'yellow'} className="w-1/3 h-1/2 animate-float" />
              </div>
            );
          default:
            return null;
        }
      })}
    </div>
  );
};
