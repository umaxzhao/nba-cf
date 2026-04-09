import React from 'react';
import PixelWorkspace from '../PixelWorkspace';
import AgentSelector from '../AgentSelector';

interface AutopilotPanelProps {
  agentStates: { type: string; state: string }[];
}

const AutopilotPanel: React.FC<AutopilotPanelProps> = ({ agentStates }) => {
  return (
    <div className="flex flex-col h-full relative overflow-hidden bg-[#141414]">
      {/* Background Pixel Workspace - The "Agent Space" */}
      <PixelWorkspace agentStates={agentStates} />

      {/* Foreground Header Overlay */}
      <div className="relative z-20 p-6 flex flex-col pointer-events-none h-full">
        <div className="flex items-center justify-between mb-8">
          <div>
            <h2 className="text-xl font-bold text-white mb-2 flex items-center gap-3">
              <i className="ri-robot-2-line text-[#6680FF]"></i>
              Autopilot Space
            </h2>
            <p className="text-xs text-[#666666]">
              Agents are monitoring recent signals and generating content automatically.
            </p>
          </div>
        </div>

        {/* Global Agent Status Overlays */}
        <div className="mt-auto pointer-events-auto">
          <div className="bg-black/40 backdrop-blur-xl p-4 rounded-3xl border border-white/10 max-w-fit mx-auto shadow-2xl">
            <div className="text-[10px] text-[#A0A0A0] mb-3 px-1 flex items-center gap-2">
              <span className="w-1.5 h-1.5 rounded-full bg-green-500 animate-pulse"></span>
              AI 编辑工作组在线
            </div>
            <AgentSelector agentStates={agentStates} readonly />
          </div>
        </div>
      </div>

      {/* Grid Overlay for more "Space" feel */}
      <div className="absolute inset-0 z-0 pointer-events-none opacity-20" 
           style={{ backgroundImage: 'radial-gradient(#ffffff 1px, transparent 1px)', backgroundSize: '40px 40px' }} />
    </div>
  );
};

export default AutopilotPanel;
