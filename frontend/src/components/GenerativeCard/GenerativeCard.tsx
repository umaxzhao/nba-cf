import React from 'react';
import { GenerativeCard, DataComparisonCard, RadarChartCard, SummaryCard, TextCard } from '../../types';

interface GenerativeCardViewProps {
  card: GenerativeCard;
  onPushToStudio?: (card: GenerativeCard) => void;
}

const DataComparisonView: React.FC<{ card: DataComparisonCard }> = ({ card }) => {
  const maxVal = Math.max(...card.items.map(i => i.value), 1);

  return (
    <div className="space-y-3">
      {card.items.map((item, idx) => (
        <div key={idx} className="space-y-1">
          <div className="flex items-center justify-between text-[11px]">
            <span className="text-[#A0A0A0]">{item.label}</span>
            <span className="text-white font-mono">
              {item.value}{card.unit}
            </span>
          </div>
          <div className="h-1.5 bg-[#1A1A1A] rounded-full overflow-hidden">
            <div
              className="h-full rounded-full transition-all"
              style={{
                width: `${(item.value / maxVal) * 100}%`,
                backgroundColor: item.color || card.items[idx]?.color || '#6680FF'
              }}
            />
          </div>
        </div>
      ))}
    </div>
  );
};

const RadarChartView: React.FC<{ card: RadarChartCard }> = ({ card }) => {
  return (
    <div className="space-y-2">
      <div className="flex justify-center gap-3 flex-wrap">
        {card.metrics.map((m, idx) => (
          <div key={idx} className="text-center">
            <div className="text-[10px] text-[#666666]">{m.label}</div>
            <div className="text-sm font-bold text-[#6680FF]">
              {m.value}/{m.max}
            </div>
          </div>
        ))}
      </div>
      <div className="h-2 bg-[#1A1A1A] rounded-full overflow-hidden">
        <div
          className="h-full rounded-full bg-gradient-to-r from-[#6680FF] to-[#A78BFA]"
          style={{
            width: `${(card.metrics.reduce((a, m) => a + m.value / m.max, 0) / card.metrics.length) * 100}%`
          }}
        />
      </div>
      <div className="text-[10px] text-[#666666] text-center">综合效率</div>
    </div>
  );
};

const SummaryView: React.FC<{ card: SummaryCard }> = ({ card }) => {
  return (
    <ul className="space-y-2">
      {card.points.map((point, idx) => (
        <li key={idx} className="flex items-start gap-2 text-[12px] text-[#A0A0A0]">
          <span className="w-5 h-5 rounded-md bg-[#6680FF]/10 flex items-center justify-center shrink-0 text-[10px] text-[#6680FF] font-bold">
            {idx + 1}
          </span>
          <span className="leading-snug">{point}</span>
        </li>
      ))}
    </ul>
  );
};

const TextView: React.FC<{ card: TextCard }> = ({ card }) => {
  return (
    <div className="space-y-2">
      <p className="text-[12px] text-[#A0A0A0] leading-relaxed whitespace-pre-wrap">{card.content}</p>
      {card.action && (
        <div className="text-[10px] text-[#6680FF]">{card.action}</div>
      )}
    </div>
  );
};

const GenerativeCardView: React.FC<GenerativeCardViewProps> = ({ card, onPushToStudio }) => {
  const handleDragStart = (e: React.DragEvent) => {
    e.dataTransfer.setData('application/x-generative-card', JSON.stringify(card));
    e.dataTransfer.effectAllowed = 'copy';
  };

  const renderCard = () => {
    switch (card.type) {
      case 'data-comparison':
        return <DataComparisonView card={card} />;
      case 'radar-chart':
        return <RadarChartView card={card} />;
      case 'summary-card':
        return <SummaryView card={card} />;
      case 'text-card':
        return <TextView card={card} />;
      default:
        return null;
    }
  };

  const getCardIcon = () => {
    switch (card.type) {
      case 'data-comparison': return 'ri-bar-chart-line';
      case 'radar-chart': return 'ri-pie-chart-line';
      case 'heatmap': return 'ri-fire-line';
      case 'text-card': return 'ri-text';
      case 'summary-card': return 'ri-list-check';
      default: return 'ri-card-line';
    }
  };

  return (
    <div
      draggable
      onDragStart={handleDragStart}
      className="my-3 bg-[#1A1A1A] rounded-xl border border-white/5 overflow-hidden animate-slide-up cursor-grab active:cursor-grabbing hover:border-[#6680FF]/30 transition-colors"
    >
      <div className="flex items-center justify-between px-3 py-2 border-b border-white/5">
        <div className="flex items-center gap-2">
          <i className={`${getCardIcon()} text-sm text-[#6680FF]`}></i>
          <span className="text-[11px] font-medium text-[#A0A0A0]">{card.title}</span>
        </div>
        {onPushToStudio && (
          <button
            onClick={(e) => {
              e.stopPropagation();
              onPushToStudio(card);
            }}
            className="flex items-center gap-1 px-2 py-1 rounded-lg bg-[#6680FF]/10 text-[10px] text-[#6680FF] hover:bg-[#6680FF]/20 transition-all"
          >
            <i className="ri-pushpin-line text-xs"></i>
            Push to Studio
          </button>
        )}
      </div>
      <div className="p-3">
        {renderCard()}
      </div>
    </div>
  );
};

export default GenerativeCardView;
