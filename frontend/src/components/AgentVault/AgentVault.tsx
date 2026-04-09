import React from 'react';
import { AGENTS } from '../../constants/agents';

interface AgentVaultProps {
  agentStates: { type: string; state: string }[];
}

const AgentVault: React.FC<AgentVaultProps> = ({ agentStates }) => {
  return (
    <aside className="w-[280px] flex flex-col bg-[#141414] rounded-2xl overflow-hidden shrink-0 border border-white/10">
      <div className="p-4 border-b border-white/5">
        <h2 className="text-xs font-semibold text-white flex items-center gap-2">
          <i className="ri-team-line text-[#6680FF]"></i>
          AI 角色列表
        </h2>
      </div>

      <div className="flex-1 overflow-y-auto p-3 space-y-3 custom-scrollbar">
        {AGENTS.map((agent) => {
          const stateInfo = agentStates.find(s => s.type === agent.id);
          const isWorking = stateInfo?.state !== 'idle';

          return (
            <div
              key={agent.id}
              className={`p-4 rounded-2xl border transition-all ${
                isWorking 
                  ? 'bg-white/5 border-white/10' 
                  : 'bg-[#1A1A1A]/40 border-transparent hover:border-white/5'
              }`}
            >
              <div className="flex items-center gap-3 mb-3">
                <div 
                  className="w-10 h-10 rounded-xl flex items-center justify-center text-xl shrink-0"
                  style={{ backgroundColor: `${agent.color}20`, color: agent.color }}
                >
                  <i className={agent.icon}></i>
                </div>
                <div className="min-w-0">
                  <div className="text-[12px] font-semibold text-white">{agent.nameCn}</div>
                  <div className="text-[10px] text-[#666666] truncate">{agent.name}</div>
                </div>
                {isWorking && (
                  <div className="ml-auto w-2 h-2 rounded-full bg-green-500 animate-pulse" />
                )}
              </div>
              
              <p className="text-[10px] text-[#A0A0A0] leading-relaxed mb-3">
                {agent.description}
              </p>

              <div className="flex items-center gap-2 mt-auto">
                <span 
                  className={`text-[9px] px-2 py-0.5 rounded-full font-medium ${
                    isWorking ? 'bg-green-500/10 text-green-500' : 'bg-[#333333] text-[#666666]'
                  }`}
                >
                  {isWorking ? '工作中' : '待命'}
                </span>
                <span className="text-[9px] px-2 py-0.5 rounded-full bg-[#333333] text-[#A0A0A0]">
                  {agent.style.toUpperCase()}
                </span>
              </div>
            </div>
          );
        })}
      </div>

      <div className="p-4 border-t border-white/5 bg-black/20 text-center">
        <p className="text-[9px] text-[#666666]">
          {AGENTS.length} 个角色已激活
        </p>
      </div>
    </aside>
  );
};

export default AgentVault;
