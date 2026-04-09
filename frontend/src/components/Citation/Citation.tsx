import React from 'react';
import { Citation } from '../../types';

interface CitationBadgeProps {
  citation: Citation;
  onHover?: (citation: Citation | null) => void;
  onClick?: (citation: Citation) => void;
}

const CitationBadge: React.FC<CitationBadgeProps> = ({ citation, onHover, onClick }) => {
  return (
    <span
      className="inline-flex items-center justify-center w-4 h-4 rounded bg-[#6680FF]/20 text-[9px] text-[#6680FF] font-medium cursor-pointer hover:bg-[#6680FF]/40 transition-colors align-super"
      onMouseEnter={() => onHover?.(citation)}
      onMouseLeave={() => onHover?.(null)}
      onClick={() => onClick?.(citation)}
    >
      {citation.index}
    </span>
  );
};

export default CitationBadge;
