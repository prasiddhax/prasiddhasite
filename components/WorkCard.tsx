import React from 'react';
import { Link } from 'react-router-dom';
import { Block, Project } from '../types';
import { safeUrl } from '../lib/links';
import { reveal } from '../lib/reveal';
import { PixelFlowerRenderer } from './PixelFlowerRenderer';

/** Uses the project's cover, or the first picture inside it if no cover is set. */
const coverOf = (p: Project) => {
  if (p.thumbnail) return p.thumbnail;
  for (const b of p.content as Block[]) {
    if (b.type === 'image' || b.type === 'text-image') return b.image?.src;
    if ((b.type === 'image-pair' || b.type === 'gallery') && b.images?.[0]) return b.images[0].src;
  }
  return '';
};

const WorkCard: React.FC<{ project: Project }> = ({ project }) => {
  const cover = safeUrl(coverOf(project));
  return (
    <Link ref={reveal} to={`/project/${project.slug}`}
      className={`group p-4 md:p-6 flex flex-col gap-4 md:gap-6 border border-line bg-card hover:bg-cardhover hover:border-accent/50 transition-all duration-500 md:hover:-translate-y-2 ${project.offset_top ? 'lg:mt-12' : ''}`}>
      <div className="aspect-[4/3] sm:aspect-[4/5] relative overflow-hidden bg-tile">
        {cover && <img src={cover} alt="" loading="lazy" className="absolute inset-0 w-full h-full object-cover transition-transform duration-500 group-hover:scale-105" />}
        {project.flower_type && (
          <div className="absolute inset-0 bg-[var(--veil)] flex items-center justify-center">
            <PixelFlowerRenderer flowerType={project.flower_type} className="w-20 h-20 md:w-24 md:h-24 drop-shadow-lg transition-transform duration-300 group-hover:scale-110 group-hover:rotate-6" />
          </div>
        )}
      </div>
      <div>
        <h3 className="font-serif-italic text-2xl md:text-3xl">{project.title}</h3>
        <p className="text-xs opacity-80 tracking-[0.15em] font-bold uppercase mt-2">{[project.category, project.year].filter(Boolean).join(' / ')}</p>
      </div>
    </Link>
  );
};

export default WorkCard;
