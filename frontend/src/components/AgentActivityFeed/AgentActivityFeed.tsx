import React, { useEffect, useState } from 'react';

interface Activity {
  id: string;
  agentType: string;
  action: string;
  taskId: string | null;
  status: string;
  details: Record<string, unknown>;
  createdAt: string;
}

const agentLabels: Record<string, string> = {
  crawler: '爬虫',
  editor: '编辑',
  posterDesigner: '设计狮',
  podcastScripter: '播客',
  system: '系统',
};

const agentColors: Record<string, string> = {
  crawler: '#6680FF',
  editor: '#10B981',
  posterDesigner: '#A78BFA',
  podcastScripter: '#FF6B35',
  system: '#666666',
};

const actionLabels: Record<string, string> = {
  discover: '发现选题',
  claim_task: '领取任务',
  complete_task: '完成任务',
  fail_task: '任务失败',
  publish: '已发布',
};

interface AgentActivityFeedProps {
  maxItems?: number;
}

const AgentActivityFeed: React.FC<AgentActivityFeedProps> = ({ maxItems = 10 }) => {
  const [activities, setActivities] = useState<Activity[]>([]);

  useEffect(() => {
    const fetchActivities = () => {
      fetch(`/api/agents/activities?limit=${maxItems * 2}`)
        .then(r => r.json())
        .then(d => setActivities(d.activities || []))
        .catch(() => {});
    };
    fetchActivities();
    const interval = setInterval(fetchActivities, 8000);
    return () => clearInterval(interval);
  }, [maxItems]);

  // SSE for real-time
  useEffect(() => {
    const es = new EventSource('/api/agents/stream');
    es.onmessage = (event) => {
      try {
        const data = JSON.parse(event.data);
        if (data.type === 'activity') {
          setActivities(prev => [{
            id: `t-${Date.now()}`,
            agentType: data.agent,
            action: data.data?.action as string,
            taskId: data.data?.taskId as string | null,
            status: data.data?.status as string,
            details: (data.data?.details as Record<string, unknown>) || {},
            createdAt: new Date().toISOString(),
          }, ...prev].slice(0, maxItems * 3));
        }
      } catch { /* ignore */ }
    };
    return () => es.close();
  }, []);

  return (
    <div className="space-y-1.5">
      {activities.slice(0, maxItems).map(activity => {
        const color = agentColors[activity.agentType] || '#666666';
        const label = agentLabels[activity.agentType] || activity.agentType;
        const actionLabel = actionLabels[activity.action] || activity.action;

        return (
          <div key={activity.id} className="flex items-center gap-2 text-[9px] text-[#A0A0A0] group">
            <div className="w-1.5 h-1.5 rounded-full shrink-0" style={{ backgroundColor: color }} />
            <span style={{ color }} className="font-medium shrink-0">{label}</span>
            <span className="shrink-0">{actionLabel}</span>
            {(activity.details as any)?.title && (
              <span className="text-[#666666] truncate max-w-[100px]">{(activity.details as any).title}</span>
            )}
            <span className="ml-auto text-[#444444] shrink-0 group-hover:text-[#666666] transition-colors">
              {getTimeAgo(activity.createdAt)}
            </span>
          </div>
        );
      })}
      {activities.length === 0 && (
        <div className="text-center py-6">
          <i className="ri-robot-line text-xl text-[#333333] mb-2 block"></i>
          <div className="text-[10px] text-[#666666]">等待 Agent 活动...</div>
        </div>
      )}
    </div>
  );
};

function getTimeAgo(iso: string): string {
  const s = Math.floor((Date.now() - new Date(iso).getTime()) / 1000);
  if (s < 0) return '刚刚';
  if (s < 60) return `${s}秒前`;
  const m = Math.floor(s / 60);
  if (m < 60) return `${m}分钟前`;
  return `${Math.floor(m / 60)}小时前`;
}

export default AgentActivityFeed;
