export class PipelineError extends Error {
  constructor(
    message: string,
    public readonly code: string,
    public readonly step?: string,
    public readonly pipeline_id?: string,
  ) {
    super(message);
    this.name = 'PipelineError';
  }
}

export class PipelineNotFoundError extends PipelineError {
  constructor(pipeline_id: string) {
    super(`Pipeline ${pipeline_id} not found`, 'PIPELINE_NOT_FOUND', undefined, pipeline_id);
    this.name = 'PipelineNotFoundError';
  }
}

export class StepNotReadyError extends PipelineError {
  constructor(step: string, pipeline_id: string, reason: string) {
    super(`Step ${step} not ready for pipeline ${pipeline_id}: ${reason}`, 'STEP_NOT_READY', step, pipeline_id);
    this.name = 'StepNotReadyError';
  }
}

export class TierRestrictionError extends PipelineError {
  constructor(tool: string, requiredTier: string, currentTier: string) {
    super(
      `Tool "${tool}" requires tier "${requiredTier}" or higher. Current tier: "${currentTier}"`,
      'TIER_RESTRICTION',
      tool,
    );
    this.name = 'TierRestrictionError';
  }
}
