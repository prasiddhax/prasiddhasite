import React, { useRef, useState } from 'react';
import { Aspect, Block, ImageBlock } from '../types';
import { Area, FileField, RowTools, Select, Text, moved } from './ui';

const NAMES: Record<Block['type'], string> = {
  paragraph: 'Text', heading: 'Heading', image: 'Image', quote: 'Quote', 'image-pair': 'Two images', 'text-image': 'Text beside image',
  gallery: 'Gallery', video: 'Video', 'color-grid': 'Colour squares', 'flower-showcase': 'Pixel flower', 'pixel-art': 'Pixel art pair',
};
const img = (): ImageBlock => ({ src: '', alt: '', caption: '', aspect: 'auto' });
const make = (t: Block['type']): Block => {
  switch (t) {
    case 'paragraph': return { type: t, text: '' };
    case 'heading': return { type: t, level: 2, text: '' };
    case 'quote': return { type: t, text: '', author: '' };
    case 'image': return { type: t, image: img(), width: 'full' };
    case 'image-pair': return { type: t, images: [img(), img()] };
    case 'text-image': return { type: t, text: '', image: img(), imagePosition: 'left' };
    case 'gallery': return { type: t, images: [img()] };
    case 'video': return { type: t, url: '', label: '' };
    case 'color-grid': return { type: t, colors: ['#EF4444', '#FBBF24', '#22C55E'] };
    case 'flower-showcase': return { type: t, flowerType: 'yellow', color: '#0033AA' };
    case 'pixel-art': return { type: t };
  }
};
export const FLOWERS: [string, string][] = [['red', 'Red'], ['yellow', 'Yellow'], ['red-tall', 'Red, tall'], ['yellow-tall', 'Yellow, tall']];
const ASPECTS: [Aspect, string][] = [['auto', 'Original (no cropping)'], ['16/9', 'Wide 16:9'], ['4/3', '4:3'], ['1/1', 'Square'], ['3/4', 'Portrait 3:4'], ['21/9', 'Extra wide 21:9']];

const ImageFields: React.FC<{ image: ImageBlock; onChange: (i: ImageBlock) => void; label?: string }> = ({ image, onChange, label = 'Image' }) => (
  <div className="space-y-3">
    <FileField label={label} value={image.src} onChange={(src) => onChange({ ...image, src })} />
    <div className="grid sm:grid-cols-3 gap-3">
      <Text label="Caption" value={image.caption ?? ''} onChange={(caption) => onChange({ ...image, caption })} />
      <Text label="Description" value={image.alt ?? ''} onChange={(alt) => onChange({ ...image, alt })} hint="For screen readers and Google" />
      <Select label="Shape" value={image.aspect ?? '16/9'} onChange={(a) => onChange({ ...image, aspect: a as Aspect })} options={ASPECTS} />
    </div>
  </div>
);

const Fields: React.FC<{ b: Block; set: (b: Block) => void; split: (parts: string[]) => void }> = ({ b, set, split }) => {
  switch (b.type) {
    case 'paragraph':
      return <Area label="Text" value={b.text} rows={3} onChange={(text) => set({ ...b, text })} hint="**bold**, *italic*, [link text](https://…). Paste a whole article and each paragraph gets its own block."
        onPaste={(e) => {
          const parts = e.clipboardData.getData('text/plain').split(/\r?\n\s*\r?\n/).map((s) => s.trim()).filter(Boolean);
          if (!b.text.trim() && parts.length > 1) { e.preventDefault(); split(parts); }
        }} />;
    case 'heading':
      return <div className="grid sm:grid-cols-[1fr_160px] gap-3"><Text label="Heading" value={b.text} onChange={(text) => set({ ...b, text })} />
        <Select label="Size" value={String(b.level)} onChange={(v) => set({ ...b, level: Number(v) as 2 | 3 })} options={[['2', 'Large'], ['3', 'Small']]} /></div>;
    case 'quote':
      return <div className="space-y-3"><Area label="Quote" rows={2} value={b.text} onChange={(text) => set({ ...b, text })} /><Text label="Who said it" value={b.author ?? ''} onChange={(author) => set({ ...b, author })} /></div>;
    case 'image':
      return <div className="space-y-3"><ImageFields image={b.image} onChange={(image) => set({ ...b, image })} />
        <Select label="Width" value={b.width ?? 'full'} onChange={(w) => set({ ...b, width: w as 'full' | 'half' })} options={[['full', 'Full width'], ['half', 'Half width on computers']]} /></div>;
    case 'image-pair':
    case 'gallery':
      return (
        <div className="space-y-5">
          {b.images.map((im, i) => (
            <div key={i} className="border-l-2 border-neutral-200 pl-3">
              {b.type === 'gallery' && <div className="flex justify-end"><RowTools i={i} n={b.images.length} name={`image ${i + 1}`} move={(f, t) => set({ ...b, images: moved(b.images, f, t) })} remove={() => set({ ...b, images: b.images.filter((_, j) => j !== i) })} /></div>}
              <ImageFields label={`Image ${i + 1}`} image={im} onChange={(n) => set({ ...b, images: b.images.map((x, j) => (j === i ? n : x)) })} />
            </div>
          ))}
          {b.type === 'gallery' && <button type="button" className="a-btn" onClick={() => set({ ...b, images: [...b.images, { ...img(), aspect: '1/1' }] })}>Add image</button>}
        </div>
      );
    case 'text-image':
      return <div className="space-y-3"><Area label="Text" value={b.text} rows={3} onChange={(text) => set({ ...b, text })} /><ImageFields image={b.image} onChange={(image) => set({ ...b, image })} />
        <Select label="Image side on computers" value={b.imagePosition} onChange={(p) => set({ ...b, imagePosition: p as 'left' | 'right' })} options={[['left', 'Left'], ['right', 'Right']]} /></div>;
    case 'video':
      return <div className="space-y-3"><FileField kind="video" label="YouTube or Vimeo link, or an MP4" value={b.url} onChange={(url) => set({ ...b, url })} /><Text label="Label" value={b.label ?? ''} onChange={(label) => set({ ...b, label })} /></div>;
    case 'color-grid':
      return (
        <div className="flex flex-wrap gap-3">
          {b.colors.map((c, i) => (
            <div key={i} className="flex items-center gap-1"><input type="color" aria-label={`Colour ${i + 1}`} value={c} onChange={(e) => set({ ...b, colors: b.colors.map((x, j) => (j === i ? e.target.value : x)) })} className="w-11 h-11" />
              <button type="button" className="a-btn a-danger !px-3" aria-label={`Remove colour ${i + 1}`} onClick={() => set({ ...b, colors: b.colors.filter((_, j) => j !== i) })}>✕</button></div>
          ))}
          <button type="button" className="a-btn" onClick={() => set({ ...b, colors: [...b.colors, '#0044CC'] })}>Add colour</button>
        </div>
      );
    case 'flower-showcase':
      return <div className="grid sm:grid-cols-2 gap-3"><Select label="Flower" value={b.flowerType} onChange={(flowerType) => set({ ...b, flowerType })} options={FLOWERS} />
        <label className="text-sm font-medium">Background<input type="color" value={b.color} onChange={(e) => set({ ...b, color: e.target.value })} className="block w-full h-11 mt-1.5" /></label></div>;
    case 'pixel-art':
      return <p className="text-sm text-neutral-600">Shows the sunflower and colour grid side by side. Nothing to fill in.</p>;
  }
};

const AddBar: React.FC<{ onAdd: (t: Block['type']) => void }> = ({ onAdd }) => {
  const [more, setMore] = useState(false);
  const types = Object.keys(NAMES) as Block['type'][];
  return (
    <div className="flex flex-wrap gap-2">
      {(more ? types : types.slice(0, 4)).map((t) => <button key={t} type="button" className="a-btn" onClick={() => onAdd(t)}>+ {NAMES[t]}</button>)}
      <button type="button" className="a-btn border-transparent bg-transparent" onClick={() => setMore(!more)}>{more ? 'Fewer' : 'More…'}</button>
    </div>
  );
};

export const BlockEditor: React.FC<{ blocks: Block[]; onChange: (b: Block[]) => void }> = ({ blocks, onChange }) => {
  const [adding, setAdding] = useState<number | null>(null);
  // Stable keys so typing never jumps to another block after moving things around.
  const ids = useRef<number[]>([]); const next = useRef(1);
  while (ids.current.length < blocks.length) ids.current.push(next.current++);
  ids.current.length = blocks.length;
  const insert = (at: number, list: Block[], replace = 0) => {
    ids.current.splice(at, replace, ...list.map(() => next.current++));
    onChange([...blocks.slice(0, at), ...list, ...blocks.slice(at + replace)]);
    setAdding(null);
  };
  return (
    <div className="space-y-3">
      {blocks.map((b, i) => (
        <div key={ids.current[i]} className="a-card p-4">
          <div className="flex items-center justify-between gap-2 mb-3">
            <span className="text-sm font-semibold text-neutral-600">{NAMES[b.type]}</span>
            <RowTools i={i} n={blocks.length} name={`${NAMES[b.type]} block ${i + 1}`}
              move={(f, t) => { ids.current = moved(ids.current, f, t); onChange(moved(blocks, f, t)); }}
              remove={() => { if (JSON.stringify(b) === JSON.stringify(make(b.type)) || confirm('Remove this block?')) insert(i, [], 1); }} />
          </div>
          <Fields b={b} set={(n) => onChange(blocks.map((x, j) => (j === i ? n : x)))} split={(parts) => insert(i, parts.map((text) => ({ type: 'paragraph', text })), 1)} />
          {i < blocks.length - 1 && (adding === i
            ? <div className="mt-4 pt-4 border-t border-neutral-200"><AddBar onAdd={(t) => insert(i + 1, [make(t)])} /></div>
            : <button type="button" className="text-sm text-[#0044CC] hover:underline mt-2 min-h-[44px] md:min-h-0" onClick={() => setAdding(i)}>+ Add below</button>)}
        </div>
      ))}
      <div className="border border-dashed border-neutral-300 rounded-lg p-4"><AddBar onAdd={(t) => insert(blocks.length, [make(t)])} /></div>
    </div>
  );
};
