import type { DesignProductInput, ProductSpec, OpportunityReport } from '../types.js';
import { PipelineStateManager } from '../pipeline/state.js';
import { isGccRegion } from '../config.js';
import { PipelineError } from '../utils/errors.js';
import { readDataFile } from '../utils/data-path.js';
import { logger } from '../utils/logger.js';

interface AppTemplate {
  name: string;
  description: string;
  framework: string;
  styling: string;
  pages: Array<{ route: string; title: string; description: string; components: string[] }>;
  features: Array<{ name: string; priority: string; complexity: string }>;
  gcc_specific?: {
    rtl_support: boolean;
    arabic_localization: boolean;
    local_payment_methods: string[];
    compliance_modules: string[];
  };
}

function loadTemplate(template: string): AppTemplate | null {
  return readDataFile<AppTemplate>(`app-templates/${template}.json`);
}

function generateProductName(niche: string): string {
  const words = niche.split(/\s+/).filter(w => w.length > 2);
  const suffixes = ['Flow', 'Hub', 'Pro', 'AI', 'Lab', 'Sync', 'Pulse', 'Wave', 'Core', 'Lens'];
  const base = words[0] ? words[0].charAt(0).toUpperCase() + words[0].slice(1).toLowerCase() : 'Smart';
  const suffix = suffixes[Math.floor(Math.random() * suffixes.length)];
  return `${base}${suffix}`;
}

function inferTemplate(report: OpportunityReport): string {
  const niche = report.niche.toLowerCase();
  if (niche.includes('marketplace') || niche.includes('platform')) return 'marketplace';
  if (niche.includes('dashboard') || niche.includes('analytics')) return 'dashboard';
  if (report.regulatory_context && isGccRegion(report.region)) return 'gcc-compliant';
  return 'saas-starter';
}

export async function designProduct(
  input: DesignProductInput,
  stateManager: PipelineStateManager,
): Promise<ProductSpec> {
  const startTime = Date.now();

  let pipeline_id: string;
  let report: OpportunityReport | undefined;

  if (input.pipeline_id) {
    pipeline_id = input.pipeline_id;
    const pipeline = stateManager.getPipeline(pipeline_id);
    report = pipeline.artifacts.opportunity_report;
  } else if (input.manual_brief) {
    pipeline_id = stateManager.createPipeline('builder').pipeline_id;
  } else {
    throw new PipelineError(
      'Either pipeline_id (from scout_opportunity) or manual_brief is required',
      'INVALID_INPUT',
      'design_product',
    );
  }

  stateManager.startStep(pipeline_id, 'design_product', input);

  try {
    const templateName = input.template === 'custom' || !input.template
      ? (report ? inferTemplate(report) : 'saas-starter')
      : input.template;

    const template = loadTemplate(templateName);
    const niche = report?.niche || input.manual_brief?.description || 'SaaS Product';
    const region = report?.region || input.manual_brief?.region || 'global';
    const productName = report
      ? generateProductName(report.niche)
      : (input.manual_brief?.product_name || generateProductName(niche));

    const painPoints = report
      ? [
          `Manual processes costing ${report.market_size.som_usd > 10_000_000 ? 'significant' : 'moderate'} time and money`,
          ...report.demand_signals.slice(0, 2).map(s => s.signal),
        ]
      : (input.manual_brief?.key_features?.map(f => `Need for ${f}`) || ['Inefficient workflows', 'Lack of automation']);

    const features = template?.features.map(f => ({
      name: f.name,
      description: `${f.name} implementation for ${niche}`,
      priority: f.priority as 'must-have' | 'should-have' | 'nice-to-have',
      complexity: f.complexity as 'low' | 'medium' | 'high',
    })) || [
      { name: 'Core Dashboard', description: 'Main application interface', priority: 'must-have' as const, complexity: 'medium' as const },
      { name: 'User Authentication', description: 'Secure login and registration', priority: 'must-have' as const, complexity: 'medium' as const },
      { name: 'Data Management', description: 'CRUD operations for core entities', priority: 'must-have' as const, complexity: 'medium' as const },
    ];

    const pages = template?.pages.map(p => ({
      route: p.route,
      title: p.title,
      description: p.description,
      components: p.components,
    })) || [
      { route: '/', title: 'Landing', description: 'Product landing page', components: ['Hero', 'Features', 'CTA'] },
      { route: '/dashboard', title: 'Dashboard', description: 'Main dashboard', components: ['StatsCards', 'Charts'] },
    ];

    let gcc_adaptations: ProductSpec['gcc_adaptations'];
    if (isGccRegion(region)) {
      gcc_adaptations = {
        rtl_support: true,
        arabic_localization: true,
        local_payment_methods: template?.gcc_specific?.local_payment_methods || ['mada', 'KNET', 'Tap'],
        compliance_features: report?.regulatory_context?.regulations || template?.gcc_specific?.compliance_modules || [],
      };
    }

    const pricingRange = report?.recommended_pricing_range || { min_usd: 19, max_usd: 99 };
    const duration_ms = Date.now() - startTime;
    const cost_usd = 0.005;

    const spec: ProductSpec = {
      pipeline_id,
      product_name: productName,
      tagline: `The smartest ${niche.toLowerCase()} solution ${isGccRegion(region) ? `for ${region.toUpperCase()}` : 'for modern teams'}`,
      description: `${productName} is a ${template?.name || 'SaaS'} application designed to solve ${niche} challenges. ${report ? `Based on market research showing a $${(report.market_size.som_usd / 1_000_000).toFixed(1)}M addressable market.` : ''}`,
      target_audience: {
        primary: report ? `${report.recommended_product_type === 'Enterprise SaaS' ? 'Enterprise' : 'SMB'} decision-makers in ${region}` : (input.manual_brief?.target_audience || 'Business professionals'),
        secondary: 'IT managers and operations teams',
        pain_points: painPoints,
      },
      features,
      tech_stack: {
        framework: template?.framework || 'Next.js 15',
        styling: template?.styling || 'Tailwind CSS + shadcn/ui',
        database: 'Supabase (PostgreSQL)',
        auth: 'Supabase Auth',
        payments: gcc_adaptations ? 'Tap + Paddle' : 'Paddle',
        hosting: 'Vercel',
      },
      pages,
      pricing_model: {
        type: 'freemium',
        tiers: [
          { name: 'Free', price_usd: 0, billing: 'monthly', features: ['Basic features', '1 user', 'Community support'] },
          { name: 'Pro', price_usd: pricingRange.min_usd, billing: 'monthly', features: ['All features', '5 users', 'Email support', 'API access'] },
          { name: 'Enterprise', price_usd: pricingRange.max_usd, billing: 'monthly', features: ['Unlimited users', 'Priority support', 'Custom integrations', 'SLA'] },
        ],
      },
      gcc_adaptations,
      design_cost_usd: cost_usd,
      design_duration_ms: duration_ms,
    };

    stateManager.completeStep(pipeline_id, 'design_product', spec, cost_usd, duration_ms);
    stateManager.updateArtifacts(pipeline_id, { product_spec: spec });

    logger.info('Product designed', { pipeline_id, product_name: productName });
    return spec;
  } catch (error) {
    const errMsg = error instanceof Error ? error.message : String(error);
    stateManager.failStep(pipeline_id, 'design_product', errMsg);
    throw error;
  }
}
