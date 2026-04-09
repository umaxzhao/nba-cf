import React, { useState } from 'react';
import AgentCanvas from '../AgentCanvas';
import AgentSoulEditor from '../AgentSoulEditor';

interface AutopilotPanelProps {
  onSelectAgent: (agentId: string) => void;
}

const AutopilotPanel: React.FC<AutopilotPanelProps> = ({ onSelectAgent }) => {

  return (
    <div className="flex flex-col h-full relative overflow-hidden bg-[#141414]">
      {/* Agent Canvas - agents walking around */}
      <AgentCanvas onAgentClick={onSelectAgent} />

      {/* Foreground Header Overlay */}
      <div className="absolute top-0 left-0 right-0 z-20 p-6 pointer-events-none">
        <div>
          <h2 className="text-xl font-bold text-white mb-2 flex items-center gap-3">
            <i className="ri-robot-2-line text-[#6680FF]"></i>
            Autopilot Space
          </h2>
          <p className="text-xs text-[#666666]">
            Agent 自主发现热点、撰写内容、设计海报。点击角色编辑 Soul 配置。
          </p>
        </div>
      </div>

    </div>
  );
};

export default AutopilotPanel;
