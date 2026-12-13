import React, { useState, useEffect, useMemo } from 'react';
import Demo1App from './demos/demo1-classic/Demo1App';
import Demo3App from './demos/demo3-eazy/Demo3App';
import { DevRoot } from './dev';
import { useViewController } from './hooks/useViewController';
import { TouchModeProvider, RadialHoldIndicator } from './demos/shared-kit/touch-mode';
import { GlobalMenuBar } from './demos/shared-kit/platform';
import { globalPlatformRegistry, isPopoutWindow, PlatformConfig } from './toolkit';

export default function App() {
  const [{ activeDemo }, { switchDemo }] = useViewController();
  const inPopout = useMemo(() => isPopoutWindow(), []);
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
        {!inPopout && isGlobalMenu && (
          <GlobalMenuBar 
            appTitle="AWE Studio" 
          />
        )}

        {/* 2. MAIN APPLICATION WORKSPACE VIEWPORT */}
        <main className="flex-1 w-full h-full min-h-0 min-w-0 relative overflow-hidden view-transition-workspace z-0">
          {activeDemo === 'demo1' && <Demo1App />}
          {activeDemo === 'demo3' && <Demo3App />}
        </main>
      </div>

      {/* Touch Hold Visualizer Ring */}
      <RadialHoldIndicator />

      {/* 3. 1-STOP-SHOP DEVELOPMENT SUITE (Single component, zero coupling with engine layers) */}
      {!inPopout && <DevRoot activeDemo={activeDemo} onSwitchDemo={switchDemo} />}
    </TouchModeProvider>
  );
}
