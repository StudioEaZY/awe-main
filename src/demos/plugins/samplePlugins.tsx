import React, { useState, useEffect } from 'react';
import { Volume2, VolumeX, Play, Pause, Trash2, Cpu, CheckCircle2 } from 'lucide-react';
import { AwePluginManifest } from './PluginTypes';
import { globalPluginManager } from './PluginManager';

// --- Sample Panel 1: Audio Visualizer & Spectrum ---
const AudioVisualizerPanel: React.FC = () => {
  const [isPlaying, setIsPlaying] = useState(true);
  const [isMuted, setIsMuted] = useState(false);
  const [volume, setVolume] = useState(82);
  const [bars, setBars] = useState<number[]>([40, 65, 85, 30, 95, 55, 70, 90, 45, 60, 75, 88, 32, 64]);

  useEffect(() => {
    if (!isPlaying) return;
    const interval = setInterval(() => {
      setBars((prev: number[]) =>
        prev.map(() => Math.floor(20 + Math.random() * 75))
      );
    }, 120);
    return () => clearInterval(interval);
  }, [isPlaying]);

  return (
    <div className="h-full flex flex-col bg-neutral-900 text-neutral-100 p-3 select-none text-xs">
      <div className="flex items-center justify-between border-b border-neutral-800 pb-2 mb-3">
        <span className="font-semibold text-sky-400">Audio Spectrum</span>
        <span className="font-mono text-[10px] text-neutral-400">-12.4 dB</span>
      </div>

      {/* Visualizer Spectrum Bars */}
      <div className="flex-1 flex items-end justify-between gap-1 px-1 py-2 bg-neutral-950/80 rounded border border-neutral-800/80 mb-3 min-h-[70px]">
        {bars.map((height: number, idx: number) => (
          <div
            key={idx}
            className="flex-1 rounded-t transition-all duration-100 bg-gradient-to-t from-sky-600 via-cyan-400 to-emerald-400"
            style={{ height: `${height}%` }}
          />
        ))}
      </div>

      {/* Controls */}
      <div className="flex items-center justify-between gap-2 pt-1 border-t border-neutral-800">
        <button
          type="button"
          onClick={() => setIsPlaying(!isPlaying)}
          className="cursor-pointer p-1.5 rounded bg-neutral-800 hover:bg-neutral-700 text-neutral-200"
          title={isPlaying ? 'Pause' : 'Play'}
        >
          {isPlaying ? <Pause size={13} /> : <Play size={13} />}
        </button>

        <div className="flex items-center gap-1.5 flex-1 max-w-[140px]">
          <button
            type="button"
            onClick={() => setIsMuted(!isMuted)}
            className="cursor-pointer text-neutral-400 hover:text-white"
          >
            {isMuted ? <VolumeX size={13} /> : <Volume2 size={13} />}
          </button>
          <input
            type="range"
            min="0"
            max="100"
            value={isMuted ? 0 : volume}
            onChange={(e) => setVolume(Number(e.target.value))}
            className="w-full accent-sky-500 h-1 bg-neutral-700 rounded cursor-pointer"
          />
        </div>

        <span className="font-mono text-[10px] text-neutral-400">{isMuted ? 'MUTED' : `${volume}%`}</span>
      </div>
    </div>
  );
};

// --- Sample Panel 2: Render Queue ---
const RenderQueuePanel: React.FC = () => {
  const [jobs, setJobs] = useState([
    { id: 1, name: 'Scene_Hero_Shot_v04.exr', progress: 100, status: 'Completed' },
    { id: 2, name: 'Compositing_Pass_ColorGrade.mov', progress: 68, status: 'Rendering' },
    { id: 3, name: 'Viewport_ShadowMap_Bake.png', progress: 0, status: 'Queued' },
  ]);

  const clearCompleted = () => {
    setJobs((prev) => prev.filter((j) => j.status !== 'Completed'));
  };

  return (
    <div className="h-full flex flex-col bg-neutral-900 text-neutral-100 p-3 select-none text-xs">
      <div className="flex items-center justify-between border-b border-neutral-800 pb-2 mb-2">
        <div className="flex items-center gap-1.5">
          <Cpu size={14} className="text-emerald-400" />
          <span className="font-semibold text-neutral-200">Render Queue</span>
        </div>
        <button
          type="button"
          onClick={clearCompleted}
          className="cursor-pointer p-1 text-neutral-400 hover:text-neutral-200"
          title="Clear Completed"
        >
          <Trash2 size={12} />
        </button>
      </div>

      <div className="flex-1 overflow-y-auto space-y-2 pr-1">
        {jobs.map((job) => (
          <div key={job.id} className="p-2 rounded bg-neutral-950 border border-neutral-800">
            <div className="flex items-center justify-between mb-1">
              <span className="font-mono text-[11px] truncate max-w-[160px] text-neutral-300">{job.name}</span>
              <span
                className={`text-[9px] px-1.5 py-0.2 rounded font-medium ${
                  job.status === 'Completed'
                    ? 'bg-emerald-950 text-emerald-400'
                    : job.status === 'Rendering'
                    ? 'bg-sky-950 text-sky-400 animate-pulse'
                    : 'bg-neutral-800 text-neutral-400'
                }`}
              >
                {job.status}
              </span>
            </div>
            <div className="w-full bg-neutral-800 h-1.5 rounded-full overflow-hidden">
              <div
                className={`h-full transition-all duration-300 ${
                  job.status === 'Completed' ? 'bg-emerald-500' : 'bg-sky-500'
                }`}
                style={{ width: `${job.progress}%` }}
              />
            </div>
          </div>
        ))}
      </div>

      <div className="pt-2 border-t border-neutral-800 flex items-center justify-between text-[10px] text-neutral-500">
        <span>Threads: 16 (100% Load)</span>
        <span className="flex items-center gap-1 text-emerald-400">
          <CheckCircle2 size={11} /> Ready
        </span>
      </div>
    </div>
  );
};

// --- Sample Manifest 1: Audio Mastering Suite ---
export const sampleAudioSuitePlugin: AwePluginManifest = {
  id: 'plugin:audio-master',
  name: 'Audio Mastering Suite',
  version: '1.0.0',
  description: 'Professional spectral analyzer, decibel metering, and multi-track audio tools.',
  author: 'SoundLabs Ltd.',
  icon: 'volume-2',
  panels: [
    {
      type: 'audio-visualizer',
      component: AudioVisualizerPanel,
      title: 'Audio Spectrum Analyzer',
      category: 'standard',
      icon: 'volume-2',
      description: 'Real-time multi-frequency spectrum bars and decibel monitor.',
      tags: ['audio', 'visualizer', 'spectrum', 'tools'],
      constraints: {
        canUndock: true,
        canClose: true,
      },
    },
  ],
  commands: [
    {
      id: 'audio.normalize-peaks',
      name: 'Audio: Normalize Peaks (-0.1 dB)',
      information: 'Applies true-peak normalization across all audio master tracks',
      plugin: 'Audio Mastering Suite',
      type: 'Tool',
      shortcut: 'Alt+N',
      execute: () => console.log('[Audio Plugin] Normalized audio tracks.'),
    },
    {
      id: 'audio.isolate-vocals',
      name: 'Audio: Isolate Center / Vocal Track',
      information: 'Extracts mid/side center channel vocals using phase cancellation',
      plugin: 'Audio Mastering Suite',
      type: 'Tool',
      execute: () => console.log('[Audio Plugin] Vocals isolated.'),
    },
  ],
};

// --- Sample Manifest 2: ProRender Queue ---
export const sampleRenderQueuePlugin: AwePluginManifest = {
  id: 'plugin:render-queue',
  name: 'ProRender Queue',
  version: '2.1.0',
  description: 'Multi-threaded background render queue and frame-buffer cache manager.',
  author: 'VFX Foundry',
  icon: 'cpu',
  panels: [
    {
      type: 'render-queue-panel',
      component: RenderQueuePanel,
      title: 'ProRender Queue',
      category: 'standard',
      icon: 'cpu',
      description: 'Batch job render executor with real-time thread utilization.',
      tags: ['render', 'vfx', 'queue', 'batch'],
      constraints: {
        canUndock: true,
        canClose: true,
      },
    },
  ],
  commands: [
    {
      id: 'render.start-queue',
      name: 'Render: Start Background Queue',
      information: 'Executes all pending scene batch render jobs in background threads',
      plugin: 'ProRender Queue',
      type: 'Command',
      shortcut: 'F10',
      execute: () => console.log('[Render Plugin] Render queue started.'),
    },
    {
      id: 'render.purge-cache',
      name: 'Render: Purge Framebuffer Cache',
      information: 'Frees GPU and system memory by releasing intermediate framebuffers',
      plugin: 'ProRender Queue',
      type: 'Tool',
      execute: () => console.log('[Render Plugin] Framebuffer cache purged.'),
    },
  ],
};

/**
 * Registers demo extensions into globalPluginManager.
 */
export function registerDemoPlugins(): void {
  if (!globalPluginManager.getPlugin(sampleAudioSuitePlugin.id)) {
    globalPluginManager.register(sampleAudioSuitePlugin, true);
  }
  if (!globalPluginManager.getPlugin(sampleRenderQueuePlugin.id)) {
    globalPluginManager.register(sampleRenderQueuePlugin, true);
  }
}

