import React, { useState, useEffect } from 'react';
import Demo1App from './demos/demo1-classic/Demo1App';
import Demo2App from './demos/demo2-refined/Demo2App';
import Demo3App from './demos/demo3-eazy/Demo3App';
import Demo4App from './demos/demo4-testing/Demo4App';
import { DevRoot } from './dev';
import { useViewController } from './hooks/useViewController';
import { TouchModeProvider, RadialHoldIndicator } from './toolkit-extended/touch-mode';
import { GlobalMenuBar } from './toolkit-extended/platform';
import { globalPlatformRegistry, PlatformConfig } from './toolkit/platform';

export default function App() {
  const [{ activeDemo }, { switchDemo }] = useViewController();
  const [platformConfig, setPlatformConfig] = useState<PlatformConfig>(() => 
    globalPlatformRegistry.getConfig()
  );

  useEffect(() => {
    return globalPlatformRegistry.subscribe((config) => {
      setPlatformConfig(config);
    });
  }, []);

  const isGlobalMenu = platformConfig.menuBarMode === 'global';

  return (
    <TouchModeProvider>
      <div className="w-full h-full overflow-hidden flex flex-col relative bg-neutral-950">
        {/* 1. TOP-OF-SCREEN PERMANENT SYSTEM MENU BAR (macOS / System-Wide convention) */}
        {isGlobalMenu && (
          <GlobalMenuBar 
            appTitle="AWE Studio" 
          />
        )}

        {/* 2. MAIN APPLICATION WORKSPACE VIEWPORT */}
        <main className="flex-1 w-full h-full min-h-0 min-w-0 relative overflow-hidden view-transition-workspace z-0">
          {activeDemo === 'demo1' && <Demo1App />}
          {activeDemo === 'demo2' && <Demo2App />}
          {activeDemo === 'demo3' && <Demo3App />}
          {activeDemo === 'demo4' && <Demo4App />}
        </main>
      </div>

      {/* Touch Hold Visualizer Ring */}
      <RadialHoldIndicator />

      {/* 3. 1-STOP-SHOP DEVELOPMENT SUITE (Single component, zero coupling with engine layers) */}
      <DevRoot activeDemo={activeDemo} onSwitchDemo={switchDemo} />
    </TouchModeProvider>
  );
}
