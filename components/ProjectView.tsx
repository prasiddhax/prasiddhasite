import React from 'react';
import { Link, useParams } from 'react-router-dom';
import { useContent, usePageTitle } from '../lib/content';
import { reveal } from '../lib/reveal';
import { Project } from '../types';
import { Blocks } from './Blocks';
import NotFound from './NotFound';
import PrevNext from './PrevNext';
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
  const project = projects.find((p) => p.slug === slug);
  usePageTitle(project?.title ?? 'Project not found');
  if (!project) return projects.length ? <NotFound what="Project" to="/works" back="Back to works" /> : <NotFound what="Project" />;

  return (
    <main className="relative z-10 px-5 md:px-12 pt-24 md:pt-32 pb-16 max-w-7xl mx-auto">
      <Link to="/works" className="label inline-flex items-center gap-3 min-h-[44px] mb-6 md:mb-10 opacity-90 hover:text-accent">← Back to works</Link>
      <ProjectBody project={project} />
      <PrevNext items={projects} slug={project.slug} base="/project" what="project" />
    </main>
  );
};

export default ProjectView;
