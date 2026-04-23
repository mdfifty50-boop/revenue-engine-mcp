// ═══════════════════════════════════════════
// PIPELINE STATE
// ═══════════════════════════════════════════

export type PipelineStep =
  | 'scout_opportunity'
  | 'design_product'
  | 'generate_app'
  | 'deploy_app'
  | 'create_outreach'
  | 'find_leads'
  | 'activate_payments';

export interface PipelineState {
  pipeline_id: string;
  created_at: string;
  updated_at: string;
  status: 'active' | 'completed' | 'failed' | 'paused';
  current_step: PipelineStep | null;
  steps_completed: PipelineStep[];
  total_cost_usd: number;
  total_duration_ms: number;
  tier: 'explorer' | 'builder' | 'launcher' | 'enterprise';
  artifacts: PipelineArtifacts;
}

export interface PipelineArtifacts {
  opportunity_report?: OpportunityReport;
  product_spec?: ProductSpec;
  codebase_ref?: CodebaseRef;
  deployment?: DeploymentResult;
  outreach?: OutreachResult;
  leads?: LeadResult;
  payments?: PaymentResult;
}

// ═══════════════════════════════════════════
// TOOL 1: scout_opportunity
// ═══════════════════════════════════════════

export interface ScoutOpportunityInput {
  niche: string;
  region?: string;
  depth?: 'quick' | 'standard' | 'deep';
  pipeline_id?: string;
}

export interface OpportunityReport {
  pipeline_id: string;
  niche: string;
  region: string;
  market_size: {
    tam_usd: number;
    sam_usd: number;
    som_usd: number;
    confidence: 'high' | 'medium' | 'low';
    sources: string[];
  };
  competitors: Array<{
    name: string;
    url: string;
    pricing: string;
    strengths: string[];
    weaknesses: string[];
    market_share_estimate: string;
  }>;
  demand_signals: Array<{
    signal: string;
    source: string;
    strength: 'strong' | 'moderate' | 'weak';
  }>;
  regulatory_context?: {
    regulations: string[];
    deadlines: Array<{ regulation: string; deadline: string; impact: string }>;
    compliance_requirements: string[];
  };
  recommended_product_type: string;
  recommended_pricing_range: { min_usd: number; max_usd: number };
  go_no_go: 'go' | 'caution' | 'no_go';
  go_no_go_reasoning: string;
  research_cost_usd: number;
  research_duration_ms: number;
}

// ═══════════════════════════════════════════
// TOOL 2: design_product
// ═══════════════════════════════════════════

export interface DesignProductInput {
  pipeline_id?: string;
  manual_brief?: {
    product_name: string;
    description: string;
    target_audience: string;
    key_features: string[];
    region?: string;
  };
  template?: 'saas-starter' | 'marketplace' | 'dashboard' | 'gcc-compliant' | 'custom';
}

export interface ProductSpec {
  pipeline_id: string;
  product_name: string;
  tagline: string;
  description: string;
  target_audience: {
    primary: string;
    secondary: string;
    pain_points: string[];
  };
  features: Array<{
    name: string;
    description: string;
    priority: 'must-have' | 'should-have' | 'nice-to-have';
    complexity: 'low' | 'medium' | 'high';
  }>;
  tech_stack: {
    framework: string;
    styling: string;
    database: string;
    auth: string;
    payments: string;
    hosting: string;
  };
  pages: Array<{
    route: string;
    title: string;
    description: string;
    components: string[];
  }>;
  pricing_model: {
    type: 'freemium' | 'subscription' | 'one-time' | 'usage-based';
    tiers: Array<{
      name: string;
      price_usd: number;
      billing: 'monthly' | 'yearly' | 'one-time';
      features: string[];
    }>;
  };
  gcc_adaptations?: {
    rtl_support: boolean;
    arabic_localization: boolean;
    local_payment_methods: string[];
    compliance_features: string[];
  };
  design_cost_usd: number;
  design_duration_ms: number;
}

// ═══════════════════════════════════════════
// TOOL 3: generate_app
// ═══════════════════════════════════════════

export interface GenerateAppInput {
  pipeline_id: string;
  security_scan?: boolean;
  qc_validate?: boolean;
}

export interface CodebaseRef {
  pipeline_id: string;
  files: Array<{
    path: string;
    size_bytes: number;
    content: string;
    type: 'component' | 'page' | 'api' | 'config' | 'style' | 'util';
  }>;
  total_files: number;
  total_lines: number;
  security_scan_result?: {
    passed: boolean;
    vulnerabilities: Array<{
      severity: 'critical' | 'high' | 'medium' | 'low';
      file: string;
      description: string;
    }>;
  };
  qc_result?: {
    passed: boolean;
    build_success: boolean;
    lint_errors: number;
    type_errors: number;
    issues: string[];
  };
  generation_cost_usd: number;
  generation_duration_ms: number;
}

// ═══════════════════════════════════════════
// TOOL 4: deploy_app
// ═══════════════════════════════════════════

export interface DeployAppInput {
  pipeline_id: string;
  provider?: 'vercel' | 'netlify' | 'custom';
  custom_domain?: string;
  env_vars?: Record<string, string>;
}

export interface DeploymentResult {
  pipeline_id: string;
  provider: string;
  deployment_id: string;
  url: string;
  custom_domain?: string;
  status: 'success' | 'failed' | 'building';
  build_logs_url?: string;
  health_check: {
    status_code: number;
    response_time_ms: number;
    passed: boolean;
  };
  deploy_cost_usd: number;
  deploy_duration_ms: number;
}

// ═══════════════════════════════════════════
// TOOL 5: create_outreach
// ═══════════════════════════════════════════

export interface CreateOutreachInput {
  pipeline_id: string;
  persona: {
    title: string;
    industry: string;
    company_size: string;
    pain_points: string[];
  };
  channels?: ('email' | 'linkedin' | 'whatsapp')[];
  sequence_length?: number;
  tone?: 'formal' | 'casual' | 'technical';
  language?: 'en' | 'ar' | 'ar-en';
}

export interface OutreachResult {
  pipeline_id: string;
  sequences: Array<{
    channel: 'email' | 'linkedin' | 'whatsapp';
    steps: Array<{
      step_number: number;
      delay_days: number;
      subject?: string;
      body: string;
      personalization_tokens: string[];
    }>;
  }>;
  landing_page_copy?: {
    headline: string;
    subheadline: string;
    value_props: string[];
    cta_text: string;
    social_proof_suggestions: string[];
  };
  outreach_cost_usd: number;
  outreach_duration_ms: number;
}

// ═══════════════════════════════════════════
// TOOL 6: find_leads
// ═══════════════════════════════════════════

export interface FindLeadsInput {
  pipeline_id: string;
  criteria: {
    job_titles: string[];
    industries: string[];
    company_size_min?: number;
    company_size_max?: number;
    regions: string[];
    keywords?: string[];
  };
  limit?: number;
  source?: 'apollo' | 'web' | 'both';
}

export interface LeadResult {
  pipeline_id: string;
  leads: Array<{
    id: string;
    first_name: string;
    last_name: string;
    title: string;
    company: string;
    company_size: string;
    industry: string;
    location: string;
    email?: string;
    linkedin_url?: string;
    relevance_score: number;
    matched_keywords: string[];
  }>;
  total_found: number;
  total_returned: number;
  source: string;
  leads_cost_usd: number;
  leads_duration_ms: number;
}

// ═══════════════════════════════════════════
// TOOL 7: activate_payments
// ═══════════════════════════════════════════

export interface ActivatePaymentsInput {
  pipeline_id: string;
  provider: 'paddle' | 'x402' | 'stripe';
  paddle_api_key?: string;
  stripe_secret_key?: string;
  x402_wallet_address?: string;
  tiers: Array<{
    name: string;
    price_usd: number;
    billing: 'monthly' | 'yearly' | 'one-time' | 'per-use';
    description: string;
  }>;
}

export interface PaymentResult {
  pipeline_id: string;
  provider: string;
  products_created: Array<{
    name: string;
    product_id: string;
    price_id: string;
    checkout_url: string;
    price_usd: number;
  }>;
  webhook_url: string;
  dashboard_url: string;
  payment_cost_usd: number;
  payment_duration_ms: number;
}

// ═══════════════════════════════════════════
// TOOL 8: pipeline_status
// ═══════════════════════════════════════════

export interface PipelineStatusInput {
  pipeline_id: string;
  detail_level?: 'summary' | 'full';
}

export interface PipelineStatusResult {
  pipeline_id: string;
  status: 'active' | 'completed' | 'failed' | 'paused';
  created_at: string;
  updated_at: string;
  steps: Array<{
    step: PipelineStep;
    status: 'pending' | 'running' | 'completed' | 'failed' | 'skipped';
    started_at?: string;
    completed_at?: string;
    cost_usd: number;
    duration_ms: number;
    error?: string;
  }>;
  total_cost_usd: number;
  total_duration_ms: number;
  deployment_url?: string;
  leads_found?: number;
  outreach_generated?: boolean;
  payments_active?: boolean;
}

// ═══════════════════════════════════════════
// CONFIG
// ═══════════════════════════════════════════

export interface ServerConfig {
  db_path: string;
  tier: 'explorer' | 'builder' | 'launcher' | 'enterprise';
  mcp_wallet?: string;
  vercel_token?: string;
  x402_pricing: Record<string, number>;
}

// ═══════════════════════════════════════════
// STEP STATUS for DB
// ═══════════════════════════════════════════

export interface StepRecord {
  id: number;
  pipeline_id: string;
  step: string;
  status: string;
  started_at: string | null;
  completed_at: string | null;
  cost_usd: number;
  duration_ms: number;
  input_json: string | null;
  output_json: string | null;
  error: string | null;
}
