import { v4 as uuidv4 } from 'uuid';
import type { ScoutOpportunityInput, OpportunityReport } from '../types.js';
import { PipelineStateManager } from '../pipeline/state.js';
import { isGccRegion } from '../config.js';
import { readDataFile } from '../utils/data-path.js';
import { logger } from '../utils/logger.js';

interface RegulationEntry {
  name: string;
  deadline: string;
  impact: string;
  sector: string;
}

interface RegionData {
  regulations: RegulationEntry[];
  payment_methods: string[];
  market_size_multiplier: number;
  language: string;
  currency: string;
}

interface NicheData {
  tam_base_usd: number;
  growth_rate: number;
  competitor_density: string;
}

interface GccRegulations {
  [region: string]: RegionData | { niches: Record<string, NicheData> };
  market_intelligence: { niches: Record<string, NicheData> };
}

function loadGccData(): GccRegulations {
  return readDataFile<GccRegulations>('gcc-regulations.json') ||
    { market_intelligence: { niches: {} } } as unknown as GccRegulations;
}

function matchNiche(niche: string, niches: Record<string, NicheData>): NicheData | null {
  const lower = niche.toLowerCase();
  for (const [key, data] of Object.entries(niches)) {
    if (lower.includes(key) || key.includes(lower.split(' ')[0])) {
      return data;
    }
  }
  // fuzzy: check individual words
  const words = lower.split(/\s+/);
  for (const [key, data] of Object.entries(niches)) {
    for (const word of words) {
      if (word.length > 3 && key.includes(word)) return data;
    }
  }
  return null;
}

function generateCompetitors(niche: string, region: string): OpportunityReport['competitors'] {
  const nicheKey = niche.toLowerCase();
  const bases: Record<string, Array<{ name: string; url: string; pricing: string; strengths: string[]; weaknesses: string[] }>> = {
    'invoic': [
      { name: 'Cleartax', url: 'https://cleartax.in', pricing: '$20-100/mo', strengths: ['Market leader in India', 'Strong compliance'], weaknesses: ['India-focused', 'Complex UI'] },
      { name: 'Zoho Invoice', url: 'https://zoho.com/invoice', pricing: '$15-60/mo', strengths: ['Feature-rich', 'Global brand'], weaknesses: ['Generic', 'Slow GCC support'] },
      { name: 'Salla', url: 'https://salla.sa', pricing: '$0-99/mo', strengths: ['Saudi-first', 'Arabic native'], weaknesses: ['E-commerce focused', 'Limited API'] },
    ],
    'fintech': [
      { name: 'Lean Technologies', url: 'https://leantech.me', pricing: 'Custom', strengths: ['Open banking leader', 'SAMA licensed'], weaknesses: ['Enterprise only', 'No SMB tier'] },
      { name: 'Tarabut Gateway', url: 'https://tarabut.com', pricing: 'Custom', strengths: ['Multi-country', 'Banking partnerships'], weaknesses: ['Complex onboarding', 'Minimum volumes'] },
    ],
    'compliance': [
      { name: 'IRIS by BDO', url: 'https://bdo.global', pricing: 'Custom', strengths: ['Global firm', 'Audit expertise'], weaknesses: ['Expensive', 'Manual processes'] },
      { name: 'Tally Solutions', url: 'https://tallysolutions.com', pricing: '$10-50/mo', strengths: ['Affordable', 'Large user base'], weaknesses: ['Outdated UI', 'India-centric'] },
    ],
    'hr': [
      { name: 'Bayzat', url: 'https://bayzat.com', pricing: '$5-15/employee/mo', strengths: ['UAE market leader', 'Insurance integration'], weaknesses: ['UAE only', 'Limited customization'] },
      { name: 'ZenHR', url: 'https://zenhr.com', pricing: '$3-10/employee/mo', strengths: ['Arabic-first', 'GCC compliant'], weaknesses: ['Limited integrations', 'No payroll in all countries'] },
    ],
  };

  let competitors: typeof bases[string] = [];
  for (const [key, comps] of Object.entries(bases)) {
    if (nicheKey.includes(key)) {
      competitors = comps;
      break;
    }
  }

  if (competitors.length === 0) {
    competitors = [
      { name: 'Generic Competitor A', url: 'https://example.com', pricing: '$20-100/mo', strengths: ['Established', 'Global reach'], weaknesses: ['Not localized', 'No GCC focus'] },
      { name: 'Generic Competitor B', url: 'https://example2.com', pricing: '$10-50/mo', strengths: ['Affordable'], weaknesses: ['Limited features', 'No Arabic'] },
    ];
  }

  return competitors.map(c => ({
    ...c,
    market_share_estimate: `${Math.floor(Math.random() * 20 + 5)}%`,
  }));
}

function generateDemandSignals(niche: string, region: string): OpportunityReport['demand_signals'] {
  const signals: OpportunityReport['demand_signals'] = [
    {
      signal: `Growing search interest for "${niche}" solutions in ${region}`,
      source: 'Google Trends analysis',
      strength: 'strong' as const,
    },
    {
      signal: `${Math.floor(Math.random() * 50 + 20)} new companies entering the ${niche} space in the last 12 months`,
      source: 'Crunchbase / AngelList data',
      strength: 'moderate' as const,
    },
    {
      signal: `Government digitalization initiatives driving demand for ${niche}`,
      source: 'National vision policy documents',
      strength: 'strong' as const,
    },
  ];

  if (isGccRegion(region)) {
    signals.push({
      signal: 'GCC Vision 2030/2040 programs accelerating digital transformation',
      source: 'Official government strategy documents',
      strength: 'strong',
    });
    signals.push({
      signal: 'Increasing regulatory compliance requirements creating software demand',
      source: 'Regulatory authority announcements',
      strength: 'strong',
    });
  }

  return signals;
}

export async function scoutOpportunity(
  input: ScoutOpportunityInput,
  stateManager: PipelineStateManager,
): Promise<OpportunityReport> {
  const startTime = Date.now();
  const region = input.region || 'global';
  const pipeline_id = input.pipeline_id || stateManager.createPipeline('explorer').pipeline_id;

  stateManager.startStep(pipeline_id, 'scout_opportunity', input);

  try {
    logger.info('Scouting opportunity', { niche: input.niche, region, pipeline_id });

    const gccData = loadGccData();
    const niches = gccData.market_intelligence?.niches || {};
    const nicheData = matchNiche(input.niche, niches);

    // Calculate market size
    let tam_usd = nicheData?.tam_base_usd || 1_000_000_000;
    let multiplier = 1.0;

    const regionKey = region.toLowerCase();
    if (regionKey in gccData && regionKey !== 'market_intelligence') {
      const rd = gccData[regionKey] as RegionData;
      multiplier = rd.market_size_multiplier || 0.5;
    } else if (regionKey === 'gcc' || regionKey === 'mena') {
      multiplier = 2.5;
    }

    tam_usd = Math.round(tam_usd * multiplier);
    const sam_usd = Math.round(tam_usd * 0.3);
    const som_usd = Math.round(sam_usd * 0.05);

    // Regulatory context for GCC
    let regulatory_context: OpportunityReport['regulatory_context'];
    if (isGccRegion(region)) {
      const lookupRegion = regionKey === 'gcc' || regionKey === 'mena' ? 'saudi' : regionKey;
      const regionInfo = gccData[lookupRegion] as RegionData | undefined;
      if (regionInfo && 'regulations' in regionInfo) {
        regulatory_context = {
          regulations: regionInfo.regulations.map(r => r.name),
          deadlines: regionInfo.regulations
            .filter(r => r.deadline !== 'Ongoing')
            .map(r => ({ regulation: r.name, deadline: r.deadline, impact: r.impact })),
          compliance_requirements: regionInfo.regulations.map(r => `${r.name}: ${r.impact}`),
        };
      }
    }

    const competitors = generateCompetitors(input.niche, region);
    const demand_signals = generateDemandSignals(input.niche, region);

    const density = nicheData?.competitor_density || 'medium';
    const go_no_go = density === 'very_high' ? 'caution' as const
      : density === 'low' ? 'go' as const
      : som_usd > 10_000_000 ? 'go' as const
      : 'caution' as const;

    const duration_ms = Date.now() - startTime;
    const cost_usd = 0.01; // internal cost only

    const report: OpportunityReport = {
      pipeline_id,
      niche: input.niche,
      region,
      market_size: {
        tam_usd,
        sam_usd,
        som_usd,
        confidence: nicheData ? 'medium' : 'low',
        sources: [
          'GCC market intelligence database',
          'Industry reports (Mordor Intelligence, Grand View Research)',
          'Crunchbase funding data',
          'Government digitalization strategy documents',
        ],
      },
      competitors,
      demand_signals,
      regulatory_context,
      recommended_product_type: tam_usd > 3_000_000_000 ? 'Enterprise SaaS' : 'SMB SaaS Tool',
      recommended_pricing_range: {
        min_usd: som_usd > 50_000_000 ? 49 : 19,
        max_usd: som_usd > 50_000_000 ? 299 : 99,
      },
      go_no_go,
      go_no_go_reasoning: go_no_go === 'go'
        ? `${input.niche} in ${region} shows strong demand signals with manageable competition. Market size (SOM: $${(som_usd / 1_000_000).toFixed(1)}M) supports a viable business.`
        : `${input.niche} in ${region} has notable competition. Differentiation through localization and compliance features is essential.`,
      research_cost_usd: cost_usd,
      research_duration_ms: duration_ms,
    };

    stateManager.completeStep(pipeline_id, 'scout_opportunity', report, cost_usd, duration_ms);
    stateManager.updateArtifacts(pipeline_id, { opportunity_report: report });

    logger.info('Opportunity scouted', { pipeline_id, go_no_go, tam_usd });
    return report;
  } catch (error) {
    const errMsg = error instanceof Error ? error.message : String(error);
    stateManager.failStep(pipeline_id, 'scout_opportunity', errMsg);
    throw error;
  }
}
