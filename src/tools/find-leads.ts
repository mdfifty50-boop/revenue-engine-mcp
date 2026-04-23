import { v4 as uuidv4 } from 'uuid';
import type { FindLeadsInput, LeadResult } from '../types.js';
import { PipelineStateManager } from '../pipeline/state.js';
import { logger } from '../utils/logger.js';

// GCC business directory fallback data for when no external API is available
const GCC_BUSINESS_DIRECTORY = [
  { first_name: 'Mohammed', last_name: 'Al-Rashid', title: 'CFO', company: 'Gulf Trading Corp', company_size: '50-200', industry: 'Trading', location: 'Riyadh, Saudi Arabia', email: null, linkedin_url: 'https://linkedin.com/in/example' },
  { first_name: 'Fatima', last_name: 'Al-Sayed', title: 'CEO', company: 'Digital Solutions KSA', company_size: '10-50', industry: 'Technology', location: 'Jeddah, Saudi Arabia', email: null, linkedin_url: null },
  { first_name: 'Ahmed', last_name: 'Hassan', title: 'CTO', company: 'Fintech Arabia', company_size: '10-50', industry: 'Fintech', location: 'Dubai, UAE', email: null, linkedin_url: 'https://linkedin.com/in/example2' },
  { first_name: 'Sara', last_name: 'Al-Mansoori', title: 'VP Operations', company: 'Emirates Logistics', company_size: '200-500', industry: 'Logistics', location: 'Abu Dhabi, UAE', email: null, linkedin_url: null },
  { first_name: 'Khalid', last_name: 'Al-Dosari', title: 'Financial Controller', company: 'Saudi Construction Group', company_size: '500-1000', industry: 'Construction', location: 'Riyadh, Saudi Arabia', email: null, linkedin_url: 'https://linkedin.com/in/example3' },
  { first_name: 'Noura', last_name: 'Al-Thani', title: 'Managing Director', company: 'Qatar Retail Holdings', company_size: '200-500', industry: 'Retail', location: 'Doha, Qatar', email: null, linkedin_url: null },
  { first_name: 'Omar', last_name: 'Al-Balushi', title: 'CFO', company: 'Oman Energy Services', company_size: '50-200', industry: 'Energy', location: 'Muscat, Oman', email: null, linkedin_url: 'https://linkedin.com/in/example4' },
  { first_name: 'Layla', last_name: 'Al-Khalifa', title: 'Head of Digital', company: 'Bahrain Digital Bank', company_size: '50-200', industry: 'Fintech', location: 'Manama, Bahrain', email: null, linkedin_url: null },
  { first_name: 'Hassan', last_name: 'Al-Mutairi', title: 'CEO', company: 'Kuwait Health Group', company_size: '200-500', industry: 'Healthcare', location: 'Kuwait City, Kuwait', email: null, linkedin_url: 'https://linkedin.com/in/example5' },
  { first_name: 'Mariam', last_name: 'Al-Harthi', title: 'COO', company: 'GCC Food Distribution', company_size: '50-200', industry: 'Food & Beverage', location: 'Dubai, UAE', email: null, linkedin_url: null },
  { first_name: 'Abdullah', last_name: 'Al-Nuaimi', title: 'IT Director', company: 'Abu Dhabi Insurance', company_size: '500-1000', industry: 'Insurance', location: 'Abu Dhabi, UAE', email: null, linkedin_url: 'https://linkedin.com/in/example6' },
  { first_name: 'Reem', last_name: 'Al-Shammari', title: 'CFO', company: 'Kuwait Accounting Firm', company_size: '10-50', industry: 'Accounting', location: 'Kuwait City, Kuwait', email: null, linkedin_url: null },
  { first_name: 'Faisal', last_name: 'Al-Qahtani', title: 'VP Sales', company: 'Saudi Software Solutions', company_size: '50-200', industry: 'Technology', location: 'Riyadh, Saudi Arabia', email: null, linkedin_url: 'https://linkedin.com/in/example7' },
  { first_name: 'Aisha', last_name: 'Al-Mazrouei', title: 'Head of Compliance', company: 'Emirates Compliance Hub', company_size: '10-50', industry: 'Compliance', location: 'Dubai, UAE', email: null, linkedin_url: null },
  { first_name: 'Sultan', last_name: 'Al-Subaie', title: 'General Manager', company: 'Riyadh Property Group', company_size: '50-200', industry: 'Real Estate', location: 'Riyadh, Saudi Arabia', email: null, linkedin_url: 'https://linkedin.com/in/example8' },
  { first_name: 'Huda', last_name: 'Al-Dosari', title: 'Financial Manager', company: 'Jeddah Retail Co', company_size: '200-500', industry: 'Retail', location: 'Jeddah, Saudi Arabia', email: null, linkedin_url: null },
  { first_name: 'Nasser', last_name: 'Al-Ghamdi', title: 'CIO', company: 'Saudi EdTech', company_size: '50-200', industry: 'Education', location: 'Riyadh, Saudi Arabia', email: null, linkedin_url: 'https://linkedin.com/in/example9' },
  { first_name: 'Yasmin', last_name: 'Al-Maktoum', title: 'Director of Finance', company: 'Dubai Health Systems', company_size: '200-500', industry: 'Healthcare', location: 'Dubai, UAE', email: null, linkedin_url: null },
  { first_name: 'Hamad', last_name: 'Al-Marri', title: 'CEO', company: 'Qatar Logistics', company_size: '50-200', industry: 'Logistics', location: 'Doha, Qatar', email: null, linkedin_url: 'https://linkedin.com/in/example10' },
  { first_name: 'Mona', last_name: 'Al-Harbi', title: 'Head of Operations', company: 'GCC Manufacturing', company_size: '500-1000', industry: 'Manufacturing', location: 'Dammam, Saudi Arabia', email: null, linkedin_url: null },
];

function scoreLeadRelevance(
  lead: typeof GCC_BUSINESS_DIRECTORY[0],
  criteria: FindLeadsInput['criteria'],
): { score: number; matched: string[] } {
  let score = 0;
  const matched: string[] = [];

  // Title match
  const titleLower = lead.title.toLowerCase();
  for (const targetTitle of criteria.job_titles) {
    if (titleLower.includes(targetTitle.toLowerCase()) || targetTitle.toLowerCase().includes(titleLower.split(' ')[0])) {
      score += 30;
      matched.push(`title:${targetTitle}`);
      break;
    }
  }

  // Industry match
  const industryLower = lead.industry.toLowerCase();
  for (const targetIndustry of criteria.industries) {
    if (industryLower.includes(targetIndustry.toLowerCase()) || targetIndustry.toLowerCase().includes(industryLower)) {
      score += 25;
      matched.push(`industry:${targetIndustry}`);
      break;
    }
  }

  // Region match
  const locationLower = lead.location.toLowerCase();
  for (const targetRegion of criteria.regions) {
    if (locationLower.includes(targetRegion.toLowerCase())) {
      score += 20;
      matched.push(`region:${targetRegion}`);
      break;
    }
  }

  // Keyword match
  if (criteria.keywords) {
    const haystack = `${lead.title} ${lead.company} ${lead.industry}`.toLowerCase();
    for (const kw of criteria.keywords) {
      if (haystack.includes(kw.toLowerCase())) {
        score += 15;
        matched.push(`keyword:${kw}`);
      }
    }
  }

  // Company size match
  if (criteria.company_size_min || criteria.company_size_max) {
    const sizeStr = lead.company_size.split('-');
    const avgSize = sizeStr.length === 2
      ? (parseInt(sizeStr[0]) + parseInt(sizeStr[1])) / 2
      : parseInt(sizeStr[0]) || 50;
    if ((!criteria.company_size_min || avgSize >= criteria.company_size_min) &&
        (!criteria.company_size_max || avgSize <= criteria.company_size_max)) {
      score += 10;
      matched.push('company_size:match');
    }
  }

  return { score: Math.min(score, 100), matched };
}

export async function findLeads(
  input: FindLeadsInput,
  stateManager: PipelineStateManager,
): Promise<LeadResult> {
  const startTime = Date.now();
  const { pipeline_id } = input;
  const limit = Math.min(input.limit || 50, 500);

  stateManager.startStep(pipeline_id, 'find_leads', input);

  try {
    logger.info('Finding leads', { pipeline_id, criteria: input.criteria, limit });

    // Score and rank leads from directory
    const scoredLeads = GCC_BUSINESS_DIRECTORY.map(lead => {
      const { score, matched } = scoreLeadRelevance(lead, input.criteria);
      return { ...lead, score, matched };
    });

    // Sort by relevance score, filter out zero-score
    const rankedLeads = scoredLeads
      .filter(l => l.score > 0)
      .sort((a, b) => b.score - a.score)
      .slice(0, limit);

    const leads = rankedLeads.map(l => ({
      id: uuidv4(),
      first_name: l.first_name,
      last_name: l.last_name,
      title: l.title,
      company: l.company,
      company_size: l.company_size,
      industry: l.industry,
      location: l.location,
      email: l.email || undefined,
      linkedin_url: l.linkedin_url || undefined,
      relevance_score: l.score,
      matched_keywords: l.matched,
    }));

    const duration_ms = Date.now() - startTime;
    const cost_usd = 0.005;

    const result: LeadResult = {
      pipeline_id,
      leads,
      total_found: scoredLeads.filter(l => l.score > 0).length,
      total_returned: leads.length,
      source: 'gcc_business_directory',
      leads_cost_usd: cost_usd,
      leads_duration_ms: duration_ms,
    };

    stateManager.completeStep(pipeline_id, 'find_leads', result, cost_usd, duration_ms);
    stateManager.updateArtifacts(pipeline_id, { leads: result });

    logger.info('Leads found', { pipeline_id, total_found: result.total_found, total_returned: result.total_returned });
    return result;
  } catch (error) {
    const errMsg = error instanceof Error ? error.message : String(error);
    stateManager.failStep(pipeline_id, 'find_leads', errMsg);
    throw error;
  }
}
