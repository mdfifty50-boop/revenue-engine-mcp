import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { PipelineStateManager } from '../src/pipeline/state.js';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';

let stateManager: PipelineStateManager;
let dbPath: string;

beforeEach(() => {
  dbPath = path.join(os.tmpdir(), `test-pipeline-${Date.now()}-${Math.random().toString(36).slice(2)}.db`);
  stateManager = new PipelineStateManager(dbPath);
});

afterEach(() => {
  stateManager.close();
  try { fs.unlinkSync(dbPath); } catch {}
  try { fs.unlinkSync(dbPath + '-wal'); } catch {}
  try { fs.unlinkSync(dbPath + '-shm'); } catch {}
});

describe('PipelineStateManager', () => {
  it('creates a new pipeline', () => {
    const pipeline = stateManager.createPipeline('builder');
    expect(pipeline.pipeline_id).toBeTruthy();
    expect(pipeline.status).toBe('active');
    expect(pipeline.tier).toBe('builder');
    expect(pipeline.total_cost_usd).toBe(0);
  });

  it('retrieves a pipeline by ID', () => {
    const created = stateManager.createPipeline('explorer');
    const retrieved = stateManager.getPipeline(created.pipeline_id);
    expect(retrieved.pipeline_id).toBe(created.pipeline_id);
    expect(retrieved.tier).toBe('explorer');
  });

  it('throws on non-existent pipeline', () => {
    expect(() => stateManager.getPipeline('non-existent-id')).toThrow('not found');
  });

  it('tracks step lifecycle: start -> complete', () => {
    const pipeline = stateManager.createPipeline('builder');
    stateManager.startStep(pipeline.pipeline_id, 'scout_opportunity', { niche: 'test' });

    const mid = stateManager.getPipeline(pipeline.pipeline_id);
    expect(mid.current_step).toBe('scout_opportunity');

    stateManager.completeStep(pipeline.pipeline_id, 'scout_opportunity', { result: 'ok' }, 0.5, 1000);

    const after = stateManager.getPipeline(pipeline.pipeline_id);
    expect(after.current_step).toBeNull();
    expect(after.total_cost_usd).toBe(0.5);
    expect(after.total_duration_ms).toBe(1000);
    expect(after.steps_completed).toContain('scout_opportunity');
  });

  it('handles step failure', () => {
    const pipeline = stateManager.createPipeline('builder');
    stateManager.startStep(pipeline.pipeline_id, 'deploy_app', {});
    stateManager.failStep(pipeline.pipeline_id, 'deploy_app', 'Build error');

    const after = stateManager.getPipeline(pipeline.pipeline_id);
    expect(after.status).toBe('failed');
  });

  it('updates artifacts', () => {
    const pipeline = stateManager.createPipeline('builder');
    stateManager.updateArtifacts(pipeline.pipeline_id, {
      opportunity_report: { pipeline_id: pipeline.pipeline_id, niche: 'test' } as any,
    });

    const after = stateManager.getPipeline(pipeline.pipeline_id);
    expect(after.artifacts.opportunity_report).toBeTruthy();
    expect(after.artifacts.opportunity_report?.niche).toBe('test');
  });

  it('retrieves step records', () => {
    const pipeline = stateManager.createPipeline('builder');
    stateManager.startStep(pipeline.pipeline_id, 'scout_opportunity', { niche: 'test' });
    stateManager.completeStep(pipeline.pipeline_id, 'scout_opportunity', {}, 0.1, 500);

    const records = stateManager.getStepRecords(pipeline.pipeline_id);
    expect(records.length).toBe(1);
    expect(records[0].step).toBe('scout_opportunity');
    expect(records[0].status).toBe('completed');
  });
});
