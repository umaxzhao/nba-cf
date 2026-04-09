import { prisma } from './database';

export interface SoulConfig {
  taskScope: string[];
  skills: string[];
  behaviorRules: string;
  customPrompt: string;
  enabled: boolean;
  intervalMs: number;
}

const defaultSoul: SoulConfig = {
  taskScope: [],
  skills: [],
  behaviorRules: '',
  customPrompt: '',
  enabled: true,
  intervalMs: 0,
};

export async function getSoulConfig(agentType: string): Promise<SoulConfig> {
  const record = await prisma.agentMemory.findUnique({ where: { agentType } });
  if (!record) return { ...defaultSoul };
  const data = record.data as Record<string, unknown>;
  return {
    taskScope: (data.taskScope as string[]) || defaultSoul.taskScope,
    skills: (data.skills as string[]) || defaultSoul.skills,
    behaviorRules: (data.behaviorRules as string) || defaultSoul.behaviorRules,
    customPrompt: (data.customPrompt as string) || defaultSoul.customPrompt,
    enabled: (data.enabled as boolean) ?? defaultSoul.enabled,
    intervalMs: (data.intervalMs as number) || defaultSoul.intervalMs,
  };
}

export async function updateSoulConfig(agentType: string, updates: Partial<SoulConfig>): Promise<SoulConfig> {
  const current = await getSoulConfig(agentType);
  const updated = { ...current, ...updates };
  await prisma.agentMemory.upsert({
    where: { agentType },
    create: { agentType, data: updated as object },
    update: { data: updated as object },
  });
  return updated;
}
