import React from 'react';
import { Link, useParams } from 'react-router-dom';
import { useContent, usePageTitle } from '../lib/content';
import { reveal } from '../lib/reveal';
import { Project } from '../types';
import { Blocks } from './Blocks';
import NotFound from './NotFound';
import { PixelFlowerRenderer } from './PixelFlowerRenderer';

export const ProjectBody: React.FC<{ project: Project }> = ({ project }) => (
  <>
    <header className="mb-12 md:mb-20">
      <div ref={reveal} className="flex items-center gap-4 mb-5">
        {project.flower_type && <PixelFlowerRenderer flowerType={project.flower_type} className="w-10 h-10 animate-float" />}
        <span className="label text-accent">{[project.category, project.year].filter(Boolean).join(' • ')}</span>
      </div>
      <h1 ref={reveal} className="font-serif-italic text-[clamp(2.75rem,13vw,9rem)] leading-[0.95] tracking-tighter mb-8 md:mb-12 break-words">{project.title}</h1>
      <div ref={reveal} className="grid grid-cols-1 md:grid-cols-12 gap-8 md:gap-12 border-t border-line pt-8 md:pt-12">
        <p className="md:col-span-7 text-base md:text-xl leading-relaxed opacity-95 whitespace-pre-line">{project.intro}</p>
        <dl className="md:col-span-5 grid grid-cols-1 sm:grid-cols-2 gap-5 text-sm">
          {project.role && <div><dt className="label text-accent mb-2">Role</dt><dd>{project.role}</dd></div>}
          {project.tech && <div><dt className="label text-accent mb-2">Tech</dt><dd>{project.tech}</dd></div>}
        </dl>
      </div>
    </header>
    <Blocks blocks={project.content} variant="project" />
  </>
);

const ProjectView: React.FC = () => {
  const { projects } = useContent();
  const { slug } = useParams();
  const i = projects.findIndex((p) => p.slug === slug);
  const project = projects[i];
  usePageTitle(project?.title ?? 'Project not found');
  if (!project) return <NotFound what="Project" to="/works" back="Back to works" />;
  const next = projects[(i + 1) % projects.length];
  const prev = projects[(i - 1 + projects.length) % projects.length];

  return (
    <main className="relative z-10 px-5 md:px-12 pt-24 md:pt-32 pb-16 max-w-7xl mx-auto">
      <Link to="/works" className="label inline-flex items-center gap-3 min-h-[44px] mb-6 md:mb-10 opacity-90 hover:text-accent">← Back to works</Link>
      <ProjectBody project={project} />
      {projects.length > 1 && (
        <nav className="border-t border-line pt-8 md:pt-16 mt-16 md:mt-28 grid grid-cols-1 sm:grid-cols-2 gap-8" aria-label="More projects">
          <Link to={`/project/${prev.slug}`} ref={reveal} className="group min-w-0"><span className="label opacity-70 block mb-2">Previous project</span>
            <span className="font-serif-italic text-3xl md:text-5xl group-hover:text-accent">{prev.title}</span></Link>
          <Link to={`/project/${next.slug}`} ref={reveal} className="group min-w-0 sm:text-right"><span className="label opacity-70 block mb-2">Next project</span>
            <span className="font-serif-italic text-3xl md:text-5xl group-hover:text-accent">{next.title}</span></Link>
        </nav>
      )}
    </main>
  );
};

export default ProjectView;
