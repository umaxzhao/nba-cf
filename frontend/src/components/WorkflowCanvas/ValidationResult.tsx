import React from 'react';

export interface ValidationIssue {
  type: 'error' | 'warning';
  message: string;
  nodeId?: string;
}

interface ValidationResultProps {
  issues: ValidationIssue[];
  onClose: () => void;
  onFixNode: (nodeId: string) => void;
}

const ValidationResult: React.FC<ValidationResultProps> = ({ issues, onClose, onFixNode }) => {
  const errors = issues.filter(i => i.type === 'error');
  const warnings = issues.filter(i => i.type === 'warning');

  return (
    <div className="absolute top-16 left-1/2 -translate-x-1/2 z-20 w-[360px] bg-[#141414]/95 backdrop-blur rounded-2xl border border-white/10 overflow-hidden shadow-2xl animate-slide-up">
      {/* Header */}
      <div className="flex items-center justify-between p-3 border-b border-white/5">
        <div className="flex items-center gap-2">
          <i className="ri-shield-check-line text-sm text-[#A0A0A0]"></i>
          <span className="text-xs font-medium text-white">验证结果</span>
          {errors.length > 0 && (
            <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-[#EF4444]/20 text-[#EF4444]">{errors.length} 错误</span>
          )}
          {warnings.length > 0 && (
            <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-[#F59E0B]/20 text-[#F59E0B]">{warnings.length} 警告</span>
          )}
        </div>
        <button onClick={onClose} className="w-6 h-6 flex items-center justify-center rounded-lg text-white/40 hover:text-white hover:bg-white/10 transition-all">
          <i className="ri-close-line text-xs"></i>
        </button>
      </div>

      {/* Issues List */}
      <div className="max-h-[300px] overflow-y-auto custom-scrollbar p-3 space-y-2">
        {errors.length === 0 && warnings.length === 0 && (
          <div className="flex flex-col items-center py-6 text-[#10B981]">
            <i className="ri-checkbox-circle-line text-2xl mb-1"></i>
            <span className="text-[11px]">验证通过，工作流无问题</span>
          </div>
        )}
        {issues.map((issue, i) => (
          <div
            key={i}
            className={`flex items-start gap-2 p-2.5 rounded-xl border ${
              issue.type === 'error'
                ? 'bg-[#EF4444]/5 border-[#EF4444]/20'
                : 'bg-[#F59E0B]/5 border-[#F59E0B]/20'
            }`}
          >
            <i
              className={`mt-0.5 text-xs ${
                issue.type === 'error' ? 'ri-error-warning-line text-[#EF4444]' : 'ri-alert-line text-[#F59E0B]'
              }`}
            ></i>
            <div className="flex-1 min-w-0">
              <div className="text-[11px] text-white/90">{issue.message}</div>
              {issue.nodeId && (
                <button
                  onClick={() => onFixNode(issue.nodeId!)}
                  className="text-[10px] text-[#6680FF] hover:text-[#8899FF] mt-1 transition-colors"
                >
                  定位到节点
                </button>
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};

export default ValidationResult;
