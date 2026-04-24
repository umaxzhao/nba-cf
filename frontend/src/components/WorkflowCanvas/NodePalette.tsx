import React, { useState } from 'react';

interface NodePaletteProps {
  onAdd: (type: string) => void;
  contentLibraryCount?: number;
  onLoadTemplate?: () => void;
}

interface NodeDef {
  type: string;
  icon: string;
  label: string;
  color: string;
  desc: string;
}

const triggerNodes: NodeDef[] = [
  { type: 'manual_trigger', icon: 'ri-flashlight-line', label: '手动触发', color: '#F59E0B', desc: '一键执行工作流' },
  { type: 'schedule_trigger', icon: 'ri-timer-line', label: '定时触发', color: '#F59E0B', desc: '按 cron 定时运行' },
  { type: 'new_content_trigger', icon: 'ri-rss-line', label: '新内容触发', color: '#F59E0B', desc: '新内容到达时执行' },
];

const actionNodes: NodeDef[] = [
  { type: 'article_gen', icon: 'ri-article-line', label: '文案生成', color: '#6680FF', desc: 'AI 撰写文章' },
  { type: 'image_gen', icon: 'ri-image-line', label: '图片生成', color: '#6680FF', desc: 'AI 生成图片（信息图/海报）' },
  { type: 'video_gen', icon: 'ri-movie-line', label: '视频生成', color: '#6680FF', desc: 'AI 制作短视频' },
  { type: 'podcast_gen', icon: 'ri-mic-line', label: '播客生成', color: '#6680FF', desc: 'AI 生成播客音频' },
  { type: 'web_search', icon: 'ri-search-line', label: '网络搜索', color: '#6680FF', desc: '搜索互联网内容' },
  { type: 'ai_summarize', icon: 'ri-file-text-line', label: 'AI 摘要', color: '#6680FF', desc: '智能总结内容' },
  { type: 'data_query', icon: 'ri-database-line', label: '数据查询', color: '#6680FF', desc: '查询球员/球队/比赛' },
  { type: 'seo_titles', icon: 'ri-price-tag-3-line', label: 'SEO 标题', color: '#6680FF', desc: '生成多平台标题' },
  { type: 'highlight_detect', icon: 'ri-star-line', label: '高光检测', color: '#6680FF', desc: '检测比赛精彩时刻' },
];

const logicNodes: NodeDef[] = [
  { type: 'condition', icon: 'ri-git-branch-line', label: '条件分支', color: '#A78BFA', desc: 'If-Else 判断' },
  { type: 'switch_node', icon: 'ri-flow-chart', label: '多路分支', color: '#A78BFA', desc: '值匹配路由' },
  { type: 'merge', icon: 'ri-merge-cells', label: '合并', color: '#A78BFA', desc: '等待多路输入' },
  { type: 'delay', icon: 'ri-timer-2-line', label: '延迟', color: '#A78BFA', desc: '暂停指定时间' },
];

const outputNodes: NodeDef[] = [
  { type: 'save_to_db', icon: 'ri-save-line', label: '保存数据库', color: '#EF4444', desc: '保存结果到数据库' },
  { type: 'push_to_studio', icon: 'ri-send-plane', label: '推送到 Studio', color: '#EF4444', desc: '推送到产出中心' },
];

const NodePalette: React.FC<NodePaletteProps> = ({ onAdd, onLoadTemplate }) => {
  const [expanded, setExpanded] = useState(true);

  if (!expanded) {
    return (
      <div className="absolute top-4 left-4 z-10">
        <button
          onClick={() => setExpanded(true)}
          className="w-9 h-9 bg-[#141414]/90 backdrop-blur rounded-xl border border-white/10 flex items-center justify-center text-white/60 hover:text-white hover:bg-[#1A1A1A] transition-all"
        >
          <i className="ri-add-line text-sm"></i>
        </button>
      </div>
    );
  }

  return (
    <div className="absolute top-4 left-4 z-10 flex flex-col gap-2 max-h-[calc(100%-2rem)] overflow-y-auto custom-scrollbar w-[200px]">
      {/* Collapse button */}
      <button
        onClick={() => setExpanded(false)}
        className="self-end w-7 h-7 bg-[#141414]/90 backdrop-blur rounded-lg border border-white/10 flex items-center justify-center text-white/40 hover:text-white transition-all"
      >
        <i className="ri-subtract-line text-xs"></i>
      </button>

      {/* Trigger */}
      <div className="px-3 py-2 bg-[#141414]/90 backdrop-blur rounded-xl border border-white/5">
        <div className="text-[9px] text-[#F59E0B] font-medium mb-1.5">触发</div>
        <div className="space-y-1">
          {triggerNodes.map(item => (
            <button
              key={item.type}
              onClick={() => onAdd(item.type)}
              className="w-full flex items-center gap-2 px-2 py-1.5 rounded-lg hover:bg-[#F59E0B]/10 transition-colors text-left"
            >
              <i className={`${item.icon} text-xs`} style={{ color: item.color }}></i>
              <div className="min-w-0">
                <div className="text-[10px] font-medium text-white">{item.label}</div>
                <div className="text-[8px] text-[#555] truncate">{item.desc}</div>
              </div>
            </button>
          ))}
        </div>
      </div>

      {/* Action */}
      <div className="px-3 py-2 bg-[#141414]/90 backdrop-blur rounded-xl border border-white/5">
        <div className="text-[9px] text-[#6680FF] font-medium mb-1.5">处理</div>
        <div className="space-y-1">
          {actionNodes.map(item => (
            <button
              key={item.type}
              onClick={() => onAdd(item.type)}
              className="w-full flex items-center gap-2 px-2 py-1.5 rounded-lg hover:bg-white/5 transition-colors text-left"
            >
              <i className={`${item.icon} text-xs`} style={{ color: item.color }}></i>
              <div className="min-w-0">
                <div className="text-[10px] font-medium text-white">{item.label}</div>
                <div className="text-[8px] text-[#555] truncate">{item.desc}</div>
              </div>
            </button>
          ))}
        </div>
      </div>

      {/* Logic */}
      <div className="px-3 py-2 bg-[#141414]/90 backdrop-blur rounded-xl border border-white/5">
        <div className="text-[9px] text-[#A78BFA] font-medium mb-1.5">逻辑</div>
        <div className="space-y-1">
          {logicNodes.map(item => (
            <button
              key={item.type}
              onClick={() => onAdd(item.type)}
              className="w-full flex items-center gap-2 px-2 py-1.5 rounded-lg hover:bg-[#A78BFA]/10 transition-colors text-left"
            >
              <i className={`${item.icon} text-xs`} style={{ color: item.color }}></i>
              <div className="min-w-0">
                <div className="text-[10px] font-medium text-white">{item.label}</div>
                <div className="text-[8px] text-[#555] truncate">{item.desc}</div>
              </div>
            </button>
          ))}
        </div>
      </div>

      {/* Output */}
      <div className="px-3 py-2 bg-[#141414]/90 backdrop-blur rounded-xl border border-white/5">
        <div className="text-[9px] text-[#EF4444] font-medium mb-1.5">输出</div>
        <div className="space-y-1">
          {outputNodes.map(item => (
            <button
              key={item.type}
              onClick={() => onAdd(item.type)}
              className="w-full flex items-center gap-2 px-2 py-1.5 rounded-lg hover:bg-[#EF4444]/10 transition-colors text-left"
            >
              <i className={`${item.icon} text-xs`} style={{ color: item.color }}></i>
              <div className="min-w-0">
                <div className="text-[10px] font-medium text-white">{item.label}</div>
                <div className="text-[8px] text-[#555] truncate">{item.desc}</div>
              </div>
            </button>
          ))}
        </div>
      </div>

      {/* Templates */}
      {onLoadTemplate && (
        <button
          onClick={onLoadTemplate}
          className="px-3 py-2 bg-[#141414]/90 backdrop-blur rounded-xl border border-white/5 hover:border-white/10 transition-all text-left"
        >
          <div className="text-[9px] text-white/60 font-medium">模板库</div>
          <div className="text-[8px] text-[#555]">一键加载预设工作流</div>
        </button>
      )}
    </div>
  );
};

export default NodePalette;
