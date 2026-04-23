import Database from 'better-sqlite3';
import { v4 as uuidv4 } from 'uuid';
import path from 'node:path';
import fs from 'node:fs';
import type { PipelineState, PipelineStep, PipelineArtifacts, StepRecord } from '../types.js';
import { PipelineNotFoundError } from '../utils/errors.js';
import { logger } from '../utils/logger.js';

const SCHEMA = `
  CREATE TABLE IF NOT EXISTS pipelines (
    pipeline_id TEXT PRIMARY KEY,
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    updated_at TEXT NOT NULL DEFAULT (datetime('now')),
    status TEXT NOT NULL DEFAULT 'active',
    current_step TEXT,
    tier TEXT NOT NULL DEFAULT 'explorer',
    total_cost_usd REAL DEFAULT 0,
    total_duration_ms INTEGER DEFAULT 0,
    artifacts_json TEXT DEFAULT '{}'
  );

  CREATE TABLE IF NOT EXISTS pipeline_steps (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    pipeline_id TEXT NOT NULL,
    step TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'pending',
    started_at TEXT,
    completed_at TEXT,
    cost_usd REAL DEFAULT 0,
    duration_ms INTEGER DEFAULT 0,
    input_json TEXT,
    output_json TEXT,
    error TEXT,
    FOREIGN KEY (pipeline_id) REFERENCES pipelines(pipeline_id)
  );

  CREATE INDEX IF NOT EXISTS idx_pipeline_steps_pipeline_id
    ON pipeline_steps(pipeline_id);
`;

export class PipelineStateManager {
  private db: Database.Database;

  constructor(dbPath: string) {
    const dir = path.dirname(dbPath);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
    this.db = new Database(dbPath);
    this.db.pragma('journal_mode = WAL');
    this.db.pragma('foreign_keys = ON');
    this.db.exec(SCHEMA);
    logger.info('Pipeline state manager initialized', { dbPath });
  }

  createPipeline(tier: string = 'explorer'): PipelineState {
    const pipeline_id = uuidv4();
    const now = new Date().toISOString();

    this.db.prepare(`
      INSERT INTO pipelines (pipeline_id, created_at, updated_at, status, tier, artifacts_json)
      VALUES (?, ?, ?, 'active', ?, '{}')
    `).run(pipeline_id, now, now, tier);

    logger.info('Pipeline created', { pipeline_id, tier });

    return {
      pipeline_id,
      created_at: now,
      updated_at: now,
      status: 'active',
      current_step: null,
      steps_completed: [],
      total_cost_usd: 0,
      total_duration_ms: 0,
      tier: tier as PipelineState['tier'],
      artifacts: {},
    };
  }

  getPipeline(pipeline_id: string): PipelineState {
    const row = this.db.prepare('SELECT * FROM pipelines WHERE pipeline_id = ?').get(pipeline_id) as {
      pipeline_id: string;
      created_at: string;
      updated_at: string;
      status: string;
      current_step: string | null;
      tier: string;
      total_cost_usd: number;
      total_duration_ms: number;
      artifacts_json: string;
    } | undefined;

    if (!row) {
      throw new PipelineNotFoundError(pipeline_id);
    }

    const steps = this.db.prepare(
      "SELECT step FROM pipeline_steps WHERE pipeline_id = ? AND status = 'completed' ORDER BY id"
    ).all(pipeline_id) as { step: string }[];

    return {
      pipeline_id: row.pipeline_id,
      created_at: row.created_at,
      updated_at: row.updated_at,
      status: row.status as PipelineState['status'],
      current_step: row.current_step as PipelineStep | null,
      steps_completed: steps.map(s => s.step as PipelineStep),
      total_cost_usd: row.total_cost_usd,
      total_duration_ms: row.total_duration_ms,
      tier: row.tier as PipelineState['tier'],
      artifacts: JSON.parse(row.artifacts_json) as PipelineArtifacts,
    };
  }

  startStep(pipeline_id: string, step: PipelineStep, input: unknown): void {
    const now = new Date().toISOString();

    this.db.prepare(`
      INSERT INTO pipeline_steps (pipeline_id, step, status, started_at, input_json)
      VALUES (?, ?, 'running', ?, ?)
    `).run(pipeline_id, step, now, JSON.stringify(input));

    this.db.prepare(`
      UPDATE pipelines SET current_step = ?, updated_at = ? WHERE pipeline_id = ?
    `).run(step, now, pipeline_id);
  }

  completeStep(pipeline_id: string, step: PipelineStep, output: unknown, cost_usd: number, duration_ms: number): void {
    const now = new Date().toISOString();

    this.db.prepare(`
      UPDATE pipeline_steps
      SET status = 'completed', completed_at = ?, output_json = ?, cost_usd = ?, duration_ms = ?
      WHERE pipeline_id = ? AND step = ? AND status = 'running'
    `).run(now, JSON.stringify(output), cost_usd, duration_ms, pipeline_id, step);

    this.db.prepare(`
      UPDATE pipelines
      SET updated_at = ?,
          total_cost_usd = total_cost_usd + ?,
          total_duration_ms = total_duration_ms + ?,
          current_step = NULL
      WHERE pipeline_id = ?
    `).run(now, cost_usd, duration_ms, pipeline_id);
  }

  failStep(pipeline_id: string, step: PipelineStep, error: string): void {
    const now = new Date().toISOString();

    this.db.prepare(`
      UPDATE pipeline_steps
      SET status = 'failed', completed_at = ?, error = ?
      WHERE pipeline_id = ? AND step = ? AND status = 'running'
    `).run(now, error, pipeline_id, step);

    this.db.prepare(`
      UPDATE pipelines SET status = 'failed', updated_at = ?, current_step = NULL WHERE pipeline_id = ?
    `).run(now, pipeline_id);
  }

  updateArtifacts(pipeline_id: string, artifacts: Partial<PipelineArtifacts>): void {
    const current = this.getPipeline(pipeline_id);
    const merged = { ...current.artifacts, ...artifacts };
    const now = new Date().toISOString();

    this.db.prepare(`
      UPDATE pipelines SET artifacts_json = ?, updated_at = ? WHERE pipeline_id = ?
    `).run(JSON.stringify(merged), now, pipeline_id);
  }

  getStepRecords(pipeline_id: string): StepRecord[] {
    return this.db.prepare(
      'SELECT * FROM pipeline_steps WHERE pipeline_id = ? ORDER BY id'
    ).all(pipeline_id) as StepRecord[];
  }

  completePipeline(pipeline_id: string): void {
    const now = new Date().toISOString();
    this.db.prepare(`
      UPDATE pipelines SET status = 'completed', updated_at = ? WHERE pipeline_id = ?
    `).run(now, pipeline_id);
  }

  close(): void {
    this.db.close();
  }
}
