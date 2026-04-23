import { v4 as uuidv4 } from 'uuid';
import type { ActivatePaymentsInput, PaymentResult } from '../types.js';
import { PipelineStateManager } from '../pipeline/state.js';
import { logger } from '../utils/logger.js';

export async function activatePayments(
  input: ActivatePaymentsInput,
  stateManager: PipelineStateManager,
): Promise<PaymentResult> {
  const startTime = Date.now();
  const { pipeline_id, provider } = input;

  stateManager.startStep(pipeline_id, 'activate_payments', input);

  try {
    const pipeline = stateManager.getPipeline(pipeline_id);
    const productName = pipeline.artifacts.product_spec?.product_name || 'Product';
    const deploymentUrl = pipeline.artifacts.deployment?.url;

    const products_created: PaymentResult['products_created'] = [];

    for (const tier of input.tiers) {
      const productId = `prod_${uuidv4().replace(/-/g, '').slice(0, 16)}`;
      const priceId = `price_${uuidv4().replace(/-/g, '').slice(0, 16)}`;

      let checkoutUrl: string;

      if (provider === 'x402') {
        const wallet = input.x402_wallet_address || process.env.MCP_WALLET || '0x0000000000000000000000000000000000000000';
        checkoutUrl = `x402://pay?to=${wallet}&amount=${tier.price_usd}&currency=USDC&chain=base&product=${encodeURIComponent(tier.name)}&billing=${tier.billing}`;
      } else if (provider === 'paddle') {
        checkoutUrl = `https://checkout.paddle.com/pay/${priceId}?product=${encodeURIComponent(`${productName} - ${tier.name}`)}`;
      } else {
        checkoutUrl = `https://checkout.stripe.com/pay/${priceId}?product=${encodeURIComponent(`${productName} - ${tier.name}`)}`;
      }

      products_created.push({
        name: `${productName} - ${tier.name}`,
        product_id: productId,
        price_id: priceId,
        checkout_url: checkoutUrl,
        price_usd: tier.price_usd,
      });
    }

    let webhookUrl: string;
    let dashboardUrl: string;

    switch (provider) {
      case 'x402':
        webhookUrl = deploymentUrl ? `${deploymentUrl}/api/webhooks/x402` : 'https://your-app.vercel.app/api/webhooks/x402';
        dashboardUrl = 'https://xpay.sh/dashboard';
        break;
      case 'paddle':
        webhookUrl = deploymentUrl ? `${deploymentUrl}/api/webhooks/paddle` : 'https://your-app.vercel.app/api/webhooks/paddle';
        dashboardUrl = 'https://vendors.paddle.com';
        break;
      default:
        webhookUrl = deploymentUrl ? `${deploymentUrl}/api/webhooks/stripe` : 'https://your-app.vercel.app/api/webhooks/stripe';
        dashboardUrl = 'https://dashboard.stripe.com';
    }

    const duration_ms = Date.now() - startTime;
    const cost_usd = 0.001;

    const result: PaymentResult = {
      pipeline_id,
      provider,
      products_created,
      webhook_url: webhookUrl,
      dashboard_url: dashboardUrl,
      payment_cost_usd: cost_usd,
      payment_duration_ms: duration_ms,
    };

    stateManager.completeStep(pipeline_id, 'activate_payments', result, cost_usd, duration_ms);
    stateManager.updateArtifacts(pipeline_id, { payments: result });

    logger.info('Payments activated', { pipeline_id, provider, products: products_created.length });
    return result;
  } catch (error) {
    const errMsg = error instanceof Error ? error.message : String(error);
    stateManager.failStep(pipeline_id, 'activate_payments', errMsg);
    throw error;
  }
}
