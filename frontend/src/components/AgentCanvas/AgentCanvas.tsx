import React, { useRef, useEffect, useState, useCallback } from 'react';
import PixelAvatar from '../PixelAvatar';
import { useAgentSSE, AgentEvent } from '../../hooks/useAgentSSE';

interface AgentDisplay {
  id: string;
  agentType: 'analyst' | 'hupu' | 'creative' | 'media';
  nameCn: string;
  role: string;
  color: string;
  position: { x: number; y: number; state: string; currentTask: string | null; tasksCompleted: number };
  displayX: number;
  displayY: number;
  targetX: number;
  targetY: number;
}

const AGENT_DEFS = [
  { id: 'crawler', agentType: 'analyst' as const, nameCn: '爬虫', role: '发现热点', color: '#6680FF', defaultX: 15, defaultY: 20 },
  { id: 'editor', agentType: 'media' as const, nameCn: '编辑', role: '撰写文章', color: '#10B981', defaultX: 40, defaultY: 25 },
  { id: 'posterDesigner', agentType: 'creative' as const, nameCn: '设计狮', role: '海报设计', color: '#A78BFA', defaultX: 70, defaultY: 20 },
  { id: 'podcastScripter', agentType: 'hupu' as const, nameCn: '播客', role: '脚本撰写', color: '#FF6B35', defaultX: 50, defaultY: 40 },
  { id: 'videoEditor', agentType: 'creative' as const, nameCn: '剪辑', role: '视频剪辑', color: '#F59E0B', defaultX: 75, defaultY: 45 },
];

interface AgentCanvasProps {
  onAgentClick?: (agentId: string) => void;
}

const AgentCanvas: React.FC<AgentCanvasProps> = ({ onAgentClick }) => {
  const animFrameRef = useRef<number>(0);
  const [agents, setAgents] = useState<AgentDisplay[]>(
    AGENT_DEFS.map(d => ({
      ...d,
      position: { x: d.defaultX, y: d.defaultY, state: 'idle', currentTask: null, tasksCompleted: 0 },
      displayX: d.defaultX,
      displayY: d.defaultY,
      targetX: d.defaultX,
      targetY: d.defaultY,
    }))
  );
  const [selectedAgent, setSelectedAgent] = useState<string | null>(null);
  const [daemonRunning, setDaemonRunning] = useState(false);

  const handleSSEEvent = useCallback((event: AgentEvent) => {
    if (event.type === 'init') {
      const initAgents = event.data?.agents as Record<string, { x: number; y: number; state: string; currentTask: string | null; tasksCompleted: number }> | undefined;
      if (initAgents) {
        setAgents(prev => prev.map(a => {
          const s = initAgents[a.id];
          return s ? { ...a, position: { ...a.position, ...s }, targetX: s.x, targetY: s.y, displayX: s.x, displayY: s.y } : a;
        }));
      }
      if (event.data?.daemonRunning !== undefined) {
        setDaemonRunning(event.data.daemonRunning as boolean);
      }
    }
    if (event.type === 'state_change') {
      const agentId = event.agent;
      setAgents(prev => prev.map(a =>
        a.id === agentId
          ? { ...a, position: { ...a.position, state: (event.data?.state as string) || 'idle', currentTask: (event.data?.taskId as string | null) ?? a.position.currentTask, tasksCompleted: (event.data?.tasksCompleted as number) ?? a.position.tasksCompleted } }
          : a
      ));
    }
    if (event.type === 'position_change') {
      const agentId = event.agent;
      setAgents(prev => prev.map(a =>
        a.id === agentId
          ? { ...a, targetX: (event.data?.x as number) ?? a.targetX, targetY: (event.data?.y as number) ?? a.targetY }
          : a
      ));
    }
  }, []);

  const { connected: sseConnected } = useAgentSSE(handleSSEEvent);

  // Animation loop: lerp toward target
  const animate = useCallback(() => {
    setAgents(prev => prev.map(agent => {
      const speed = agent.position.state === 'working' ? 0.02 : 0.015;
      const dx = agent.targetX - agent.displayX;
      const dy = agent.targetY - agent.displayY;
      if (Math.abs(dx) < 0.05 && Math.abs(dy) < 0.05) {
        return { ...agent, displayX: agent.targetX, displayY: agent.targetY };
      }
      return { ...agent, displayX: agent.displayX + dx * speed, displayY: agent.displayY + dy * speed };
    }));
    animFrameRef.current = requestAnimationFrame(animate);
  }, []);

  useEffect(() => {
    animFrameRef.current = requestAnimationFrame(animate);
    return () => cancelAnimationFrame(animFrameRef.current);
  }, [animate]);

  // Wander: idle agents pick random targets
  useEffect(() => {
    const wander = () => {
      setAgents(prev => prev.map(agent => {
        if (agent.position.state === 'idle') {
          const margin = 12;
          return {
            ...agent,
            targetX: margin + Math.random() * (100 - margin * 2),
            targetY: margin + Math.random() * (100 - margin * 2),
          };
        }
        return agent;
      }));
    };
    const interval = setInterval(wander, 5000 + Math.random() * 2000);
    return () => clearInterval(interval);
  }, []);

  const handleToggleDaemon = async () => {
    try {
      const res = await fetch('/api/agents/daemon/toggle', { method: 'POST' });
      const data = await res.json();
      setDaemonRunning(data.daemonRunning);
    } catch { /* ignore */ }
  };

  return (
    <div className="relative w-full h-full bg-[#0A0A0A] overflow-hidden">
      {/* Dot grid background */}
      <div
        className="absolute inset-0 pointer-events-none opacity-[0.06]"
        style={{ backgroundImage: 'radial-gradient(circle, #ffffff 1px, transparent 1px)', backgroundSize: '24px 24px' }}
      />

      {/* Connection lines: working agents */}
      <svg className="absolute inset-0 w-full h-full pointer-events-none" style={{ zIndex: 1 }}>
        {agents.filter(a => a.position.state === 'working').map(agent => (
          <g key={`line-${agent.id}`}>
            <circle cx={`${agent.displayX}%`} cy={`${agent.displayY}%`} r="3" fill={agent.color} opacity="0.3" />
            <line
              x1={`${agent.displayX}%`} y1={`${agent.displayY}%`}
              x2={`${agent.displayX + 12}%`} y2={`${agent.displayY + 8}%`}
              stroke={agent.color} strokeWidth="1" strokeDasharray="4 4" opacity="0.15"
            />
          </g>
        ))}
      </svg>

      {/* Agents */}
      {agents.map(agent => (
        <div
          key={agent.id}
          className="absolute flex flex-col items-center cursor-pointer group transition-opacity duration-300"
          style={{
            left: `${agent.displayX}%`,
            top: `${agent.displayY}%`,
            transform: 'translate(-50%, -50%)',
            opacity: agent.position.state === 'idle' ? 0.5 : 1,
            zIndex: agent.position.state !== 'idle' ? 20 : 5,
          }}
          onClick={() => {
            const next = selectedAgent === agent.id ? null : agent.id;
            setSelectedAgent(next);
            onAgentClick?.(agent.id);
          }}
        >
          {/* Role tag */}
          <div
            className="mb-2 px-2 py-0.5 rounded-full text-[9px] font-medium backdrop-blur-sm border opacity-0 group-hover:opacity-100 transition-opacity"
            style={{ backgroundColor: `${agent.color}15`, color: agent.color, borderColor: `${agent.color}30` }}
          >
            {agent.role}
          </div>

          {/* Avatar */}
          <div className={`relative ${agent.position.state === 'working' ? '' : ''}`}
            style={agent.position.state === 'working' ? { animation: 'pulse 2s ease-in-out infinite' } : undefined}>
            <PixelAvatar agentType={agent.agentType} state={agent.position.state as 'idle' | 'thinking' | 'working'} size={48} />
            {/* State dot */}
            {agent.position.state !== 'idle' && (
              <div className={`absolute -top-1 -right-1 w-2.5 h-2.5 rounded-full ${agent.position.state === 'working' ? 'animate-bounce' : 'animate-pulse'}`} style={{ backgroundColor: agent.color }} />
            )}
          </div>

          {/* Name */}
          <div className="mt-2 px-2 py-0.5 rounded text-[9px] text-[#A0A0A0] bg-black/40 backdrop-blur-sm border border-white/5">
            {agent.nameCn}
          </div>

          {/* Task indicator */}
          {agent.position.currentTask && (
            <div className="mt-1 px-1.5 py-0.5 rounded text-[8px] text-white/50 bg-black/30 max-w-[80px] truncate">
              {agent.position.state === 'working' ? '处理中' : '前往任务'}
            </div>
          )}
        </div>
      ))}

      {/* Selected agent info panel */}
      {selectedAgent && (() => {
        const agent = agents.find(a => a.id === selectedAgent);
        if (!agent) return null;
        return (
          <div className="absolute bottom-6 left-1/2 -translate-x-1/2 bg-[#141414]/90 backdrop-blur-xl border border-white/10 rounded-2xl p-4 min-w-[280px] z-50 shadow-2xl">
            <div className="flex items-center gap-3 mb-3">
              <PixelAvatar agentType={agent.agentType} state={agent.position.state as 'idle' | 'thinking' | 'working'} size={32} />
              <div>
                <div className="text-sm font-medium text-white">{agent.nameCn}</div>
                <div className="text-[10px] text-[#666666]">{agent.role}</div>
              </div>
              <div className="ml-auto">
                <span
                  className="text-[9px] px-2 py-0.5 rounded-full font-medium"
                  style={{ backgroundColor: `${agent.color}20`, color: agent.color }}
                >
                  {agent.position.state === 'idle' ? '待命' : agent.position.state === 'working' ? '工作中' : '移动中'}
                </span>
              </div>
            </div>

            {agent.position.currentTask ? (
              <div className="text-[10px] text-[#A0A0A0] mb-2">
                任务 ID: <span className="text-white/70 font-mono">{agent.position.currentTask.slice(0, 25)}...</span>
              </div>
            ) : (
              <div className="text-[10px] text-[#666666] mb-2">暂无任务，随机漫游中</div>
            )}

            <div className="text-[10px] text-[#666666]">
              已完成: <span className="text-white/70">{agent.position.tasksCompleted} 个任务</span>
            </div>

            <button
              className="mt-3 w-full py-1.5 rounded-lg text-[10px] font-medium transition-all"
              style={{ backgroundColor: `${agent.color}15`, color: agent.color, border: `1px solid ${agent.color}30` }}
              onClick={() => onAgentClick?.(agent.id)}
            >
              编辑 Soul 配置
            </button>
          </div>
        );
      })()}

      {/* Top-right controls */}
      <div className="absolute top-3 right-3 flex items-center gap-2 z-50">
        <div className="flex items-center gap-1.5 px-2 py-1 bg-black/40 backdrop-blur-sm rounded-full border border-white/5">
          <div className={`w-1.5 h-1.5 rounded-full ${sseConnected ? 'bg-green-500 animate-pulse' : 'bg-red-500'}`} />
          <span className="text-[8px] text-[#666666]">{sseConnected ? '实时' : '断开'}</span>
        </div>
        <button
          onClick={handleToggleDaemon}
          className={`px-2 py-1 rounded-full text-[8px] font-medium transition-all border ${
            daemonRunning
              ? 'bg-green-500/10 text-green-400 border-green-500/20'
              : 'bg-red-500/10 text-red-400 border-red-500/20'
          }`}
        >
          {daemonRunning ? '运行中' : '已停止'}
        </button>
      </div>
    </div>
  );
};

export default AgentCanvas;
