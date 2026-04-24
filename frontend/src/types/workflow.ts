// Workflow node types for WorkflowCanvas

export type WorkflowNodeType =
  // Trigger
  | 'manual_trigger' | 'schedule_trigger' | 'new_content_trigger'
  // Action
  | 'article_gen' | 'image_gen' | 'poster_gen' | 'video_gen' | 'podcast_gen'
  | 'web_search' | 'ai_summarize' | 'data_query' | 'seo_titles' | 'highlight_detect'
  // Logic
  | 'condition' | 'switch_node' | 'merge' | 'delay'
  // Output
  | 'save_to_db' | 'push_to_studio';

export type NodeCategory = 'trigger' | 'action' | 'logic' | 'output';

export const nodeCategoryMap: Record<string, NodeCategory> = {
  manual_trigger: 'trigger', schedule_trigger: 'trigger', new_content_trigger: 'trigger',
  article_gen: 'action', image_gen: 'action', poster_gen: 'action', video_gen: 'action', podcast_gen: 'action',
  web_search: 'action', ai_summarize: 'action', data_query: 'action', seo_titles: 'action', highlight_detect: 'action',
  condition: 'logic', switch_node: 'logic', merge: 'logic', delay: 'logic',
  save_to_db: 'output', push_to_studio: 'output',
};

export interface BaseNodeData {
  nodeType: WorkflowNodeType;
  label?: string;
}

export interface TriggerNodeData extends BaseNodeData {
  nodeType: 'manual_trigger' | 'schedule_trigger' | 'new_content_trigger';
  cron?: string;
}

export interface ActionNodeData extends BaseNodeData {
  nodeType: 'article_gen' | 'image_gen' | 'poster_gen' | 'video_gen' | 'podcast_gen' | 'web_search' | 'ai_summarize' | 'data_query' | 'seo_titles' | 'highlight_detect';
  config: Record<string, any>;
  status: 'idle' | 'generating' | 'completed' | 'failed';
  result?: Record<string, any>;
  sourceIds?: string[];
}

export interface LogicNodeData extends BaseNodeData {
  nodeType: 'condition' | 'switch_node' | 'merge' | 'delay';
  condition?: string;
  mode?: string;
  delayMs?: number;
  cases?: Record<string, string>;
}

export interface OutputNodeData extends BaseNodeData {
  nodeType: 'save_to_db' | 'push_to_studio';
  status: 'idle' | 'saving' | 'completed' | 'failed';
}

export interface InputNodeData {
  nodeType: 'input';
  sourceIds: string[];
  sourceCount: number;
}

export interface OutputSaveNodeData {
  nodeType: 'output';
  status: 'idle' | 'saving' | 'completed' | 'failed';
  savedCount: number;
}

export type AnyWorkflowNodeData =
  | BaseNodeData | TriggerNodeData | ActionNodeData | LogicNodeData | OutputNodeData
  | InputNodeData | OutputSaveNodeData;
