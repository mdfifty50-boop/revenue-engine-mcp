import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { z } from 'zod';
import { PipelineStateManager } from './pipeline/state.js';
import { loadConfig } from './config.js';
import { scoutOpportunity } from './tools/scout-opportunity.js';
import { designProduct } from './tools/design-product.js';
import { generateApp } from './tools/generate-app.js';
import { deployApp } from './tools/deploy-app.js';
import { createOutreach } from './tools/create-outreach.js';
import { findLeads } from './tools/find-leads.js';
import { activatePayments } from './tools/activate-payments.js';
import { pipelineStatus } from './tools/pipeline-status.js';
import { logger } from './utils/logger.js';

export function createServer(): McpServer {
  const config = loadConfig();
  const stateManager = new PipelineStateManager(config.db_path);

  const server = new McpServer({
    name: 'revenue-engine-mcp',
    version: '1.0.0',
  });

  // ─── Tool 1: scout_opportunity ─────────────────────────────
  server.tool(
    'scout_opportunity',
    'Research a niche/region, identify underserved markets, size the opportunity. Returns a full opportunity report with TAM/SAM/SOM, competitors, demand signals, and go/no-go recommendation. Free tier: available.',
    {
      niche: z.string().describe('The niche or market to research, e.g. "ZATCA compliance tools for Saudi SMBs"'),
      region: z.string().optional().describe('Target region: global, gcc, saudi, uae, kuwait, bahrain, qatar, oman, mena, or any string'),
      depth: z.enum(['quick', 'standard', 'deep']).optional().describe('Research depth: quick (2 min), standard (5 min), deep (15 min)'),
      pipeline_id: z.string().uuid().optional().describe('Existing pipeline ID to attach to, or omit to start new pipeline'),
    },
    async (args) => {
      try {
        const result = await scoutOpportunity(args, stateManager);
        return {
          content: [{ type: 'text' as const, text: JSON.stringify(result, null, 2) }],
        };
      } catch (error) {
        const msg = error instanceof Error ? error.message : String(error);
        return {
          content: [{ type: 'text' as const, text: JSON.stringify({ error: msg }) }],
          isError: true,
        };
      }
    },
  );

  // ─── Tool 2: design_product ────────────────────────────────
  server.tool(
    'design_product',
    'Generate a complete product specification based on opportunity research or a manual brief. Outputs app pages, features, tech stack, pricing model, and GCC adaptations.',
    {
      pipeline_id: z.string().uuid().optional().describe('Pipeline ID from scout_opportunity'),
      manual_brief: z.object({
        product_name: z.string(),
        description: z.string(),
        target_audience: z.string(),
        key_features: z.array(z.string()),
        region: z.string().optional(),
      }).optional().describe('Manual product brief if not using pipeline research'),
      template: z.enum(['saas-starter', 'marketplace', 'dashboard', 'gcc-compliant', 'custom']).optional().describe('App template to base the design on'),
    },
    async (args) => {
      try {
        const result = await designProduct(args, stateManager);
        return {
          content: [{ type: 'text' as const, text: JSON.stringify(result, null, 2) }],
        };
      } catch (error) {
        const msg = error instanceof Error ? error.message : String(error);
        return {
          content: [{ type: 'text' as const, text: JSON.stringify({ error: msg }) }],
          isError: true,
        };
      }
    },
  );

  // ─── Tool 3: generate_app ─────────────────────────────────
  server.tool(
    'generate_app',
    'Generate a deployable Next.js application from the product specification. Includes security scanning and QC validation. Returns file manifest with full source code.',
    {
      pipeline_id: z.string().uuid().describe('Pipeline ID from design_product'),
      security_scan: z.boolean().optional().describe('Run security scan on generated code (default: true)'),
      qc_validate: z.boolean().optional().describe('Run QC validation on generated code (default: true)'),
    },
    async (args) => {
      try {
        const result = await generateApp(args, stateManager);
        return {
          content: [{ type: 'text' as const, text: JSON.stringify(result, null, 2) }],
        };
      } catch (error) {
        const msg = error instanceof Error ? error.message : String(error);
        return {
          content: [{ type: 'text' as const, text: JSON.stringify({ error: msg }) }],
          isError: true,
        };
      }
    },
  );

  // ─── Tool 4: deploy_app ───────────────────────────────────
  server.tool(
    'deploy_app',
    'Deploy the generated application to Vercel (or other providers). Requires VERCEL_TOKEN env var for real deployments. Returns live URL and health check results.',
    {
      pipeline_id: z.string().uuid().describe('Pipeline ID from generate_app'),
      provider: z.enum(['vercel', 'netlify', 'custom']).optional().describe('Deployment provider (default: vercel)'),
      custom_domain: z.string().optional().describe('Custom domain for deployment (Launcher+ tiers only)'),
      env_vars: z.record(z.string()).optional().describe('Environment variables to set on the deployment'),
    },
    async (args) => {
      try {
        const result = await deployApp(args, stateManager);
        return {
          content: [{ type: 'text' as const, text: JSON.stringify(result, null, 2) }],
        };
      } catch (error) {
        const msg = error instanceof Error ? error.message : String(error);
        return {
          content: [{ type: 'text' as const, text: JSON.stringify({ error: msg }) }],
          isError: true,
        };
      }
    },
  );

  // ─── Tool 5: create_outreach ──────────────────────────────
  server.tool(
    'create_outreach',
    'Generate personalized outreach sequences (email, LinkedIn, WhatsApp) for the target audience. Includes landing page copy suggestions.',
    {
      pipeline_id: z.string().uuid().describe('Pipeline ID'),
      persona: z.object({
        title: z.string().describe('Target persona job title, e.g. "CFO at Saudi SMB"'),
        industry: z.string().describe('Target industry'),
        company_size: z.string().describe('Target company size range, e.g. "10-50 employees"'),
        pain_points: z.array(z.string()).describe('List of pain points to address'),
      }),
      channels: z.array(z.enum(['email', 'linkedin', 'whatsapp'])).optional().describe('Channels to generate for (default: email)'),
      sequence_length: z.number().optional().describe('Number of sequence steps (default: 5)'),
      tone: z.enum(['formal', 'casual', 'technical']).optional().describe('Outreach tone'),
      language: z.enum(['en', 'ar', 'ar-en']).optional().describe('Language (ar-en = bilingual)'),
    },
    async (args) => {
      try {
        const result = await createOutreach(args, stateManager);
        return {
          content: [{ type: 'text' as const, text: JSON.stringify(result, null, 2) }],
        };
      } catch (error) {
        const msg = error instanceof Error ? error.message : String(error);
        return {
          content: [{ type: 'text' as const, text: JSON.stringify({ error: msg }) }],
          isError: true,
        };
      }
    },
  );

  // ─── Tool 6: find_leads ───────────────────────────────────
  server.tool(
    'find_leads',
    'Discover potential customers matching criteria. Uses GCC business directory data as fallback. Returns structured leads with relevance scoring.',
    {
      pipeline_id: z.string().uuid().describe('Pipeline ID'),
      criteria: z.object({
        job_titles: z.array(z.string()).describe('Target job titles, e.g. ["CFO", "Financial Controller"]'),
        industries: z.array(z.string()).describe('Target industries, e.g. ["Accounting", "Retail"]'),
        company_size_min: z.number().optional().describe('Minimum company size (employees)'),
        company_size_max: z.number().optional().describe('Maximum company size (employees)'),
        regions: z.array(z.string()).describe('Target regions, e.g. ["Saudi Arabia", "UAE"]'),
        keywords: z.array(z.string()).optional().describe('Additional keywords to match'),
      }),
      limit: z.number().optional().describe('Max leads to return (default: 50, max: 500)'),
      source: z.enum(['apollo', 'web', 'both']).optional().describe('Data source preference'),
    },
    async (args) => {
      try {
        const result = await findLeads(args, stateManager);
        return {
          content: [{ type: 'text' as const, text: JSON.stringify(result, null, 2) }],
        };
      } catch (error) {
        const msg = error instanceof Error ? error.message : String(error);
        return {
          content: [{ type: 'text' as const, text: JSON.stringify({ error: msg }) }],
          isError: true,
        };
      }
    },
  );

  // ─── Tool 7: activate_payments ────────────────────────────
  server.tool(
    'activate_payments',
    'Configure payment collection on the deployed product. Supports Paddle, Stripe, and x402 (USDC micropayments). Returns checkout URLs and webhook configuration.',
    {
      pipeline_id: z.string().uuid().describe('Pipeline ID from deploy_app'),
      provider: z.enum(['paddle', 'x402', 'stripe']).describe('Payment provider to configure'),
      paddle_api_key: z.string().optional().describe('Paddle API key (if provider is paddle)'),
      stripe_secret_key: z.string().optional().describe('Stripe secret key (if provider is stripe)'),
      x402_wallet_address: z.string().optional().describe('x402 wallet address for USDC payments'),
      tiers: z.array(z.object({
        name: z.string(),
        price_usd: z.number(),
        billing: z.enum(['monthly', 'yearly', 'one-time', 'per-use']),
        description: z.string(),
      })).describe('Pricing tiers to create'),
    },
    async (args) => {
      try {
        const result = await activatePayments(args, stateManager);
        return {
          content: [{ type: 'text' as const, text: JSON.stringify(result, null, 2) }],
        };
      } catch (error) {
        const msg = error instanceof Error ? error.message : String(error);
        return {
          content: [{ type: 'text' as const, text: JSON.stringify({ error: msg }) }],
          isError: true,
        };
      }
    },
  );

  // ─── Tool 8: pipeline_status ──────────────────────────────
  server.tool(
    'pipeline_status',
    'Check the current state of any pipeline run. Returns step-by-step status, costs, deployment URL, lead count, and payment status. Free tier: always available.',
    {
      pipeline_id: z.string().uuid().describe('Pipeline ID to check'),
      detail_level: z.enum(['summary', 'full']).optional().describe('Include full artifacts or just summary'),
    },
    async (args) => {
      try {
        const result = await pipelineStatus(args, stateManager);
        return {
          content: [{ type: 'text' as const, text: JSON.stringify(result, null, 2) }],
        };
      } catch (error) {
        const msg = error instanceof Error ? error.message : String(error);
        return {
          content: [{ type: 'text' as const, text: JSON.stringify({ error: msg }) }],
          isError: true,
        };
      }
    },
  );

  // ─── Health Check (always free) ───────────────────────────
  server.tool(
    'health_check',
    'Check server health and configuration. Always free, no authentication required.',
    {},
    async () => {
      return {
        content: [{
          type: 'text' as const,
          text: JSON.stringify({
            status: 'healthy',
            version: '1.0.0',
            server: 'revenue-engine-mcp',
            tier: config.tier,
            x402_enabled: !!config.mcp_wallet,
            vercel_configured: !!config.vercel_token,
            timestamp: new Date().toISOString(),
            pricing: config.x402_pricing,
          }, null, 2),
        }],
      };
    },
  );

  logger.info('Revenue Engine MCP server created', {
    tier: config.tier,
    x402_enabled: !!config.mcp_wallet,
  });

  return server;
}
