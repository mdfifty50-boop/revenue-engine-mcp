import type { ServerConfig } from './types.js';
import path from 'node:path';
import os from 'node:os';

const DATA_DIR = process.env.REVENUE_ENGINE_DATA || path.join(os.homedir(), '.revenue-engine-mcp');

export function loadConfig(): ServerConfig {
  return {
    db_path: process.env.REVENUE_ENGINE_DB || path.join(DATA_DIR, 'pipelines.db'),
    tier: (process.env.REVENUE_ENGINE_TIER as ServerConfig['tier']) || 'builder',
    mcp_wallet: process.env.MCP_WALLET,
    vercel_token: process.env.VERCEL_TOKEN,
    x402_pricing: {
      scout_opportunity: 0.50,
      design_product: 0.25,
      generate_app: 2.00,
      deploy_app: 0.10,
      create_outreach: 0.25,
      find_leads: 0.50,
      activate_payments: 0.10,
      pipeline_status: 0.01,
    },
  };
}

export const GCC_REGIONS = ['gcc', 'saudi', 'uae', 'kuwait', 'bahrain', 'qatar', 'oman', 'mena'] as const;

export function isGccRegion(region: string): boolean {
  return GCC_REGIONS.includes(region.toLowerCase() as typeof GCC_REGIONS[number]);
}
