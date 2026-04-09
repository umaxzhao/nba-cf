import React, { useState, useEffect } from 'react';

export type AgentState = 'idle' | 'thinking' | 'working';

interface PixelAvatarProps {
  agentType: 'analyst' | 'hupu' | 'creative' | 'media';
  state?: AgentState;
  size?: number;
}

// Pixel art rendered as CSS grid of colored squares
const analystPixels = [
  // Glasses + serious face, blue theme
  '  ####  ',
  ' #....# ',
  '#.#..#.#',
  '#.#..#.#',
  '#......#',
  ' #....# ',
  '  ####  ',
  '   ##   ',
];

const hupuPixels = [
  // Casual smiley, orange theme
  '  ####  ',
  ' #....# ',
  '#.##.##.#',
  '#......#',
  '#..##..#',
  ' #....# ',
  '  ####  ',
  '   ##   ',
];

const creativePixels = [
  // Headphones, purple theme
  '  ####  ',
  ' #....# ',
  '##.#..#.#',
  '#.#..#.#',
  '#......#',
  ' #....# ',
  '  ####  ',
  ' ##  ## ',
];

const mediaPixels = [
  // Mic + press badge, green theme
  '  ####  ',
  ' #....# ',
  '#.#..#.#',
  '#......#',
  '#..##..#',
  ' #....# ',
  '  ####  ',
  '   ||   ',
];

const pixelMap: Record<string, string[]> = {
  analyst: analystPixels,
  hupu: hupuPixels,
  creative: creativePixels,
  media: mediaPixels,
};

const agentColors: Record<string, string> = {
  analyst: '#6680FF',
  hupu: '#FF6B35',
  creative: '#A78BFA',
  media: '#10B981',
};

const PixelAvatar: React.FC<PixelAvatarProps> = ({ agentType, state = 'idle', size = 32 }) => {
  const [frame, setFrame] = useState(0);
  const pixels = pixelMap[agentType];
  const color = agentColors[agentType];

  useEffect(() => {
    if (state === 'thinking') {
      const interval = setInterval(() => setFrame(f => (f + 1) % 4), 500);
      return () => clearInterval(interval);
    }
    if (state === 'working') {
      const interval = setInterval(() => setFrame(f => (f + 1) % 2), 300);
      return () => clearInterval(interval);
    }
  }, [state]);

  const rows = pixels.length;
  const cols = Math.max(...pixels.map(r => r.length));
  const pxSize = Math.max(1, Math.floor(size / Math.max(rows, cols)));

  return (
    <div className="relative inline-block" style={{ width: size, height: size }}>
      {/* Pixel art container */}
      <div
        className="relative"
        style={{
          width: cols * pxSize,
          height: rows * pxSize,
          imageRendering: 'pixelated',
        }}
      >
        {pixels.map((row, y) =>
          row.split('').map((char, x) => {
            if (char === ' ' || char === '.') return null;
            // Add subtle animation for thinking/working states
            let opacity = 1;
            if (state === 'thinking') {
              opacity = (x + y + frame) % 3 === 0 ? 0.6 : 1;
            }
            if (state === 'working') {
              opacity = frame % 2 === 0 ? 1 : 0.8;
            }
            return (
              <div
                key={`${x}-${y}`}
                style={{
                  position: 'absolute',
                  left: x * pxSize,
                  top: y * pxSize,
                  width: pxSize,
                  height: pxSize,
                  backgroundColor: color,
                  opacity,
                }}
              />
            );
          })
        )}
      </div>

      {/* State indicator dot */}
      {state !== 'idle' && (
        <div
          className={`absolute -top-0.5 -right-0.5 w-2 h-2 rounded-full ${
            state === 'thinking' ? 'animate-pulse' : 'animate-bounce'
          }`}
          style={{ backgroundColor: color }}
        />
      )}
    </div>
  );
};

export default PixelAvatar;
