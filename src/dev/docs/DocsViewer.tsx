import React, { useState, useMemo } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { DOC_PAGES, DocPage } from './docData';
import { 
  BookOpen, 
  Search, 
  X, 
  ChevronRight, 
  Copy, 
  Check, 
  PanelLeftClose, 
  Zap, 
  Layers, 
  Hash, 
  Terminal, 
  ExternalLink,
  ShieldAlert,
  Smartphone,
  MousePointer
} from 'lucide-react';

interface DocsViewerProps {
  onClose?: () => void;
  isStandalone?: boolean;
}

// Quick cheat sheet helper cards for instant lookups
const QUICK_HELPERS = [
  {
    id: 'z-index-cheat',
    title: 'Z-Index 10-Tier Scale',
    category: 'Stacking & Layering',
    icon: Layers,
    items: [
      { label: '0: Canvas Base', value: 'z-0 .. z-[9]', desc: 'Background canvas, grids' },
      { label: '1: Docked Panels', value: 'z-[10] .. z-[99]', desc: 'Docked standard/core panels, split gutters' },
      { label: '2: Inward Drop Targets', value: 'z-[100] .. z-[199]', desc: 'Inward docking zones (spatial-drop-zone)' },
      { label: '3: In-Panel Popovers', value: 'z-[200] .. z-[299]', desc: 'Local tooltips, dropdown selects' },
      { label: '4: Inactive Floating', value: 'z-[500] .. z-[599]', desc: 'Unfocused floating windows' },
      { label: '5: Active Floating', value: 'z-[600] .. z-[699]', desc: 'Focused floating window (increments up to 699)' },
      { label: '6: Drag HUD / Compass', value: 'z-[800] .. z-[899]', desc: 'Ghost panel preview, directional compass' },
      { label: '7: System Menu Bar', value: 'z-[1000] / z-[1050]', desc: 'GlobalMenuBar (1000), Dropdown Menus (1050)' },
      { label: '8: Global Modals / Hub', value: 'z-[9000] .. z-[9998]', desc: 'DevHubModal, PanelCreatorModal, Dialogs' },
      { label: '9: Critical Diagnostics', value: 'z-[9999+]', desc: 'Touch hold indicator, touch simulator, toasts' },
    ]
  },
  {
    id: 'panel-roles-cheat',
    title: 'The 4 Panel Roles & 5 Primitives',
    category: 'Anatomy & Spatial Math',
    icon: Hash,
    items: [
      { label: 'App Shell (app-frame)', value: 'Root Host', desc: 'Rigid root shell; OS window drag; cannot undock or close' },
      { label: 'Standard Panel (standard)', value: 'Action / Secondary', desc: 'Custom header & controls; latent tabs; stacks on drop' },
      { label: 'Group Window (window)', value: 'Container', desc: 'Orchestrates multi-panel tabbed collection with group handle' },
      { label: 'Core Panel (core)', value: 'Forced Stretch', desc: 'Forced to fill/stretch; inward drop zones active on Body' },
      { label: 'Universal Hierarchy', value: 'Top -> Down', desc: 'Titlebar -> Header (tabs) -> Subheader (handles) -> Body' },
    ]
  },
  {
    id: 'touch-pointer-cheat',
    title: 'Touch Slop & Gesture Tolerances',
    category: 'Pointer Interactions',
    icon: Smartphone,
    items: [
      { label: 'Touch (finger)', value: '8px (Euclidean)', desc: 'Android standard touch slop to distinguish taps from swipes' },
      { label: 'Pen (stylus)', value: '4px (Euclidean)', desc: 'Accommodates slight nib wobble on down/up' },
      { label: 'Mouse (cursor)', value: '2px (Euclidean)', desc: 'High-precision pointer micro-jitter filter' },
      { label: 'Touch Dock Gating', value: '400ms Press & Hold', desc: 'Radial progress ring HUD before activating drop targets' },
    ]
  },
  {
    id: 'cancellation-cheat',
    title: 'Cross-Pointer Dock Cancellation',
    category: 'Gesture Abort Lifecycle',
    icon: ShieldAlert,
    items: [
      { label: 'Escape Key', value: 'Escape', desc: 'Instantly cancels drag and snaps panel back to origin' },
      { label: 'Right-Click', value: 'button: 2', desc: 'Cancels dock drag and suppresses browser context menu' },
      { label: 'Self-Drop / Blank', value: 'Pointer Up', desc: 'Releasing outside valid drop targets restores origin snapshot' },
      { label: 'Window Blur', value: 'blur', desc: 'Cancels gesture if user switches applications or browser tabs' },
    ]
  }
];

export default function DocsViewer({ onClose, isStandalone = false }: DocsViewerProps) {
  const [selectedId, setSelectedId] = useState<string>('wiki-index');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [sidebarOpen, setSidebarOpen] = useState<boolean>(true);
  const [viewMode, setViewMode] = useState<'docs' | 'helpers'>('docs');
  const [copiedSnippet, setCopiedSnippet] = useState<string | null>(null);

  const activePage: DocPage = useMemo(() => {
    return DOC_PAGES.find(p => p.id === selectedId) || DOC_PAGES[0];
  }, [selectedId]);

  const filteredPages = useMemo(() => {
    if (!searchQuery) return DOC_PAGES;
    const query = searchQuery.toLowerCase();
    return DOC_PAGES.filter(p => 
      p.title.toLowerCase().includes(query) ||
      p.description.toLowerCase().includes(query) ||
      p.content.toLowerCase().includes(query)
    );
  }, [searchQuery]);

  const categories = useMemo(() => {
    return Array.from(new Set(DOC_PAGES.map(p => p.category)));
  }, []);

  const handleCopyCode = (code: string, id: string) => {
    navigator.clipboard.writeText(code);
    setCopiedSnippet(id);
    setTimeout(() => setCopiedSnippet(null), 1500);
  };

  return (
    <div className={`flex flex-col bg-neutral-950 text-neutral-100 ${isStandalone ? 'w-full h-screen' : 'w-full h-full min-h-0'}`}>
      
      {/* 1. TOP HEADER & SWITCHER */}
      <header className="flex items-center justify-between px-4 py-2.5 border-b border-neutral-800 bg-neutral-900/90 select-none shrink-0 gap-3">
        <div className="flex items-center gap-3">
          <button 
            onClick={() => setSidebarOpen(!sidebarOpen)}
            className="p-1.5 rounded-md text-neutral-400 hover:text-neutral-100 hover:bg-neutral-800 transition-colors"
            title="Toggle Sidebar"
          >
            <PanelLeftClose size={15} className={`transition-transform duration-200 ${!sidebarOpen ? 'rotate-180' : ''}`} />
          </button>

          <div className="flex items-center gap-2">
            <BookOpen size={15} className="text-sky-400" />
            <span className="text-xs font-bold uppercase tracking-wider text-neutral-200">
              AWE Documentation
            </span>
          </div>

          {/* Mode Switcher: Specs vs Quick Helpers */}
          <div className="flex items-center p-0.5 bg-neutral-950 border border-neutral-800 rounded-lg text-xs">
            <button
              type="button"
              onClick={() => setViewMode('docs')}
              className={`px-2.5 py-1 rounded-md transition-all ${
                viewMode === 'docs'
                  ? 'bg-neutral-800 text-neutral-100 font-semibold'
                  : 'text-neutral-400 hover:text-neutral-200'
              }`}
            >
              Full Specs
            </button>
            <button
              type="button"
              onClick={() => setViewMode('helpers')}
              className={`flex items-center gap-1 px-2.5 py-1 rounded-md transition-all ${
                viewMode === 'helpers'
                  ? 'bg-sky-950/80 text-sky-300 font-semibold border border-sky-800/60'
                  : 'text-neutral-400 hover:text-neutral-200'
              }`}
            >
              <Zap size={11} className="text-amber-400" />
              <span>Quick Helpers & Tiers</span>
            </button>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {viewMode === 'docs' && (
            <button
              type="button"
              onClick={() => handleCopyCode(activePage.content, 'doc-raw')}
              className="flex items-center gap-1 px-2.5 py-1 text-xs rounded bg-neutral-900 border border-neutral-800 text-neutral-300 hover:bg-neutral-800 hover:text-white transition-colors"
              title="Copy Raw Markdown"
            >
              {copiedSnippet === 'doc-raw' ? <Check size={12} className="text-emerald-400" /> : <Copy size={12} />}
              <span>{copiedSnippet === 'doc-raw' ? 'Copied MD' : 'Copy MD'}</span>
            </button>
          )}

          {onClose && (
            <button
              onClick={onClose}
              className="p-1.5 rounded-md text-neutral-400 hover:text-white hover:bg-neutral-800 transition-colors"
              title="Close Documentation"
            >
              <X size={16} />
            </button>
          )}
        </div>
      </header>

      {/* 2. BODY CONTENT */}
      <div className="flex flex-1 min-h-0 overflow-hidden">
        
        {/* SIDEBAR NAVIGATION (For Docs mode) */}
        {sidebarOpen && viewMode === 'docs' && (
          <aside className="w-64 border-r border-neutral-800 flex flex-col bg-neutral-900/40 select-none shrink-0">
            {/* Search Input */}
            <div className="p-2.5 border-b border-neutral-800">
              <div className="relative">
                <Search size={13} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-neutral-500" />
                <input
                  type="text"
                  placeholder="Filter topics & keywords..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full pl-7 pr-2.5 py-1 text-xs bg-neutral-950 border border-neutral-800 rounded-md text-neutral-200 placeholder-neutral-500 focus:outline-none focus:border-sky-500 transition-colors"
                />
              </div>
            </div>

            {/* Nav Groups */}
            <div className="flex-1 overflow-y-auto p-2 space-y-3">
              {categories.map((cat) => {
                const pagesInCat = filteredPages.filter(p => p.category === cat);
                if (pagesInCat.length === 0) return null;

                return (
                  <div key={cat} className="space-y-0.5">
                    <div className="text-[10px] font-mono font-bold uppercase tracking-wider text-neutral-500 px-2 py-1">
                      {cat}
                    </div>
                    {pagesInCat.map((page) => {
                      const isActive = page.id === activePage.id;
                      return (
                        <button
                          key={page.id}
                          onClick={() => setSelectedId(page.id)}
                          className={`w-full text-left px-2.5 py-1.5 rounded-md text-xs transition-colors flex items-center justify-between ${
                            isActive
                              ? 'bg-sky-950/60 text-sky-300 font-semibold border-l-2 border-sky-500'
                              : 'text-neutral-400 hover:bg-neutral-800/60 hover:text-neutral-200'
                          }`}
                        >
                          <span className="truncate">{page.title}</span>
                          {isActive && <ChevronRight size={12} className="text-sky-400 shrink-0 ml-1" />}
                        </button>
                      );
                    })}
                  </div>
                );
              })}
            </div>
          </aside>
        )}

        {/* MAIN VIEWPORT: DOCS (REACT-MARKDOWN WITH GFM TABLES) */}
        {viewMode === 'docs' ? (
          <main className="flex-1 overflow-y-auto p-6 sm:p-10 max-w-4xl mx-auto w-full">
            
            {/* Breadcrumbs */}
            <div className="flex items-center gap-1.5 text-xs font-mono text-neutral-500 mb-4 pb-2 border-b border-neutral-800/80 select-none">
              <span>Docs</span>
              <span>/</span>
              <span>{activePage.category}</span>
              <span>/</span>
              <span className="text-neutral-200 font-semibold">{activePage.title}</span>
            </div>

            {/* React Markdown Renderer */}
            <div className="docs-markdown space-y-4 text-neutral-300 text-sm leading-relaxed">
              <ReactMarkdown
                remarkPlugins={[remarkGfm]}
                components={{
                  // Headings
                  h1: ({ children }) => (
                    <h1 className="text-2xl font-bold tracking-tight text-neutral-100 mt-6 mb-3 pb-2 border-b border-neutral-800">
                      {children}
                    </h1>
                  ),
                  h2: ({ children }) => (
                    <h2 className="text-lg font-bold tracking-tight text-neutral-100 mt-6 mb-2 pb-1 border-b border-neutral-800/60 flex items-center gap-2">
                      <span className="w-1.5 h-1.5 rounded-full bg-sky-500" />
                      <span>{children}</span>
                    </h2>
                  ),
                  h3: ({ children }) => (
                    <h3 className="text-sm font-semibold tracking-wide text-neutral-200 mt-4 mb-1 uppercase font-mono">
                      {children}
                    </h3>
                  ),
                  h4: ({ children }) => (
                    <h4 className="text-xs font-semibold text-sky-400 mt-3 mb-1">
                      {children}
                    </h4>
                  ),
                  
                  // Paragraphs and Lists
                  p: ({ children }) => (
                    <p className="my-2 leading-relaxed text-neutral-300">
                      {children}
                    </p>
                  ),
                  ul: ({ children }) => (
                    <ul className="my-2 ml-4 space-y-1 list-disc list-outside marker:text-sky-500">
                      {children}
                    </ul>
                  ),
                  ol: ({ children }) => (
                    <ol className="my-2 ml-4 space-y-1 list-decimal list-outside marker:text-sky-500">
                      {children}
                    </ol>
                  ),
                  li: ({ children }) => (
                    <li className="text-neutral-300 leading-relaxed">
                      {children}
                    </li>
                  ),

                  // Blockquotes
                  blockquote: ({ children }) => (
                    <blockquote className="my-3 pl-3.5 py-1 border-l-2 border-sky-500 bg-sky-950/20 text-neutral-300 text-xs italic rounded-r">
                      {children}
                    </blockquote>
                  ),

                  // Horizontal Rules
                  hr: () => (
                    <hr className="border-neutral-800 my-6" />
                  ),

                  // Code Blocks & Inline Code
                  code: ({ className, children, ...props }) => {
                    const match = /language-(\w+)/.exec(className || '');
                    const isInline = !match && !String(children).includes('\n');
                    
                    if (isInline) {
                      return (
                        <code className="px-1.5 py-0.5 rounded bg-neutral-900 border border-neutral-800 font-mono text-[11px] text-sky-300">
                          {children}
                        </code>
                      );
                    }

                    const codeString = String(children).replace(/\n$/, '');
                    const codeId = `snippet-${Math.random().toString(36).substr(2, 6)}`;

                    return (
                      <div className="relative group my-4 rounded-lg bg-neutral-900 border border-neutral-800 overflow-hidden font-mono text-xs shadow-sm">
                        <div className="flex items-center justify-between px-3 py-1.5 bg-neutral-950/80 border-b border-neutral-800 text-[11px] text-neutral-400 select-none">
                          <span>{match ? match[1] : 'code'}</span>
                          <button
                            type="button"
                            onClick={() => handleCopyCode(codeString, codeId)}
                            className="flex items-center gap-1 text-[10px] text-neutral-400 hover:text-neutral-200 transition-colors"
                          >
                            {copiedSnippet === codeId ? <Check size={11} className="text-emerald-400" /> : <Copy size={11} />}
                            <span>{copiedSnippet === codeId ? 'Copied' : 'Copy'}</span>
                          </button>
                        </div>
                        <div className="p-3.5 overflow-x-auto text-neutral-200 leading-relaxed">
                          <code>{children}</code>
                        </div>
                      </div>
                    );
                  },

                  // GFM TABLES (Full styling)
                  table: ({ children }) => (
                    <div className="my-4 overflow-x-auto rounded-lg border border-neutral-800 bg-neutral-900/30">
                      <table className="w-full text-left text-xs border-collapse">
                        {children}
                      </table>
                    </div>
                  ),
                  thead: ({ children }) => (
                    <thead className="bg-neutral-900 border-b border-neutral-800 text-neutral-200 font-bold uppercase text-[10px] tracking-wider font-mono">
                      {children}
                    </thead>
                  ),
                  th: ({ children }) => (
                    <th className="px-3.5 py-2.5 font-semibold text-neutral-200">
                      {children}
                    </th>
                  ),
                  tr: ({ children }) => (
                    <tr className="border-b border-neutral-800/60 hover:bg-neutral-800/30 transition-colors">
                      {children}
                    </tr>
                  ),
                  td: ({ children }) => (
                    <td className="px-3.5 py-2 text-neutral-300 font-normal">
                      {children}
                    </td>
                  ),

                  // Links
                  a: ({ href, children }) => (
                    <a 
                      href={href} 
                      target="_blank" 
                      rel="noopener noreferrer"
                      className="text-sky-400 hover:text-sky-300 underline underline-offset-2"
                    >
                      {children}
                    </a>
                  )
                }}
              >
                {activePage.content}
              </ReactMarkdown>
            </div>
          </main>
        ) : (
          /* 3. QUICK HELPERS & CHEAT SHEETS DASHBOARD */
          <main className="flex-1 overflow-y-auto p-6 sm:p-8 max-w-5xl mx-auto w-full space-y-6">
            <div className="flex items-center justify-between pb-3 border-b border-neutral-800">
              <div>
                <h2 className="text-base font-bold text-neutral-100 flex items-center gap-2">
                  <Zap size={16} className="text-amber-400" />
                  <span>Quick Reference & Helper Cheat Sheets</span>
                </h2>
                <p className="text-xs text-neutral-400 mt-0.5">
                  High-frequency constants, z-index ranges, gesture tolerances, and architecture rules at a glance.
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {QUICK_HELPERS.map((helper) => {
                const Icon = helper.icon;

                return (
                  <div 
                    key={helper.id}
                    className="p-4 rounded-xl border border-neutral-800 bg-neutral-900/40 flex flex-col justify-between"
                  >
                    <div>
                      <div className="flex items-center justify-between mb-3 pb-2 border-b border-neutral-800">
                        <div className="flex items-center gap-2 font-bold text-xs text-neutral-200">
                          <Icon size={14} className="text-sky-400" />
                          <span>{helper.title}</span>
                        </div>
                        <span className="text-[10px] font-mono text-neutral-500 uppercase">
                          {helper.category}
                        </span>
                      </div>

                      <div className="space-y-2 font-mono text-xs">
                        {helper.items.map((it, idx) => (
                          <div 
                            key={idx}
                            className="p-2 rounded bg-neutral-950/70 border border-neutral-800/80 flex items-start justify-between gap-2"
                          >
                            <div className="min-w-0">
                              <div className="font-semibold text-neutral-200 text-[11px] truncate">
                                {it.label}
                              </div>
                              <div className="text-[10px] text-neutral-400 font-sans mt-0.5">
                                {it.desc}
                              </div>
                            </div>

                            <span className="shrink-0 px-1.5 py-0.5 rounded bg-neutral-900 border border-neutral-700/80 text-[10px] text-sky-300 font-bold">
                              {it.value}
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </main>
        )}

      </div>
    </div>
  );
}
