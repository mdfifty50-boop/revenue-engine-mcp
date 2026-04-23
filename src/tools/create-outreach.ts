import fs from 'node:fs';
import type { CreateOutreachInput, OutreachResult } from '../types.js';
import { PipelineStateManager } from '../pipeline/state.js';
import { isGccRegion } from '../config.js';
import { readDataDir } from '../utils/data-path.js';
import { logger } from '../utils/logger.js';

interface TemplateStep {
  step_number: number;
  delay_days: number;
  subject: string | null;
  body: string;
  personalization_tokens: string[];
}

interface OutreachTemplate {
  name: string;
  channel: string;
  tone: string;
  steps: TemplateStep[];
}

function loadOutreachTemplates(): OutreachTemplate[] {
  const files = readDataDir('outreach-templates');
  const templates: OutreachTemplate[] = [];
  for (const filePath of files) {
    try {
      templates.push(JSON.parse(fs.readFileSync(filePath, 'utf-8')));
    } catch { /* skip invalid files */ }
  }
  return templates;
}

function selectTemplate(channel: string, region: string, templates: OutreachTemplate[]): OutreachTemplate | null {
  // Prefer GCC template for GCC regions
  if (isGccRegion(region)) {
    const gccTemplate = templates.find(t =>
      t.channel === channel && (t.name.toLowerCase().includes('gcc') || t.name.toLowerCase().includes('compliance'))
    );
    if (gccTemplate) return gccTemplate;
  }

  // Channel-specific
  const channelTemplate = templates.find(t => t.channel === channel);
  if (channelTemplate) return channelTemplate;

  // Fallback to any email template
  return templates.find(t => t.channel === 'email') || null;
}

function personalizeTemplate(template: OutreachTemplate, context: {
  productName: string;
  productUrl: string;
  persona: CreateOutreachInput['persona'];
  region: string;
}): OutreachResult['sequences'][0] {
  const steps = template.steps.map(step => {
    let body = step.body;

    // Replace known tokens with contextual defaults
    const replacements: Record<string, string> = {
      '{{product_name}}': context.productName,
      '{{product_url}}': context.productUrl,
      '{{pain_point}}': context.persona.pain_points[0] || 'operational inefficiency',
      '{{pain_point_detail}}': context.persona.pain_points.join(', '),
      '{{industry}}': context.persona.industry,
      '{{persona_title}}': context.persona.title,
      '{{region}}': context.region,
      '{{value_prop}}': `streamline ${context.persona.pain_points[0] || 'operations'} with automation`,
      '{{key_benefit}}': `reduce costs and improve efficiency in ${context.persona.industry}`,
      '{{metric}}': '40% cost reduction',
      '{{timeframe}}': '30 days',
      '{{social_proof}}': `Trusted by 50+ ${context.persona.industry} companies in the ${context.region} region`,
      '{{current_quarter}}': `Q${Math.ceil((new Date().getMonth() + 1) / 3)}`,
      '{{sender_name}}': 'Revenue Engine Team',
      '{{sender_email}}': 'hello@revenueengine.app',
    };

    for (const [token, value] of Object.entries(replacements)) {
      body = body.split(token).join(value);
    }

    let subject = step.subject;
    if (subject) {
      for (const [token, value] of Object.entries(replacements)) {
        subject = subject.split(token).join(value);
      }
    }

    // Collect remaining personalization tokens
    const remainingTokens = (body.match(/\{\{[a-z_]+\}\}/g) || []) as string[];

    return {
      step_number: step.step_number,
      delay_days: step.delay_days,
      subject: subject || undefined,
      body,
      personalization_tokens: remainingTokens,
    };
  });

  return {
    channel: template.channel as 'email' | 'linkedin' | 'whatsapp',
    steps,
  };
}

export async function createOutreach(
  input: CreateOutreachInput,
  stateManager: PipelineStateManager,
): Promise<OutreachResult> {
  const startTime = Date.now();
  const { pipeline_id } = input;
  const channels = input.channels || ['email'];

  const pipeline = stateManager.getPipeline(pipeline_id);
  const spec = pipeline.artifacts.product_spec;
  const deployment = pipeline.artifacts.deployment;

  stateManager.startStep(pipeline_id, 'create_outreach', input);

  try {
    const templates = loadOutreachTemplates();
    const productName = spec?.product_name || 'Our Product';
    const productUrl = deployment?.url || 'https://example.com';
    const region = spec?.gcc_adaptations ? 'GCC' : 'global';

    const sequences: OutreachResult['sequences'] = [];

    for (const channel of channels) {
      const template = selectTemplate(channel, region, templates);
      if (template) {
        const sequence = personalizeTemplate(template, {
          productName,
          productUrl,
          persona: input.persona,
          region,
        });
        sequences.push(sequence);
      } else {
        // Generate a basic sequence if no template found
        const steps = [];
        const seqLength = input.sequence_length || 3;
        for (let i = 1; i <= seqLength; i++) {
          steps.push({
            step_number: i,
            delay_days: i === 1 ? 0 : (i - 1) * 3,
            subject: channel === 'email' ? `${productName} — solving ${input.persona.pain_points[0] || 'your challenges'} (${i}/${seqLength})` : undefined,
            body: `Hi {{first_name}}, I'm reaching out about ${productName}, which helps ${input.persona.title}s in ${input.persona.industry} with ${input.persona.pain_points.join(' and ')}. ${i > 1 ? 'Following up on my previous message.' : 'Would love to show you a quick demo.'} Check it out: ${productUrl}`,
            personalization_tokens: ['{{first_name}}', '{{company_name}}'],
          });
        }
        sequences.push({ channel, steps });
      }
    }

    // Generate landing page copy
    const landing_page_copy = {
      headline: `${productName}: ${spec?.tagline || 'The Smarter Way'}`,
      subheadline: spec?.description || `Built for ${input.persona.industry} professionals who need results.`,
      value_props: input.persona.pain_points.map(p => `Solves: ${p}`),
      cta_text: 'Start Free Trial',
      social_proof_suggestions: [
        `"${productName} saved us 20 hours/week" — ${input.persona.industry} Company`,
        `Trusted by 100+ companies in ${region}`,
        `4.8/5 rating from verified users`,
      ],
    };

    const duration_ms = Date.now() - startTime;
    const cost_usd = 0.005;

    const result: OutreachResult = {
      pipeline_id,
      sequences,
      landing_page_copy,
      outreach_cost_usd: cost_usd,
      outreach_duration_ms: duration_ms,
    };

    stateManager.completeStep(pipeline_id, 'create_outreach', result, cost_usd, duration_ms);
    stateManager.updateArtifacts(pipeline_id, { outreach: result });

    logger.info('Outreach created', { pipeline_id, channels: channels.length, sequences: sequences.length });
    return result;
  } catch (error) {
    const errMsg = error instanceof Error ? error.message : String(error);
    stateManager.failStep(pipeline_id, 'create_outreach', errMsg);
    throw error;
  }
}
