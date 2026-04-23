import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { PipelineStateManager } from '../src/pipeline/state.js';
import { scoutOpportunity } from '../src/tools/scout-opportunity.js';
import { designProduct } from '../src/tools/design-product.js';
import { generateApp } from '../src/tools/generate-app.js';
import { deployApp } from '../src/tools/deploy-app.js';
import { createOutreach } from '../src/tools/create-outreach.js';
import { findLeads } from '../src/tools/find-leads.js';
import { activatePayments } from '../src/tools/activate-payments.js';
import { pipelineStatus } from '../src/tools/pipeline-status.js';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';

let stateManager: PipelineStateManager;
let dbPath: string;

beforeEach(() => {
  dbPath = path.join(os.tmpdir(), `test-tools-${Date.now()}-${Math.random().toString(36).slice(2)}.db`);
  stateManager = new PipelineStateManager(dbPath);
});

afterEach(() => {
  stateManager.close();
  try { fs.unlinkSync(dbPath); } catch {}
  try { fs.unlinkSync(dbPath + '-wal'); } catch {}
  try { fs.unlinkSync(dbPath + '-shm'); } catch {}
});

describe('scout_opportunity', () => {
  it('scouts a niche and returns an opportunity report', async () => {
    const result = await scoutOpportunity({
      niche: 'e-invoicing for Saudi SMBs',
      region: 'saudi',
    }, stateManager);

    expect(result.pipeline_id).toBeTruthy();
    expect(result.niche).toBe('e-invoicing for Saudi SMBs');
    expect(result.region).toBe('saudi');
    expect(result.market_size.tam_usd).toBeGreaterThan(0);
    expect(result.market_size.sam_usd).toBeGreaterThan(0);
    expect(result.competitors.length).toBeGreaterThan(0);
    expect(result.demand_signals.length).toBeGreaterThan(0);
    expect(result.regulatory_context).toBeTruthy();
    expect(['go', 'caution', 'no_go']).toContain(result.go_no_go);
  });

  it('handles global (non-GCC) region', async () => {
    const result = await scoutOpportunity({
      niche: 'project management tools',
      region: 'global',
    }, stateManager);

    expect(result.regulatory_context).toBeUndefined();
    expect(result.market_size.tam_usd).toBeGreaterThan(0);
  });
});

describe('design_product', () => {
  it('designs a product from pipeline opportunity report', async () => {
    const scout = await scoutOpportunity({
      niche: 'fintech for Kuwait',
      region: 'kuwait',
    }, stateManager);

    const result = await designProduct({
      pipeline_id: scout.pipeline_id,
    }, stateManager);

    expect(result.pipeline_id).toBe(scout.pipeline_id);
    expect(result.product_name).toBeTruthy();
    expect(result.tagline).toBeTruthy();
    expect(result.features.length).toBeGreaterThan(0);
    expect(result.pages.length).toBeGreaterThan(0);
    expect(result.pricing_model.tiers.length).toBeGreaterThan(0);
    expect(result.tech_stack.framework).toContain('Next');
  });

  it('designs from manual brief', async () => {
    const result = await designProduct({
      manual_brief: {
        product_name: 'TestApp',
        description: 'A test application',
        target_audience: 'Developers',
        key_features: ['Dashboard', 'Analytics'],
      },
    }, stateManager);

    expect(result.product_name).toBe('TestApp');
    expect(result.features.length).toBeGreaterThan(0);
  });
});

describe('generate_app', () => {
  it('generates a Next.js app from product spec', async () => {
    const scout = await scoutOpportunity({ niche: 'compliance tools', region: 'uae' }, stateManager);
    await designProduct({ pipeline_id: scout.pipeline_id }, stateManager);

    const result = await generateApp({
      pipeline_id: scout.pipeline_id,
    }, stateManager);

    expect(result.total_files).toBeGreaterThan(5);
    expect(result.total_lines).toBeGreaterThan(50);
    expect(result.files.some(f => f.path === 'package.json')).toBe(true);
    expect(result.files.some(f => f.path.includes('page.tsx'))).toBe(true);
    expect(result.security_scan_result?.passed).toBe(true);
    expect(result.qc_result?.passed).toBe(true);
  });
});

describe('deploy_app', () => {
  it('creates a mock deployment without VERCEL_TOKEN', async () => {
    const scout = await scoutOpportunity({ niche: 'hr tech', region: 'gcc' }, stateManager);
    await designProduct({ pipeline_id: scout.pipeline_id }, stateManager);
    await generateApp({ pipeline_id: scout.pipeline_id }, stateManager);

    const result = await deployApp({
      pipeline_id: scout.pipeline_id,
    }, stateManager);

    expect(result.deployment_id).toBeTruthy();
    expect(result.url).toContain('.vercel.app');
    expect(result.provider).toBe('vercel');
  });
});

describe('create_outreach', () => {
  it('generates outreach sequences', async () => {
    const pipeline = stateManager.createPipeline('builder');

    const result = await createOutreach({
      pipeline_id: pipeline.pipeline_id,
      persona: {
        title: 'CFO',
        industry: 'Accounting',
        company_size: '10-50 employees',
        pain_points: ['Manual invoicing', 'Compliance tracking'],
      },
      channels: ['email', 'linkedin'],
    }, stateManager);

    expect(result.sequences.length).toBe(2);
    expect(result.sequences[0].steps.length).toBeGreaterThan(0);
    expect(result.landing_page_copy).toBeTruthy();
    expect(result.landing_page_copy?.headline).toBeTruthy();
  });
});

describe('find_leads', () => {
  it('finds leads matching criteria', async () => {
    const pipeline = stateManager.createPipeline('builder');

    const result = await findLeads({
      pipeline_id: pipeline.pipeline_id,
      criteria: {
        job_titles: ['CFO', 'Financial Controller'],
        industries: ['Fintech', 'Accounting'],
        regions: ['Saudi Arabia', 'UAE'],
      },
    }, stateManager);

    expect(result.leads.length).toBeGreaterThan(0);
    expect(result.total_found).toBeGreaterThan(0);
    expect(result.leads[0].relevance_score).toBeGreaterThan(0);
    expect(result.leads[0].matched_keywords.length).toBeGreaterThan(0);
  });

  it('returns fewer leads for narrow criteria', async () => {
    const pipeline = stateManager.createPipeline('builder');

    const result = await findLeads({
      pipeline_id: pipeline.pipeline_id,
      criteria: {
        job_titles: ['CIO'],
        industries: ['Insurance'],
        regions: ['Oman'],
      },
    }, stateManager);

    // May return 0 or very few leads for narrow criteria
    expect(result.total_found).toBeLessThanOrEqual(5);
  });
});

describe('activate_payments', () => {
  it('configures x402 payments', async () => {
    const pipeline = stateManager.createPipeline('builder');

    const result = await activatePayments({
      pipeline_id: pipeline.pipeline_id,
      provider: 'x402',
      x402_wallet_address: '0x1234567890abcdef1234567890abcdef12345678',
      tiers: [
        { name: 'Pro', price_usd: 49, billing: 'monthly', description: 'Pro tier' },
        { name: 'Enterprise', price_usd: 199, billing: 'monthly', description: 'Enterprise tier' },
      ],
    }, stateManager);

    expect(result.products_created.length).toBe(2);
    expect(result.products_created[0].checkout_url).toContain('x402://');
    expect(result.provider).toBe('x402');
    expect(result.dashboard_url).toContain('xpay.sh');
  });

  it('configures stripe payments', async () => {
    const pipeline = stateManager.createPipeline('builder');

    const result = await activatePayments({
      pipeline_id: pipeline.pipeline_id,
      provider: 'stripe',
      tiers: [
        { name: 'Basic', price_usd: 19, billing: 'monthly', description: 'Basic tier' },
      ],
    }, stateManager);

    expect(result.products_created.length).toBe(1);
    expect(result.products_created[0].checkout_url).toContain('stripe.com');
    expect(result.dashboard_url).toContain('stripe.com');
  });
});

describe('pipeline_status', () => {
  it('returns full pipeline status after multiple steps', async () => {
    const scout = await scoutOpportunity({ niche: 'logistics', region: 'saudi' }, stateManager);
    await designProduct({ pipeline_id: scout.pipeline_id }, stateManager);

    const result = await pipelineStatus({
      pipeline_id: scout.pipeline_id,
    }, stateManager);

    expect(result.pipeline_id).toBe(scout.pipeline_id);
    expect(result.status).toBe('active');
    expect(result.steps.length).toBe(7);
    expect(result.steps.filter(s => s.status === 'completed').length).toBe(2);
    expect(result.total_cost_usd).toBeGreaterThan(0);
  });
});

describe('full pipeline integration', () => {
  it('runs the complete pipeline end-to-end', async () => {
    // Step 1: Scout
    const scout = await scoutOpportunity({
      niche: 'ZATCA compliance for Saudi SMBs',
      region: 'saudi',
    }, stateManager);
    expect(scout.go_no_go).toBeTruthy();

    // Step 2: Design
    const design = await designProduct({ pipeline_id: scout.pipeline_id }, stateManager);
    expect(design.product_name).toBeTruthy();

    // Step 3: Generate
    const app = await generateApp({ pipeline_id: scout.pipeline_id }, stateManager);
    expect(app.total_files).toBeGreaterThan(0);

    // Step 4: Deploy
    const deploy = await deployApp({ pipeline_id: scout.pipeline_id }, stateManager);
    expect(deploy.url).toBeTruthy();

    // Step 5: Outreach
    const outreach = await createOutreach({
      pipeline_id: scout.pipeline_id,
      persona: {
        title: 'CFO',
        industry: 'Retail',
        company_size: '50-200',
        pain_points: ['ZATCA compliance', 'Manual invoicing'],
      },
    }, stateManager);
    expect(outreach.sequences.length).toBeGreaterThan(0);

    // Step 6: Find leads
    const leads = await findLeads({
      pipeline_id: scout.pipeline_id,
      criteria: {
        job_titles: ['CFO', 'Financial Controller'],
        industries: ['Retail', 'Accounting'],
        regions: ['Saudi Arabia'],
      },
    }, stateManager);
    expect(leads.leads.length).toBeGreaterThan(0);

    // Step 7: Payments
    const payments = await activatePayments({
      pipeline_id: scout.pipeline_id,
      provider: 'x402',
      tiers: [
        { name: 'Pro', price_usd: 49, billing: 'monthly', description: 'Pro plan' },
      ],
    }, stateManager);
    expect(payments.products_created.length).toBe(1);

    // Step 8: Status
    const status = await pipelineStatus({ pipeline_id: scout.pipeline_id }, stateManager);
    expect(status.steps.filter(s => s.status === 'completed').length).toBe(7);
    expect(status.deployment_url).toBeTruthy();
    expect(status.leads_found).toBeGreaterThan(0);
    expect(status.outreach_generated).toBe(true);
    expect(status.payments_active).toBe(true);
  });
});
