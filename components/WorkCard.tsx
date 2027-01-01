import React from 'react';
import { Link } from 'react-router-dom';
import { Project } from '../types';
import { safeUrl } from '../lib/links';
import { reveal } from '../lib/reveal';
import { readThumb } from '../lib/thumb.js';
import { PixelFlowerRenderer } from './PixelFlowerRenderer';
import Thumb from './Thumb';

// On phones every card is the same tall shape, in a row you swipe (WorkList).
const CARD = 'max-sm:w-[78vw] max-sm:max-w-[340px] max-sm:shrink-0 max-sm:snap-start group border border-line hover:border-accent/50 transition-all duration-500 md:hover:-translate-y-2';

const WorkCard: React.FC<{ project: Project }> = ({ project }) => {
  const own = safeUrl(readThumb(project.thumbnail).url);
  const lower = project.offset_top ? 'lg:mt-12' : '';
  if (!own) return (
    <Link ref={reveal} to={`/project/${project.slug}`} className={`${CARD} block self-start overflow-hidden ${lower}`}>
      <Thumb item={{ ...project, value: project.thumbnail }} className="transition-transform duration-500 group-hover:scale-105" />
      <h3 className="sr-only">{project.title}</h3>
      <p className="sr-only">{[project.category, project.year].filter(Boolean).join(', ')}</p>
    </Link>
  );
  return (
    <Link ref={reveal} to={`/project/${project.slug}`} className={`${CARD} max-sm:aspect-[4/5] self-start sm:self-auto p-4 md:p-6 flex flex-col gap-4 md:gap-6 bg-card hover:bg-cardhover ${lower}`}>
      <div className="max-sm:flex-1 max-sm:min-h-0 sm:aspect-[4/5] relative overflow-hidden bg-tile">
        <img src={own} alt="" loading="lazy" className="absolute inset-0 w-full h-full object-cover transition-transform duration-500 group-hover:scale-105" />
        {project.flower_type && (
          <div className="absolute inset-0 bg-[var(--veil)] flex items-center justify-center">
            <PixelFlowerRenderer flowerType={project.flower_type} className="w-20 h-20 md:w-24 md:h-24 drop-shadow-lg transition-transform duration-300 group-hover:scale-110 group-hover:rotate-6" />
          </div>
        )}
      </div>
      <div>
        <h3 className="font-serif-italic text-2xl md:text-3xl max-sm:line-clamp-2">{project.title}</h3>
        <p className="text-xs opacity-80 tracking-[0.15em] font-bold uppercase mt-2">{[project.category, project.year].filter(Boolean).join(' / ')}</p>
      </div>
    </Link>
  );
};

export default WorkCard;
