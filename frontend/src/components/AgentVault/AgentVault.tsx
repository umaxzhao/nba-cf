import React, { useState, useEffect } from 'react';
import { AGENTS } from '../../constants/agents';
import AgentSoulEditor from '../AgentSoulEditor';

// Mapping from agent vault IDs to daemon agent IDs
const AGENT_TO_DAEMON: Record<string, string> = {
  analyst: 'crawler',
  hupu: 'podcastScripter',
  creative: 'posterDesigner',
  media: 'editor',
};

interface AgentVaultProps {
  agentStates: { type: string; state: string }[];
  selectedAgentId: string | null;
  onSelectAgent: (agentId: string | null) => void;
}

const AgentVault: React.FC<AgentVaultProps> = ({ agentStates, selectedAgentId, onSelectAgent }) => {
  const [tasksCompleted, setTasksCompleted] = useState<Record<string, number>>({});

  // Fetch agent positions for tasksCompleted count
  useEffect(() => {
    const fetchStates = () => {
      fetch('/api/agents/states')
        .then(r => r.json())
        .then(d => {
          if (d.agents) {
            const counts: Record<string, number> = {};
            for (const [id, pos] of Object.entries(d.agents)) {
              counts[id] = (pos as { tasksCompleted?: number }).tasksCompleted ?? 0;
            }
            setTasksCompleted(counts);
          }
        })
        .catch(() => {});
    };
    fetchStates();
    const interval = setInterval(fetchStates, 10000);
    return () => clearInterval(interval);
  }, []);

  const getDaemonState = (agentId: string) => {
    const daemonId = AGENT_TO_DAEMON[agentId];
    return tasksCompleted[daemonId] ?? 0;
  };

  return (
    <aside className="w-[280px] flex flex-col bg-[#141414] rounded-2xl overflow-hidden shrink-0 border border-white/10">
      <div className="p-4 border-b border-white/5">
        <h2 className="text-xs font-semibold text-white flex items-center gap-2 uppercase tracking-wider">
          <i className="ri-team-line text-[#6680FF]"></i>
          Agent Vault
        </h2>
        <p className="text-[9px] text-[#444] mt-1 font-medium tracking-tight">MANAGEMENT & SOUL CONFIGURATION</p>
      </div>

      <div className="flex-1 overflow-y-auto p-3 space-y-3 custom-scrollbar">
        {AGENTS.map((agent) => {
          const stateInfo = agentStates.find(s => s.type === agent.id);
          const isWorking = stateInfo?.state !== 'idle';
          const completed = getDaemonState(agent.id);
          const daemonId = AGENT_TO_DAEMON[agent.id];

          return (
            <div
              key={agent.id}
              onClick={() => onSelectAgent(daemonId)}
              className={`p-4 rounded-2xl border transition-all cursor-pointer ${
                selectedAgentId === daemonId
                  ? 'bg-[#6680FF]/10 border-[#6680FF]/50 ring-1 ring-[#6680FF]/20'
                  : isWorking
                  ? 'bg-white/5 border-white/10 hover:border-white/20'
                  : 'bg-[#1A1A1A]/40 border-transparent hover:border-white/5 hover:bg-white/[0.03]'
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
                {completed > 0 && (
                  <span className="text-[9px] px-2 py-0.5 rounded-full bg-[#10B981]/10 text-[#10B981] ml-auto">
                    {completed} 已完成
                  </span>
                )}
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
