import React, { useMemo } from 'react';
import PixelAvatar from '../PixelAvatar';

interface PixelWorkspaceProps {
  agentStates: { type: string; state: string }[];
}

const PixelDesk: React.FC<{ x: number; y: number; scale?: number }> = ({ x, y, scale = 1 }) => {
  const s = scale;
  return (
    <div className="absolute opacity-[0.06]" style={{ left: x, bottom: y }}>
      <div style={{ width: 40 * s, height: 4 * s, backgroundColor: '#6680FF' }} />
      <div style={{ width: 4 * s, height: 20 * s, backgroundColor: '#6680FF', marginLeft: 4 * s }} />
      <div style={{ width: 4 * s, height: 20 * s, backgroundColor: '#6680FF', marginLeft: 28 * s, marginTop: -20 * s }} />
      <div style={{ width: 16 * s, height: 12 * s, backgroundColor: '#6680FF', marginLeft: 8 * s, marginTop: -16 * s }} />
      <div style={{ width: 4 * s, height: 4 * s, backgroundColor: '#6680FF', marginLeft: 16 * s, marginTop: -4 * s }} />
    </div>
  );
};

const PixelBall: React.FC<{ x: number; y: number }> = ({ x, y }) => (
  <div className="absolute opacity-[0.04]" style={{ left: `${x}%`, bottom: `${y}%` }}>
    <div style={{ width: 8, height: 8, backgroundColor: '#FF6B35', borderRadius: '50%' }} />
    <div style={{ width: 1, height: 8, backgroundColor: '#0A0A0A', marginLeft: 4, marginTop: -8 }} />
    <div style={{ width: 8, height: 1, backgroundColor: '#0A0A0A', marginTop: 3 }} />
  </div>
);

const PixelParticles: React.FC<{ count: number }> = ({ count }) => {
  const particles = useMemo(() => {
    return Array.from({ length: count }, (_, i) => ({
      id: i,
      left: Math.random() * 100,
      bottom: Math.random() * 100,
      delay: Math.random() * 5,
      color: ['#6680FF', '#FF6B35', '#A78BFA', '#10B981'][i % 4],
    }));
  }, [count]);

  return (
    <>
      {particles.map(p => (
        <div
          key={p.id}
          className="absolute w-1 h-1 rounded-sm animate-pulse"
          style={{
            left: `${p.left}%`,
            bottom: `${p.bottom}%`,
            backgroundColor: p.color,
            opacity: 0.08,
            animationDelay: `${p.delay}s`,
            animationDuration: '3s',
          }}
        />
      ))}
    </>
  );
};

const PixelWorkspace: React.FC<PixelWorkspaceProps> = ({ agentStates }) => {
  // Mapping roles to fixed desk positions
  const getDeskStyle = (type: string) => {
    switch(type) {
      case 'analyst': return { left: '15%', top: '20%' };
      case 'hupu': return { left: '40%', top: '25%' };
      case 'creative': return { right: '15%', top: '20%' };
      case 'media': return { left: '50%', top: '35%', transform: 'translateX(-50%)' };
      default: return { left: '50%', top: '50%' };
    }
  };

  const getAgentName = (type: string) => {
    switch(type) {
      case 'analyst': return '数据分析师';
      case 'hupu': return '资深球迷';
      case 'creative': return '设计狮';
      case 'media': return '媒体记者';
      default: return 'Agent';
    }
  };

  return (
    <div className="absolute inset-0 pointer-events-none overflow-hidden">
      <PixelParticles count={12} />
      
      {agentStates.map((agent) => (
        <div 
          key={agent.type} 
          className={`absolute flex flex-col items-center transition-all duration-700 ${agent.state !== 'idle' ? 'scale-110 opacity-100 z-10' : 'scale-100 opacity-60 z-0'}`}
          style={getDeskStyle(agent.type)}
        >
          {/* Desk in background */}
          <div className="absolute top-[32px] left-[-4px]">
            <PixelDesk x={0} y={0} scale={1} />
          </div>
          
          {/* Avatar Name Tag */}
          <div className="mb-2 bg-black/40 backdrop-blur-sm border border-white/10 text-[9px] text-[#A0A0A0] px-2 py-0.5 rounded shadow-lg">
            {getAgentName(agent.type)}
          </div>
          
          {/* Agent Avatar */}
          <PixelAvatar agentType={agent.type as any} state={agent.state as any} size={48} />
        </div>
      ))}

      <PixelBall x={30} y={60} />
      <PixelBall x={85} y={30} />
    </div>
  );
};

export default PixelWorkspace;
