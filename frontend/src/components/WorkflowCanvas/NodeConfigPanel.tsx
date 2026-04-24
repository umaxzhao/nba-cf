import React, { useState, useEffect } from 'react';
import type { Node, Edge } from '@xyflow/react';

interface NodeConfigPanelProps {
  node: Node | null;
  onClose: () => void;
  onConfigChange: (nodeId: string, config: Record<string, unknown>) => void;
  onGenerate: (nodeId: string) => void;
  generating: boolean;
  hasUpstreamContent: boolean;
  upstreamContent?: string;
  hasContentLibrarySelection?: boolean;
  contentLibrarySourceCount?: number;
  selectedSourceKeys?: string[];
  onDuplicate?: (nodeId: string) => void;
  onDelete?: (nodeId: string) => void;
  nodes?: Node[];
  edges?: Edge[];
}

interface OptionItem { id: string; title: string; desc: string; }

const articleStyles: OptionItem[] = [
  { id: 'default', title: '专业分析', desc: '结构清晰，数据详实' },
  { id: 'hupu', title: '虎扑风格', desc: '接地气，有梗有趣' },
  { id: 'espn', title: 'ESPN深度', desc: '结构严谨，数据专业' },
  { id: 'viral', title: '爆款文案', desc: '开头抓眼球，信息密度高' },
];

const platforms: OptionItem[] = [
  { id: 'xiaohongshu', title: '小红书', desc: '3:4 竖版' },
  { id: 'douyin', title: '抖音', desc: '9:16 全屏' },
  { id: 'x', title: 'X/Twitter', desc: '16:9 横版' },
  { id: 'weibo', title: '微博', desc: '9:16 竖版' },
];

const queryTypes: OptionItem[] = [
  { id: 'players', title: '球员', desc: '球员列表与数据' },
  { id: 'teams', title: '球队', desc: '球队信息' },
  { id: 'games', title: '比赛', desc: '比赛数据' },
];

const NodeConfigPanel: React.FC<NodeConfigPanelProps> = ({
  node, onClose, onConfigChange, onGenerate, generating,
  hasContentLibrarySelection = false, contentLibrarySourceCount = 0,
  onDuplicate, onDelete, nodes = [], edges = []
}) => {
  const [localConfig, setLocalConfig] = useState<Record<string, any>>({});

  useEffect(() => {
    if (!node) return;
    const data = node.data as any;
    setLocalConfig(data.config || {});
  }, [node?.id]);

  if (!node) return null;

  const data = node.data as any;
  const nodeType = data.nodeType as string;
  const category = nodeType.includes('trigger') ? 'trigger'
    : ['save_to_db', 'push_to_studio'].includes(nodeType) ? 'output'
    : ['condition', 'switch_node', 'merge', 'delay'].includes(nodeType) ? 'logic'
    : 'action';

  // Gather upstream content info
  const upstreamEdges = edges.filter(e => e.target === node.id);
  const upstreamNodes = upstreamEdges.map(e => nodes.find(n => n.id === e.source)).filter(Boolean);
  const upstreamContent = upstreamNodes
    .map(n => (n?.data as any)?.result?.title || (n?.data as any)?.result?.summary || '')
    .filter(Boolean)
    .join('\n\n');
  const hasUpstream = upstreamContent.length > 0;

  // Trigger & output nodes: minimal config
  if (category === 'trigger' || category === 'output') {
    return (
      <div className="absolute top-4 right-4 bottom-4 z-10 w-[280px] bg-[#141414]/95 backdrop-blur rounded-2xl border border-white/10 overflow-hidden flex flex-col animate-slide-up">
        <div className="flex items-center justify-between p-4 border-b border-white/5">
          <span className="text-sm font-medium text-white">{data.label || nodeType}</span>
          <button onClick={onClose} className="w-7 h-7 flex items-center justify-center rounded-lg text-white/40 hover:text-white hover:bg-white/10 transition-all">
            <i className="ri-close-line text-sm"></i>
          </button>
        </div>
        <div className="flex-1 flex items-center justify-center text-[11px] text-[#555]">
          {category === 'trigger' ? '工作流入口节点' : '工作流出口节点'}
        </div>
        {nodeType === 'manual_trigger' && (
          <div className="p-4 border-t border-white/5">
            <button
              onClick={() => onGenerate(node.id)}
              className="w-full py-3 rounded-xl text-sm font-semibold bg-white text-[#0A0A0A] hover:opacity-90 transition-all"
            >
              <i className="ri-play-line mr-1"></i> 执行工作流
            </button>
          </div>
        )}
      </div>
    );
  }

  // Logic nodes
  if (category === 'logic') {
    return (
      <div className="absolute top-4 right-4 bottom-4 z-10 w-[300px] bg-[#141414]/95 backdrop-blur rounded-2xl border border-white/10 overflow-hidden flex flex-col animate-slide-up">
        <div className="flex items-center justify-between p-4 border-b border-white/5">
          <span className="text-sm font-medium text-white">{data.label || nodeType}</span>
          <button onClick={onClose} className="w-7 h-7 flex items-center justify-center rounded-lg text-white/40 hover:text-white hover:bg-white/10 transition-all">
            <i className="ri-close-line text-sm"></i>
          </button>
        </div>
        <div className="flex-1 overflow-y-auto custom-scrollbar p-4 space-y-4">
          {nodeType === 'condition' && (
            <div>
              <div className="text-[12px] font-medium text-white/40 mb-2">条件表达式</div>
              <p className="text-[9px] text-[#444444] mb-2">格式: 字段名 操作符 值</p>
              <input
                type="text"
                value={localConfig.condition || ''}
                onChange={e => { setLocalConfig(p => ({ ...p, condition: e.target.value })); onConfigChange(node.id, { condition: e.target.value }); }}
                placeholder="例如: score > 100"
                className="w-full bg-[#1A1A1A] rounded-lg px-3 py-2 text-[11px] text-white outline-none placeholder:text-[#444444] border border-white/5 font-mono"
              />
            </div>
          )}
          {nodeType === 'merge' && (
            <div>
              <div className="text-[12px] font-medium text-white/40 mb-2">合并模式</div>
              <div className="flex bg-[#1A1A1A] rounded-lg p-0.5">
                {['wait_all', 'wait_any'].map(m => (
                  <button key={m} onClick={() => { setLocalConfig(p => ({ ...p, mode: m })); onConfigChange(node.id, { mode: m }); }}
                    className={`flex-1 py-2 rounded-md text-[11px] font-medium transition-all ${localConfig.mode === m ? 'bg-white text-[#0A0A0A]' : 'text-white/30'}`}>
                    {m === 'wait_all' ? '等待全部' : '任一即可'}
                  </button>
                ))}
              </div>
            </div>
          )}
          {nodeType === 'delay' && (
            <div>
              <div className="text-[12px] font-medium text-white/40 mb-2">延迟时间</div>
              <div className="flex items-center gap-2">
                <input type="range" min="1000" max="30000" step="1000"
                  value={localConfig.delayMs || 5000}
                  onChange={e => { const v = parseInt(e.target.value); setLocalConfig(p => ({ ...p, delayMs: v })); onConfigChange(node.id, { delayMs: v }); }}
                  className="flex-1 accent-[#A78BFA]" />
                <span className="text-[11px] text-[#666666] w-16 text-right">{(localConfig.delayMs || 5000) / 1000}s</span>
              </div>
            </div>
          )}
          {nodeType === 'switch_node' && (
            <div>
              <div className="text-[12px] font-medium text-white/40 mb-2">匹配字段</div>
              <input type="text" value={localConfig.valueField || ''}
                onChange={e => { setLocalConfig(p => ({ ...p, valueField: e.target.value })); onConfigChange(node.id, { valueField: e.target.value }); }}
                placeholder="上游输出的字段名"
                className="w-full bg-[#1A1A1A] rounded-lg px-3 py-2 text-[11px] text-white outline-none placeholder:text-[#444444] border border-white/5 font-mono" />
            </div>
          )}
        </div>
      </div>
    );
  }

  // Action nodes config
  const renderActionConfig = () => {
    switch (nodeType) {
      case 'article_gen':
        return (
          <div>
            <div className="text-[12px] font-medium text-white/40 mb-3">文章风格</div>
            <div className="grid grid-cols-2 gap-2">
              {articleStyles.map(s => (
                <button key={s.id} onClick={() => { setLocalConfig(p => ({ ...p, style: s.id })); onConfigChange(node.id, { style: s.id }); }}
                  className={`p-3 rounded-xl text-left transition-all border ${localConfig.style === s.id ? 'bg-[#6680FF]/10 border-[#6680FF] text-white' : 'bg-[#1A1A1A] border-transparent text-[#A0A0A0] hover:text-white'}`}>
                  <div className="text-[12px] font-medium">{s.title}</div>
                  <div className="text-[10px] text-white/30 mt-0.5">{s.desc}</div>
                </button>
              ))}
            </div>
            {((data.sourceIds?.length || 0) > 0) ? (
              <div className="text-[11px] text-white/30 px-3 py-2 bg-[#1A1A1A] rounded-lg mt-3">
                <i className="ri-link mr-1"></i>已连接 {data.sourceIds.length} 个来源
              </div>
            ) : hasContentLibrarySelection ? (
              <div className="text-[11px] text-[#6680FF] px-3 py-2 bg-[#6680FF]/10 rounded-lg border border-[#6680FF]/20 mt-3">
                <i className="ri-checkbox-checked mr-1"></i>内容库已选 {contentLibrarySourceCount} 个素材
              </div>
            ) : (
              <div className="text-[11px] text-[#EF4444]/60 px-3 py-2 bg-[#EF4444]/10 rounded-lg border border-[#EF4444]/20 mt-3">
                <i className="ri-alert-line mr-1"></i>未选择素材
              </div>
            )}
          </div>
        );

      case 'poster_gen':
        return (
          <div>
            <div className="text-[12px] font-medium text-white/40 mb-3">发布平台</div>
            <div className="grid grid-cols-2 gap-2">
              {platforms.map(p => (
                <button key={p.id} onClick={() => { setLocalConfig(p => ({ ...p, platform: p.id })); onConfigChange(node.id, { platform: p.id }); }}
                  className={`p-3 rounded-xl text-left transition-all border ${localConfig.platform === p.id ? 'bg-[#6680FF]/10 border-[#6680FF] text-white' : 'bg-[#1A1A1A] border-transparent text-[#A0A0A0] hover:text-white'}`}>
                  <div className="text-[12px] font-medium">{p.title}</div>
                  <div className="text-[10px] text-white/30 mt-0.5">{p.desc}</div>
                </button>
              ))}
            </div>
          </div>
        );

      case 'podcast_gen':
        return (
          <div>
            <div className="text-[12px] font-medium text-white/40 mb-3">节目形式</div>
            <div className="text-[11px] text-white/30 px-3 py-2 bg-[#1A1A1A] rounded-lg">
              <i className="ri-link mr-1"></i>需要上游文章节点输出
            </div>
          </div>
        );

      case 'video_gen':
        return (
          <div>
            <div className="text-[12px] font-medium text-white/40 mb-3">发布平台</div>
            <div className="grid grid-cols-2 gap-2">
              {platforms.map(p => (
                <button key={p.id} onClick={() => { setLocalConfig(p => ({ ...p, platform: p.id })); onConfigChange(node.id, { platform: p.id }); }}
                  className={`p-3 rounded-xl text-left transition-all border ${localConfig.platform === p.id ? 'bg-[#6680FF]/10 border-[#6680FF] text-white' : 'bg-[#1A1A1A] border-transparent text-[#A0A0A0] hover:text-white'}`}>
                  <div className="text-[12px] font-medium">{p.title}</div>
                  <div className="text-[10px] text-white/30 mt-0.5">{p.desc}</div>
                </button>
              ))}
            </div>
          </div>
        );

      case 'web_search':
        return (
          <div>
            <div className="text-[12px] font-medium text-white/40 mb-2">搜索关键词</div>
            <input type="text" value={localConfig.query || ''}
              onChange={e => { setLocalConfig(p => ({ ...p, query: e.target.value })); onConfigChange(node.id, { query: e.target.value }); }}
              placeholder="输入搜索关键词..."
              className="w-full bg-[#1A1A1A] rounded-lg px-3 py-2 text-[11px] text-white outline-none placeholder:text-[#444444] border border-white/5" />
            <div className="text-[12px] font-medium text-white/40 mb-2 mt-3">结果数量</div>
            <input type="number" value={localConfig.limit || 5} min="1" max="20"
              onChange={e => { setLocalConfig(p => ({ ...p, limit: parseInt(e.target.value) })); onConfigChange(node.id, { limit: parseInt(e.target.value) }); }}
              className="w-full bg-[#1A1A1A] rounded-lg px-3 py-2 text-[11px] text-white outline-none border border-white/5" />
          </div>
        );

      case 'data_query':
        return (
          <div>
            <div className="text-[12px] font-medium text-white/40 mb-3">查询类型</div>
            <div className="grid grid-cols-3 gap-2">
              {queryTypes.map(q => (
                <button key={q.id} onClick={() => { setLocalConfig(p => ({ ...p, queryType: q.id })); onConfigChange(node.id, { queryType: q.id }); }}
                  className={`p-3 rounded-xl text-center transition-all border ${localConfig.queryType === q.id ? 'bg-[#6680FF]/10 border-[#6680FF] text-white' : 'bg-[#1A1A1A] border-transparent text-[#A0A0A0] hover:text-white'}`}>
                  <div className="text-[12px] font-medium">{q.title}</div>
                </button>
              ))}
            </div>
          </div>
        );

      case 'highlight_detect':
        return (
          <div>
            <div className="text-[12px] font-medium text-white/40 mb-2">比赛 ID</div>
            <input type="text" value={localConfig.gameId || ''}
              onChange={e => { setLocalConfig(p => ({ ...p, gameId: e.target.value })); onConfigChange(node.id, { gameId: e.target.value }); }}
              placeholder="输入比赛 game_id..."
              className="w-full bg-[#1A1A1A] rounded-lg px-3 py-2 text-[11px] text-white outline-none placeholder:text-[#444444] border border-white/5 font-mono" />
          </div>
        );

      case 'seo_titles':
      case 'ai_summarize':
        return (
          <div className="text-[11px] text-white/30 px-3 py-2 bg-[#1A1A1A] rounded-lg">
            <i className="ri-information-line mr-1"></i>
            自动使用上游输出内容
          </div>
        );

      default:
        return (
          <div className="text-[11px] text-white/30 px-3 py-2 bg-[#1A1A1A] rounded-lg">
            <i className="ri-information-line mr-1"></i>无需配置
          </div>
        );
    }
  };

  return (
    <div className="absolute top-4 right-4 bottom-4 z-10 w-[300px] bg-[#141414]/95 backdrop-blur rounded-2xl border border-white/10 overflow-hidden flex flex-col animate-slide-up">
      {/* Header */}
      <div className="flex items-center justify-between p-4 border-b border-white/5">
        <span className="text-sm font-medium text-white">{data.label || nodeType}</span>
        <button onClick={onClose} className="w-7 h-7 flex items-center justify-center rounded-lg text-white/40 hover:text-white hover:bg-white/10 transition-all">
          <i className="ri-close-line text-sm"></i>
        </button>
      </div>

      {/* Config */}
      <div className="flex-1 overflow-y-auto custom-scrollbar p-4">
        {renderActionConfig()}
      </div>

      {/* Execute */}
      <div className="p-3 border-t border-white/5 space-y-2">
        <button onClick={() => onGenerate(node.id)} disabled={generating}
          className="w-full py-2.5 rounded-lg text-xs font-semibold bg-white text-[#0A0A0A] hover:opacity-90 transition-all disabled:opacity-40 disabled:cursor-not-allowed">
          {generating ? '执行中...' : '执行此节点'}
        </button>
        <div className="flex gap-2">
          {onDuplicate && (
            <button onClick={() => onDuplicate(node.id)}
              className="flex-1 py-2 rounded-lg text-[10px] text-white/60 bg-white/5 hover:bg-white/10 transition-all border border-white/5">
              <i className="ri-file-copy-line mr-1"></i>复制
            </button>
          )}
          {onDelete && (
            <button onClick={() => onDelete(node.id)}
              className="flex-1 py-2 rounded-lg text-[10px] text-[#EF4444]/80 bg-[#EF4444]/5 hover:bg-[#EF4444]/10 transition-all border border-[#EF4444]/10">
              <i className="ri-delete-bin-line mr-1"></i>删除
            </button>
          )}
        </div>
        {hasUpstream && (
          <div className="text-[9px] text-[#10B981]/60 px-2 py-1 bg-[#10B981]/5 rounded border border-[#10B981]/10 truncate">
            <i className="ri-arrow-down-line mr-1"></i>上游: {upstreamContent.slice(0, 50)}{upstreamContent.length > 50 ? '...' : ''}
          </div>
        )}
      </div>
    </div>
  );
};

export default NodeConfigPanel;
