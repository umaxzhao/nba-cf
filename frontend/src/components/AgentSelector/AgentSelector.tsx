import React from 'react';
import { AgentType } from '../../types';
import { AGENTS } from '../../constants/agents';

interface AgentSelectorProps {
  selectedAgent?: AgentType;
  onAgentChange?: (agent: AgentType) => void;
  agentStates?: { type: string; state: string }[];
  readonly?: boolean;
}

const agents = AGENTS;

const AgentSelector: React.FC<AgentSelectorProps> = ({ 
  selectedAgent, 
  onAgentChange, 
  agentStates,
  readonly = false 
}) => {
  return (
    <div className="flex gap-1.5 flex-wrap">
      {agents.map(agent => {
        const stateInfo = agentStates?.find(s => s.type === agent.id);
        const isActive = stateInfo ? stateInfo.state !== 'idle' : selectedAgent === agent.id;
        const isProcessing = stateInfo?.state === 'generating' || stateInfo?.state === 'thinking' || stateInfo?.state === 'working';

        return (
          <button
            key={agent.id}
            onClick={() => !readonly && onAgentChange?.(agent.id)}
            disabled={readonly}
            className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl text-[10px] font-medium transition-all border ${
              isActive
                ? 'bg-white/5 border-white/10'
                : 'bg-transparent border-transparent text-[#666666] hover:text-[#A0A0A0]'
            } ${readonly ? 'cursor-default' : 'cursor-pointer'}`}
            style={{
              color: isActive ? agent.color : undefined,
              borderColor: isActive ? `${agent.color}40` : undefined
            }}
            title={agent.description}
          >
            <div className="relative">
              <i className={`${agent.icon} ${isProcessing ? 'animate-pulse' : ''} text-sm`}></i>
              {isProcessing && (
                <span 
                  className="absolute -top-1 -right-1 w-1.5 h-1.5 rounded-full animate-ping"
                  style={{ backgroundColor: agent.color }}
                />
              )}
            </div>
            <span>{agent.nameCn}</span>
            {stateInfo && stateInfo.state !== 'idle' && (
              <span className="text-[8px] opacity-60 ml-0.5">
                {stateInfo.state === 'generating' ? '工作中' : '运行中'}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
};

export default AgentSelector;
