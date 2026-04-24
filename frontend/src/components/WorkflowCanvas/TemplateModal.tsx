import React, { useState, useEffect, useCallback } from 'react';
import type { Node, Edge } from '@xyflow/react';

interface TemplateModalProps {
  onClose: () => void;
  onLoad: (nodes: Node[], edges: Edge[]) => void;
}

interface Template {
  id: string;
  name: string;
  description: string;
  icon: string;
  nodes: any[];
  edges: any[];
}

const TemplateModal: React.FC<TemplateModalProps> = ({ onClose, onLoad }) => {
  const [templates, setTemplates] = useState<Template[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch('/api/workflows/templates')
      .then(res => res.json())
      .then(data => { setTemplates(data.templates || []); setLoading(false); })
      .catch(() => setLoading(false));
  }, []);

  const handleLoad = useCallback(async (template: Template) => {
    // Create a workflow from template on the backend
    try {
      const res = await fetch(`/api/workflows/templates/${template.id}`, { method: 'POST' });
      const data = await res.json();
      if (data.id) {
        // Load the nodes and edges from the template directly
        const nodes: Node[] = template.nodes.map(n => ({
          id: n.id,
          type: n.type,
          position: n.position,
          data: n.data,
        }));
        const edges: Edge[] = template.edges.map(e => ({
          id: e.id,
          source: e.source,
          target: e.target,
          animated: e.animated,
        }));
        onLoad(nodes, edges);
        onClose();
      }
    } catch { /* ignore */ }
  }, [onLoad, onClose]);

  return (
    <div className="absolute inset-0 z-[50] flex items-center justify-center" onClick={onClose}>
      <div className="absolute inset-0 bg-black/50 backdrop-blur-sm" />
      <div className="relative w-[480px] bg-[#141414] border border-white/10 rounded-2xl shadow-2xl overflow-hidden animate-slide-up" onClick={e => e.stopPropagation()}>
        {/* Header */}
        <div className="flex items-center justify-between p-4 border-b border-white/5">
          <div className="flex items-center gap-2">
            <i className="ri-file-copy-line text-sm text-[#6680FF]"></i>
            <span className="text-sm font-medium text-white">工作流模板</span>
          </div>
          <button onClick={onClose} className="w-7 h-7 flex items-center justify-center rounded-lg text-white/40 hover:text-white hover:bg-white/10 transition-all">
            <i className="ri-close-line text-sm"></i>
          </button>
        </div>

        {/* Template List */}
        <div className="p-4 space-y-3 max-h-[60vh] overflow-y-auto custom-scrollbar">
          {loading ? (
            <div className="flex items-center justify-center py-12 text-[11px] text-[#666666]">加载中...</div>
          ) : templates.length === 0 ? (
            <div className="flex items-center justify-center py-12 text-[11px] text-[#444444]">暂无模板</div>
          ) : (
            templates.map(tpl => (
              <button
                key={tpl.id}
                onClick={() => handleLoad(tpl)}
                className="w-full text-left p-4 bg-[#1A1A1A] rounded-xl border border-white/5 hover:border-white/10 transition-all group"
              >
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-[#6680FF]/10 flex items-center justify-center">
                    <i className={tpl.icon} style={{ fontSize: '18px', color: '#6680FF' }}></i>
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="text-[13px] font-medium text-white group-hover:text-[#6680FF] transition-colors">{tpl.name}</div>
                    <div className="text-[10px] text-[#555] mt-0.5">{tpl.description}</div>
                  </div>
                  <i className="ri-arrow-right-s-line text-white/20 group-hover:text-white/60 transition-colors"></i>
                </div>
                {/* Preview nodes count */}
                <div className="flex items-center gap-1.5 mt-2">
                  {tpl.nodes.map((n, i) => (
                    <span key={i} className="text-[8px] px-1.5 py-0.5 rounded bg-white/5 text-[#666666]">
                      {n.data?.label?.split(' ').slice(1).join(' ') || n.type}
                    </span>
                  ))}
                </div>
              </button>
            ))
          )}
        </div>
      </div>
    </div>
  );
};

export default TemplateModal;
