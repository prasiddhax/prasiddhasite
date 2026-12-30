import React from 'react';
import { Link, useParams } from 'react-router-dom';
import { formatDate, useContent, usePageTitle } from '../lib/content';
import { safeUrl } from '../lib/links';
import { reveal, wipe } from '../lib/reveal';
import { pictureOf } from '../lib/thumb.js';
import { Post } from '../types';
import { Blocks } from './Blocks';
import NotFound from './NotFound';
import PrevNext from './PrevNext';

export const ArticleBody: React.FC<{ post: Post }> = ({ post }) => (
  <>
    <header className="mb-9 md:mb-16">
      <div ref={reveal} className="flex flex-wrap items-center gap-x-4 gap-y-2 mb-5 text-xs font-bold tracking-wider uppercase">
        {post.category && <span className="bg-ink/10 px-2 py-1">{post.category}</span>}
        <span className="opacity-80">{formatDate(post.published_at)}</span>
        {post.author_name && <span className="opacity-80">By {post.author_name}</span>}
      </div>
      <h1 ref={reveal} className="font-serif-italic text-[clamp(2.25rem,10vw,4.5rem)] leading-[1.08] break-words">{post.title}</h1>
      {safeUrl(pictureOf(post.cover_url)) && <img ref={wipe} src={safeUrl(pictureOf(post.cover_url))} alt="" className="w-full h-auto border border-line mt-8 md:mt-12" />}
    </header>
    <Blocks blocks={post.blocks} variant="post" />
  </>
);

const ArticleView: React.FC = () => {
  const { slug } = useParams();
  const { posts } = useContent();
  const post = posts.find((p) => p.slug === slug);
  usePageTitle(post?.title ?? 'Article not found');
  if (!post) return <NotFound what="Article" to="/archive" back="Back to archive" />;
  return (
    <main className="relative z-10 pt-24 md:pt-32 pb-20 md:pb-40 px-5 md:px-12 max-w-4xl mx-auto">
      <Link to="/archive" className="label inline-flex items-center gap-3 min-h-[44px] mb-6 md:mb-10 opacity-90 hover:text-accent">← Back to archive</Link>
      <ArticleBody post={post} />
      <PrevNext items={posts} slug={post.slug} base="/archive" what="article" />
    </main>
  );
};

export default ArticleView;
