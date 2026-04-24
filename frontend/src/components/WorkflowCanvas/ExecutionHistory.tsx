import React, { useState, useEffect, useCallback } from 'react';

interface ExecutionHistoryProps {
  workflowId: string;
  onClose: () => void;
}

interface RunRecord {
  id: string;
  workflowId: string;
  status: string;
  trigger: string;
  startedAt: string;
  completedAt: string | null;
  error: string | null;
}

interface NodeExecRecord {
  id: string;
  runId: string;
  nodeId: string;
  nodeType: string;
  status: string;
  inputData: any;
  outputData: any;
  error: string | null;
  startedAt: string;
  completedAt: string | null;
}

const statusColors: Record<string, string> = {
  running: '#F59E0B',
  completed: '#10B981',
  failed: '#EF4444',
  pending: '#666666',
};

const ExecutionHistory: React.FC<ExecutionHistoryProps> = ({ workflowId, onClose }) => {
  const [runs, setRuns] = useState<RunRecord[]>([]);
  const [selectedRun, setSelectedRun] = useState<string | null>(null);
  const [nodeExecs, setNodeExecs] = useState<NodeExecRecord[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchRuns = useCallback(async () => {
    try {
      const res = await fetch(`/api/workflows/${workflowId}/runs`);
      const data = await res.json();
      setRuns(data.runs || []);
    } catch { /* ignore */ }
    setLoading(false);
  }, [workflowId]);

  useEffect(() => { fetchRuns(); }, [fetchRuns]);

  const fetchRunDetail = useCallback(async (runId: string) => {
    setSelectedRun(runId);
    try {
      const res = await fetch(`/api/workflows/${workflowId}/runs/${runId}`);
      const data = await res.json();
      setNodeExecs(data.nodeExecutions || []);
    } catch { /* ignore */ }
  }, [workflowId]);

  const formatTime = (iso: string) => {
    const d = new Date(iso);
    return d.toLocaleString('zh-CN', { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit', second: '2-digit' });
  };

  const duration = (start: string, end: string | null) => {
    if (!end) return '执行中...';
    const ms = new Date(end).getTime() - new Date(start).getTime();
    if (ms < 1000) return `${ms}ms`;
    return `${(ms / 1000).toFixed(1)}s`;
  };

  return (
    <div className="absolute top-4 right-16 bottom-4 z-10 w-[360px] bg-[#141414]/95 backdrop-blur rounded-2xl border border-white/10 overflow-hidden flex flex-col animate-slide-up">
      {/* Header */}
      <div className="flex items-center justify-between p-4 border-b border-white/5">
        <div className="flex items-center gap-2">
          <i className="ri-history-line text-sm text-[#A0A0A0]"></i>
          <span className="text-sm font-medium text-white">执行历史</span>
        </div>
        <button onClick={onClose} className="w-7 h-7 flex items-center justify-center rounded-lg text-white/40 hover:text-white hover:bg-white/10 transition-all">
          <i className="ri-close-line text-sm"></i>
        </button>
      </div>

      {/* Run List */}
      <div className="flex-1 overflow-y-auto custom-scrollbar p-3 space-y-2">
        {loading ? (
          <div className="flex items-center justify-center py-12 text-[11px] text-[#666666]">加载中...</div>
        ) : runs.length === 0 ? (
          <div className="flex items-center justify-center py-12 text-[11px] text-[#444444]">暂无执行记录</div>
        ) : (
          <>
            {runs.map(run => (
              <button
                key={run.id}
                onClick={() => fetchRunDetail(run.id)}
                className={`w-full text-left p-3 rounded-xl border transition-all ${
                  selectedRun === run.id
                    ? 'bg-white/5 border-white/10'
                    : 'bg-[#1A1A1A] border-transparent hover:border-white/5'
                }`}
              >
                <div className="flex items-center justify-between mb-1">
                  <span className="text-[10px] font-medium text-white">
                    {run.trigger === 'manual' ? '手动执行' : run.trigger === 'schedule' ? '定时执行' : '自动触发'}
                  </span>
                  <span
                    className="text-[9px] px-1.5 py-0.5 rounded font-medium"
                    style={{ background: `${statusColors[run.status]}20`, color: statusColors[run.status] }}
                  >
                    {run.status === 'running' ? '执行中' : run.status === 'completed' ? '成功' : run.status === 'failed' ? '失败' : '待执行'}
                  </span>
                </div>
                <div className="text-[9px] text-[#555]">
                  {formatTime(run.startedAt)} · {duration(run.startedAt, run.completedAt)}
                </div>
                {run.error && (
                  <div className="text-[9px] text-[#EF4444] mt-1 truncate">{run.error}</div>
                )}
              </button>
            ))}
          </>
        )}
      </div>

      {/* Node Executions Detail */}
      {selectedRun && nodeExecs.length > 0 && (
        <div className="border-t border-white/5 p-3 max-h-[50%] overflow-y-auto custom-scrollbar">
          <div className="text-[10px] text-white/40 font-medium mb-2">节点执行详情</div>
          <div className="space-y-1.5">
            {nodeExecs.map(ne => (
              <div key={ne.id} className="p-2 bg-[#1A1A1A] rounded-lg">
                <div className="flex items-center justify-between">
                  <span className="text-[10px] text-white font-mono truncate flex-1">{ne.nodeId}</span>
                  <span
                    className="text-[8px] px-1.5 py-0.5 rounded ml-2"
                    style={{ background: `${statusColors[ne.status]}20`, color: statusColors[ne.status] }}
                  >
                    {ne.status === 'completed' ? '成功' : ne.status === 'failed' ? '失败' : '执行中'}
                  </span>
                </div>
                {ne.error && <div className="text-[9px] text-[#EF4444] mt-1">{ne.error}</div>}
                {ne.outputData && (
                  <div className="text-[9px] text-[#555] mt-1 font-mono truncate">
                    {ne.outputData.title || ne.outputData.summary || JSON.stringify(ne.outputData).slice(0, 80)}
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};

export default ExecutionHistory;
