import type { PipelineStatusInput, PipelineStatusResult, PipelineStep } from '../types.js';
import { PipelineStateManager } from '../pipeline/state.js';
import { logger } from '../utils/logger.js';

const ALL_STEPS: PipelineStep[] = [
  'scout_opportunity',
  'design_product',
  'generate_app',
  'deploy_app',
  'create_outreach',
  'find_leads',
  'activate_payments',
];

export async function pipelineStatus(
  input: PipelineStatusInput,
  stateManager: PipelineStateManager,
): Promise<PipelineStatusResult> {
  const { pipeline_id } = input;

  logger.info('Checking pipeline status', { pipeline_id });

  const pipeline = stateManager.getPipeline(pipeline_id);
  const stepRecords = stateManager.getStepRecords(pipeline_id);

  const steps: PipelineStatusResult['steps'] = ALL_STEPS.map(step => {
    const record = stepRecords.find(r => r.step === step);
    if (record) {
      return {
        step,
        status: record.status as 'pending' | 'running' | 'completed' | 'failed' | 'skipped',
        started_at: record.started_at || undefined,
        completed_at: record.completed_at || undefined,
        cost_usd: record.cost_usd,
        duration_ms: record.duration_ms,
        error: record.error || undefined,
      };
    }
    return {
      step,
      status: 'pending' as const,
      cost_usd: 0,
      duration_ms: 0,
    };
  });

  const result: PipelineStatusResult = {
    pipeline_id,
    status: pipeline.status,
    created_at: pipeline.created_at,
    updated_at: pipeline.updated_at,
    steps,
    total_cost_usd: pipeline.total_cost_usd,
    total_duration_ms: pipeline.total_duration_ms,
    deployment_url: pipeline.artifacts.deployment?.url,
    leads_found: pipeline.artifacts.leads?.total_found,
    outreach_generated: !!pipeline.artifacts.outreach,
    payments_active: !!pipeline.artifacts.payments,
  };

  return result;
}
