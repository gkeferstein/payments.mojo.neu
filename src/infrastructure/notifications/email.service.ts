/**
 * Email Notification Service
 * 
 * Vollständiger E-Mail-Service für payments.mojo:
 * - Willkommens-E-Mail nach Registrierung
 * - Reminder E-Mails (1, 2, 4, 7 Tage) wenn Stripe nicht abgeschlossen
 * - Stripe Onboarding Complete
 * - Milestone E-Mails (Erste Zahlung, 1000€, 5000€, 10000€)
 */

import { Resend } from 'resend';
import { createId } from '@paralleldrive/cuid2';
import * as fs from 'fs';
import { logger } from '../logging/logger';
import { db } from '../database';
import * as templates from './email-templates';

// ============================================================================
// Types
// ============================================================================

export type EmailType =
  | 'welcome'
  | 'reminder_1d'
  | 'reminder_2d'
  | 'reminder_4d'
  | 'reminder_7d'
  | 'stripe_complete'
  | 'first_payment'
  | 'milestone_1000'
  | 'milestone_5000'
  | 'milestone_10000'
  | 'waitlist_confirmation'
  | 'waitlist_activation'
  | 'invoice'
  | 'dispute_notification'
  | 'test';

interface EmailAttachment {
  filename: string;
  content?: Buffer;
  path?: string;
}

interface SendEmailParams {
  to: string;
  subject: string;
  html: string;
  text: string;
  emailType: EmailType;
  tenantId?: string;
  metadata?: Record<string, any>;
  attachments?: EmailAttachment[];
}


// ============================================================================
// Resend Client
// ============================================================================

let resendClient: Resend | null = null;

function getResendClient(): Resend | null {
  const apiKey = process.env.RESEND_API_KEY;
  
  if (!apiKey) {
    logger.debug('Resend not initialized: RESEND_API_KEY not set');
    return null;
  }

  if (!resendClient) {
    resendClient = new Resend(apiKey);
  }

  return resendClient;
}

function getFromEmail(): string {
  return process.env.RESEND_FROM_EMAIL || 'noreply@payments.mojo';
}

// ============================================================================
// Core Send Function
// ============================================================================

async function sendEmail(params: SendEmailParams): Promise<{ success: boolean; emailId?: string; error?: string }> {
  const client = getResendClient();
  const trackingId = createId();
  
  // Create tracking record
  try {
    await db('email_tracking').insert({
      id: trackingId,
      tenant_id: params.tenantId || null,
      email: params.to,
      email_type: params.emailType,
      subject: params.subject,
      status: 'pending',
      metadata: JSON.stringify(params.metadata || {}),
      created_at: new Date(),
      updated_at: new Date(),
    });
  } catch (err) {
    logger.warn('Failed to create email tracking record', { error: err });
  }

  if (!client) {
    logger.warn('Cannot send email: Resend not configured', { emailType: params.emailType });
    return { success: false, error: 'Resend not configured' };
  }

  try {
    const result = await client.emails.send({
      from: getFromEmail(),
      to: params.to,
      subject: params.subject,
      html: params.html,
      text: params.text,
      ...(params.attachments?.length ? { attachments: params.attachments } : {}),
    });

    if (result.error) {
      logger.error('Resend API error', { error: result.error, emailType: params.emailType });
      
      await db('email_tracking')
        .where('id', trackingId)
        .update({ status: 'failed', updated_at: new Date() });
      
      return { success: false, error: result.error.message };
    }

    // Update tracking record with success
    await db('email_tracking')
      .where('id', trackingId)
      .update({
        resend_id: result.data?.id,
        status: 'sent',
        sent_at: new Date(),
        updated_at: new Date(),
      });

    logger.info('Email sent successfully', {
      emailType: params.emailType,
      to: params.to,
      resendId: result.data?.id,
    });

    return { success: true, emailId: result.data?.id };
  } catch (error: any) {
    logger.error('Error sending email', {
      error: error.message,
      emailType: params.emailType,
      to: params.to,
    });

    await db('email_tracking')
      .where('id', trackingId)
      .update({ status: 'failed', updated_at: new Date() });

    return { success: false, error: error.message };
  }
}

// ============================================================================
// Public Email Functions
// ============================================================================

/**
 * Check if Resend is configured and working
 */
export function isConfigured(): boolean {
  return !!process.env.RESEND_API_KEY;
}

/**
 * Get connection status
 */
export async function getConnectionStatus(): Promise<{
  configured: boolean;
  connected: boolean;
  fromEmail: string;
  error?: string;
}> {
  const configured = isConfigured();
  
  if (!configured) {
    return {
      configured: false,
      connected: false,
      fromEmail: getFromEmail(),
      error: 'RESEND_API_KEY nicht gesetzt',
    };
  }

  try {
    const client = getResendClient();
    if (!client) throw new Error('Client not initialized');
    
    // Test API by fetching domains (lightweight call)
    const domains = await client.domains.list();
    
    return {
      configured: true,
      connected: !domains.error,
      fromEmail: getFromEmail(),
      error: domains.error?.message,
    };
  } catch (error: any) {
    return {
      configured: true,
      connected: false,
      fromEmail: getFromEmail(),
      error: error.message,
    };
  }
}

/**
 * Send test email
 */
export async function sendTestEmail(to: string): Promise<{ success: boolean; error?: string }> {
  const template = templates.testEmail();
  
  return sendEmail({
    to,
    subject: template.subject,
    html: template.html,
    text: template.text,
    emailType: 'test',
  });
}

/**
 * Send welcome email after user submits their email
 */
export async function sendWelcomeEmail(
  email: string, 
  firstName: string,
  tenantId?: string
): Promise<{ success: boolean; error?: string }> {
  // Check if already sent
  const existing = await db('email_tracking')
    .where('email', email)
    .where('email_type', 'welcome')
    .where('status', 'sent')
    .first();
  
  if (existing) {
    logger.debug('Welcome email already sent', { email });
    return { success: true };
  }

  const template = templates.welcomeEmail(firstName);
  
  return sendEmail({
    to: email,
    subject: template.subject,
    html: template.html,
    text: template.text,
    emailType: 'welcome',
    tenantId,
    metadata: { firstName },
  });
}

/**
 * Send reminder email
 */
export async function sendReminderEmail(
  email: string,
  firstName: string,
  days: 1 | 2 | 4 | 7,
  tenantId?: string
): Promise<{ success: boolean; error?: string }> {
  const emailType = `reminder_${days}d` as EmailType;
  
  // Check if already sent
  const existing = await db('email_tracking')
    .where('email', email)
    .where('email_type', emailType)
    .where('status', 'sent')
    .first();
  
  if (existing) {
    logger.debug('Reminder email already sent', { email, days });
    return { success: true };
  }

  const template = templates.reminderEmail(firstName, days);
  
  return sendEmail({
    to: email,
    subject: template.subject,
    html: template.html,
    text: template.text,
    emailType,
    tenantId,
    metadata: { firstName, daysSinceSignup: days },
  });
}

/**
 * Send Stripe onboarding complete email
 */
export async function sendStripeCompleteEmail(
  email: string,
  firstName: string,
  businessName: string,
  tenantId: string
): Promise<{ success: boolean; error?: string }> {
  // Check if already sent
  const existing = await db('email_tracking')
    .where('email', email)
    .where('email_type', 'stripe_complete')
    .where('status', 'sent')
    .first();
  
  if (existing) {
    logger.debug('Stripe complete email already sent', { email });
    return { success: true };
  }

  const template = templates.stripeCompleteEmail(firstName, businessName);
  
  return sendEmail({
    to: email,
    subject: template.subject,
    html: template.html,
    text: template.text,
    emailType: 'stripe_complete',
    tenantId,
    metadata: { firstName, businessName },
  });
}

/**
 * Send first payment celebration email
 */
export async function sendFirstPaymentEmail(
  email: string,
  firstName: string,
  amount: number,
  currency: string,
  tenantId: string
): Promise<{ success: boolean; error?: string }> {
  // Check if already sent
  const existing = await db('email_tracking')
    .where('tenant_id', tenantId)
    .where('email_type', 'first_payment')
    .where('status', 'sent')
    .first();
  
  if (existing) {
    logger.debug('First payment email already sent', { tenantId });
    return { success: true };
  }

  const template = templates.firstPaymentEmail(firstName, amount, currency);
  
  return sendEmail({
    to: email,
    subject: template.subject,
    html: template.html,
    text: template.text,
    emailType: 'first_payment',
    tenantId,
    metadata: { firstName, amount, currency },
  });
}

/**
 * Send milestone email (1000€, 5000€, 10000€)
 */
export async function sendMilestoneEmail(
  email: string,
  firstName: string,
  milestone: 1000 | 5000 | 10000,
  currency: string,
  tenantId: string
): Promise<{ success: boolean; error?: string }> {
  const emailType = `milestone_${milestone}` as EmailType;
  
  // Check if already sent
  const existing = await db('email_tracking')
    .where('tenant_id', tenantId)
    .where('email_type', emailType)
    .where('status', 'sent')
    .first();
  
  if (existing) {
    logger.debug('Milestone email already sent', { tenantId, milestone });
    return { success: true };
  }

  const template = templates.milestoneEmail(firstName, milestone, currency);
  
  return sendEmail({
    to: email,
    subject: template.subject,
    html: template.html,
    text: template.text,
    emailType,
    tenantId,
    metadata: { firstName, milestone, currency },
  });
}

// ============================================================================
// Waitlist Emails
// ============================================================================

/**
 * Send waitlist confirmation email when user joins the waitlist
 */
export async function sendWaitlistConfirmationEmail(
  email: string,
  position: number
): Promise<{ success: boolean; error?: string }> {
  // Check if already sent
  const existing = await db('email_tracking')
    .where('email', email)
    .where('email_type', 'waitlist_confirmation')
    .where('status', 'sent')
    .first();
  
  if (existing) {
    logger.debug('Waitlist confirmation email already sent', { email });
    return { success: true };
  }

  const template = templates.waitlistConfirmationEmail(position);
  
  return sendEmail({
    to: email,
    subject: template.subject,
    html: template.html,
    text: template.text,
    emailType: 'waitlist_confirmation',
    metadata: { position },
  });
}

/**
 * Send waitlist activation email when admin activates a waitlist entry
 */
export async function sendWaitlistActivationEmail(
  email: string
): Promise<{ success: boolean; error?: string }> {
  // Check if already sent
  const existing = await db('email_tracking')
    .where('email', email)
    .where('email_type', 'waitlist_activation')
    .where('status', 'sent')
    .first();
  
  if (existing) {
    logger.debug('Waitlist activation email already sent', { email });
    return { success: true };
  }

  const template = templates.waitlistActivationEmail();
  
  return sendEmail({
    to: email,
    subject: template.subject,
    html: template.html,
    text: template.text,
    emailType: 'waitlist_activation',
    metadata: {},
  });
}

// ============================================================================
// Onboarding Tracking
// ============================================================================

/**
 * Register email for onboarding tracking (for reminder emails)
 */
export async function registerOnboardingEmail(
  email: string,
  firstName?: string,
  lastName?: string,
  tenantId?: string,
  clerkUserId?: string
): Promise<void> {
  try {
    // Upsert - update if exists, insert if not
    const existing = await db('onboarding_tracking').where('email', email).first();
    
    if (existing) {
      await db('onboarding_tracking')
        .where('email', email)
        .update({
          first_name: firstName || existing.first_name,
          last_name: lastName || existing.last_name,
          tenant_id: tenantId || existing.tenant_id,
          clerk_user_id: clerkUserId || existing.clerk_user_id,
          updated_at: new Date(),
        });
    } else {
      await db('onboarding_tracking').insert({
        id: createId(),
        email,
        first_name: firstName,
        last_name: lastName,
        tenant_id: tenantId,
        clerk_user_id: clerkUserId,
        email_submitted_at: new Date(),
        created_at: new Date(),
        updated_at: new Date(),
      });
    }

    logger.info('Onboarding email registered', { email, tenantId });
  } catch (error: any) {
    logger.error('Failed to register onboarding email', { error: error.message, email });
  }
}

/**
 * Mark Stripe as completed for onboarding tracking
 */
export async function markStripeComplete(email: string): Promise<void> {
  try {
    await db('onboarding_tracking')
      .where('email', email)
      .update({
        stripe_completed: true,
        stripe_completed_at: new Date(),
        updated_at: new Date(),
      });

    logger.info('Stripe marked as complete', { email });
  } catch (error: any) {
    logger.error('Failed to mark Stripe complete', { error: error.message, email });
  }
}

/**
 * Get users who need reminder emails
 */
export async function getUsersNeedingReminders(): Promise<Array<{
  email: string;
  firstName: string;
  daysSinceSignup: number;
  reminderType: 1 | 2 | 4 | 7;
  tenantId?: string;
}>> {
  try {
    const now = new Date();
    const users = await db('onboarding_tracking')
      .where('stripe_completed', false)
      .select('*');

    const needReminders: Array<{
      email: string;
      firstName: string;
      daysSinceSignup: number;
      reminderType: 1 | 2 | 4 | 7;
      tenantId?: string;
    }> = [];

    for (const user of users) {
      const daysSinceSignup = Math.floor(
        (now.getTime() - new Date(user.email_submitted_at).getTime()) / (1000 * 60 * 60 * 24)
      );

      // Check which reminder to send
      if (daysSinceSignup >= 7 && !user.reminder_7d_sent) {
        needReminders.push({
          email: user.email,
          firstName: user.first_name || 'du',
          daysSinceSignup,
          reminderType: 7,
          tenantId: user.tenant_id,
        });
      } else if (daysSinceSignup >= 4 && !user.reminder_4d_sent) {
        needReminders.push({
          email: user.email,
          firstName: user.first_name || 'du',
          daysSinceSignup,
          reminderType: 4,
          tenantId: user.tenant_id,
        });
      } else if (daysSinceSignup >= 2 && !user.reminder_2d_sent) {
        needReminders.push({
          email: user.email,
          firstName: user.first_name || 'du',
          daysSinceSignup,
          reminderType: 2,
          tenantId: user.tenant_id,
        });
      } else if (daysSinceSignup >= 1 && !user.reminder_1d_sent) {
        needReminders.push({
          email: user.email,
          firstName: user.first_name || 'du',
          daysSinceSignup,
          reminderType: 1,
          tenantId: user.tenant_id,
        });
      }
    }

    return needReminders;
  } catch (error: any) {
    logger.error('Failed to get users needing reminders', { error: error.message });
    return [];
  }
}

/**
 * Mark reminder as sent
 */
export async function markReminderSent(email: string, reminderType: 1 | 2 | 4 | 7): Promise<void> {
  const column = `reminder_${reminderType}d_sent`;
  
  try {
    await db('onboarding_tracking')
      .where('email', email)
      .update({
        [column]: true,
        updated_at: new Date(),
      });

    logger.info('Reminder marked as sent', { email, reminderType });
  } catch (error: any) {
    logger.error('Failed to mark reminder sent', { error: error.message, email, reminderType });
  }
}

// ============================================================================
// Milestone Tracking
// ============================================================================

/**
 * Initialize or get tenant milestones
 */
export async function getOrCreateMilestones(tenantId: string): Promise<{
  stripeComplete: boolean;
  firstPayment: boolean;
  milestone1000: boolean;
  milestone5000: boolean;
  milestone10000: boolean;
  totalRevenue: number;
}> {
  try {
    let milestone = await db('tenant_milestones').where('tenant_id', tenantId).first();
    
    if (!milestone) {
      await db('tenant_milestones').insert({
        id: createId(),
        tenant_id: tenantId,
        created_at: new Date(),
        updated_at: new Date(),
      });
      milestone = await db('tenant_milestones').where('tenant_id', tenantId).first();
    }

    return {
      stripeComplete: milestone.stripe_onboarding_complete,
      firstPayment: milestone.first_payment_received,
      milestone1000: milestone.milestone_1000_reached,
      milestone5000: milestone.milestone_5000_reached,
      milestone10000: milestone.milestone_10000_reached,
      totalRevenue: milestone.total_revenue,
    };
  } catch (error: any) {
    logger.error('Failed to get/create milestones', { error: error.message, tenantId });
    return {
      stripeComplete: false,
      firstPayment: false,
      milestone1000: false,
      milestone5000: false,
      milestone10000: false,
      totalRevenue: 0,
    };
  }
}

/**
 * Update milestones and send emails if needed
 */
export async function updateMilestonesOnPayment(
  tenantId: string,
  paymentAmount: number,
  email: string,
  firstName: string,
  currency: string = 'EUR'
): Promise<void> {
  try {
    const milestones = await getOrCreateMilestones(tenantId);
    const newTotal = milestones.totalRevenue + paymentAmount;
    
    // Update total revenue
    await db('tenant_milestones')
      .where('tenant_id', tenantId)
      .update({
        total_revenue: newTotal,
        updated_at: new Date(),
      });

    // Check and send milestone emails
    
    // First payment
    if (!milestones.firstPayment) {
      await db('tenant_milestones')
        .where('tenant_id', tenantId)
        .update({
          first_payment_received: true,
          first_payment_at: new Date(),
          first_payment_amount: paymentAmount,
        });
      
      await sendFirstPaymentEmail(email, firstName, paymentAmount, currency, tenantId);
    }

    // 1000€ milestone
    if (!milestones.milestone1000 && newTotal >= 100000) { // 1000€ in cents
      await db('tenant_milestones')
        .where('tenant_id', tenantId)
        .update({
          milestone_1000_reached: true,
          milestone_1000_at: new Date(),
        });
      
      await sendMilestoneEmail(email, firstName, 1000, currency, tenantId);
    }

    // 5000€ milestone
    if (!milestones.milestone5000 && newTotal >= 500000) { // 5000€ in cents
      await db('tenant_milestones')
        .where('tenant_id', tenantId)
        .update({
          milestone_5000_reached: true,
          milestone_5000_at: new Date(),
        });
      
      await sendMilestoneEmail(email, firstName, 5000, currency, tenantId);
    }

    // 10000€ milestone
    if (!milestones.milestone10000 && newTotal >= 1000000) { // 10000€ in cents
      await db('tenant_milestones')
        .where('tenant_id', tenantId)
        .update({
          milestone_10000_reached: true,
          milestone_10000_at: new Date(),
        });
      
      await sendMilestoneEmail(email, firstName, 10000, currency, tenantId);
    }

    logger.info('Milestones updated', { tenantId, newTotal, paymentAmount });
  } catch (error: any) {
    logger.error('Failed to update milestones', { error: error.message, tenantId });
  }
}

/**
 * Mark Stripe onboarding as complete in milestones
 */
export async function markStripeOnboardingComplete(
  tenantId: string,
  email: string,
  firstName: string,
  businessName: string
): Promise<void> {
  try {
    const milestones = await getOrCreateMilestones(tenantId);
    
    if (!milestones.stripeComplete) {
      await db('tenant_milestones')
        .where('tenant_id', tenantId)
        .update({
          stripe_onboarding_complete: true,
          stripe_completed_at: new Date(),
          updated_at: new Date(),
        });

      // Mark in onboarding tracking too
      await markStripeComplete(email);

      // Send email
      await sendStripeCompleteEmail(email, firstName, businessName, tenantId);
    }
  } catch (error: any) {
    logger.error('Failed to mark Stripe onboarding complete', { error: error.message, tenantId });
  }
}

// ============================================================================
// Stats & Admin
// ============================================================================

/**
 * Get email statistics
 */
export async function getEmailStats(): Promise<{
  totalSent: number;
  last24h: number;
  last7d: number;
  byType: Record<string, number>;
  byStatus: Record<string, number>;
}> {
  try {
    const now = new Date();
    const last24h = new Date(now.getTime() - 24 * 60 * 60 * 1000);
    const last7d = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);

    const total = await db('email_tracking').count('id as count').first();
    const recent24h = await db('email_tracking')
      .where('sent_at', '>=', last24h)
      .count('id as count')
      .first();
    const recent7d = await db('email_tracking')
      .where('sent_at', '>=', last7d)
      .count('id as count')
      .first();

    const byType = await db('email_tracking')
      .select('email_type')
      .count('id as count')
      .groupBy('email_type');

    const byStatus = await db('email_tracking')
      .select('status')
      .count('id as count')
      .groupBy('status');

    return {
      totalSent: Number(total?.count) || 0,
      last24h: Number(recent24h?.count) || 0,
      last7d: Number(recent7d?.count) || 0,
      byType: Object.fromEntries(byType.map(r => [r.email_type, Number(r.count)])),
      byStatus: Object.fromEntries(byStatus.map(r => [r.status, Number(r.count)])),
    };
  } catch (error: any) {
    logger.error('Failed to get email stats', { error: error.message });
    return {
      totalSent: 0,
      last24h: 0,
      last7d: 0,
      byType: {},
      byStatus: {},
    };
  }
}

// ============================================================================
// Invoice & Transaction Emails
// ============================================================================

/**
 * Send invoice email with PDF attachment
 * @param recipientEmail - Customer email address
 * @param invoiceNumber - Invoice number (e.g., "INV-2026-0001")
 * @param invoiceId - Invoice ID for tracking
 * @param pdfPath - Absolute path to the generated PDF file
 * @param tenantId - Tenant ID for tracking
 * @param totalAmount - Invoice total (formatted string)
 */
export async function sendInvoiceEmail(
  recipientEmail: string,
  invoiceNumber: string,
  invoiceId: string,
  pdfPath: string,
  tenantId?: string,
  totalAmount?: string
): Promise<{ success: boolean; error?: string }> {
  // Read PDF file for attachment
  let pdfContent: Buffer;
  try {
    pdfContent = fs.readFileSync(pdfPath);
  } catch (error: any) {
    logger.error('Failed to read invoice PDF for email', { pdfPath, invoiceId, error: error.message });
    return { success: false, error: `Failed to read PDF: ${error.message}` };
  }

  const amountText = totalAmount ? ` über ${totalAmount}` : '';
  const subject = `Rechnung ${invoiceNumber}${amountText}`;

  const html = `
    <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
      <h2 style="color: #1a1a2e;">Rechnung ${invoiceNumber}</h2>
      <p>Sehr geehrte Damen und Herren,</p>
      <p>anbei erhalten Sie Ihre Rechnung${amountText}.</p>
      <p>Die Rechnung finden Sie als PDF im Anhang dieser E-Mail.</p>
      <br/>
      <p>Mit freundlichen Grüßen<br/>Ihr MOJO Payments Team</p>
      <hr style="border: none; border-top: 1px solid #eee; margin: 20px 0;"/>
      <p style="color: #888; font-size: 12px;">Diese E-Mail wurde automatisch erstellt. Bitte antworten Sie nicht auf diese E-Mail.</p>
    </div>
  `;

  const text = `Rechnung ${invoiceNumber}\n\nSehr geehrte Damen und Herren,\n\nanbei erhalten Sie Ihre Rechnung${amountText}.\n\nDie Rechnung finden Sie als PDF im Anhang dieser E-Mail.\n\nMit freundlichen Grüßen\nIhr MOJO Payments Team`;

  return sendEmail({
    to: recipientEmail,
    subject,
    html,
    text,
    emailType: 'invoice',
    tenantId,
    metadata: { invoiceId, invoiceNumber },
    attachments: [
      {
        filename: `${invoiceNumber}.pdf`,
        content: pdfContent,
      },
    ],
  });
}

/**
 * Send dispute notification email to tenant
 */
export async function sendDisputeNotificationEmail(
  tenantEmail: string,
  disputeDetails: {
    paymentId: string;
    amount: number;
    currency: string;
    reason: string;
    stripeDisputeId: string;
  },
  tenantId: string
): Promise<{ success: boolean; error?: string }> {
  const formattedAmount = new Intl.NumberFormat('de-DE', {
    style: 'currency',
    currency: disputeDetails.currency,
  }).format(disputeDetails.amount / 100);

  const subject = `⚠️ Zahlungsstreitfall – ${formattedAmount}`;

  const html = `
    <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
      <h2 style="color: #dc2626;">⚠️ Neuer Zahlungsstreitfall</h2>
      <p>Für eine Ihrer Zahlungen wurde ein Streitfall (Dispute) eröffnet.</p>
      <table style="width: 100%; border-collapse: collapse; margin: 16px 0;">
        <tr><td style="padding: 8px; border-bottom: 1px solid #eee; font-weight: bold;">Betrag</td><td style="padding: 8px; border-bottom: 1px solid #eee;">${formattedAmount}</td></tr>
        <tr><td style="padding: 8px; border-bottom: 1px solid #eee; font-weight: bold;">Grund</td><td style="padding: 8px; border-bottom: 1px solid #eee;">${disputeDetails.reason}</td></tr>
        <tr><td style="padding: 8px; border-bottom: 1px solid #eee; font-weight: bold;">Dispute-ID</td><td style="padding: 8px; border-bottom: 1px solid #eee;">${disputeDetails.stripeDisputeId}</td></tr>
      </table>
      <p><strong>Wichtig:</strong> Bitte reagieren Sie zeitnah auf diesen Streitfall in Ihrem Stripe Dashboard.</p>
      <p>Mit freundlichen Grüßen<br/>Ihr MOJO Payments Team</p>
    </div>
  `;

  const text = `Neuer Zahlungsstreitfall\n\nBetrag: ${formattedAmount}\nGrund: ${disputeDetails.reason}\nDispute-ID: ${disputeDetails.stripeDisputeId}\n\nBitte reagieren Sie zeitnah auf diesen Streitfall in Ihrem Stripe Dashboard.`;

  return sendEmail({
    to: tenantEmail,
    subject,
    html,
    text,
    emailType: 'dispute_notification',
    tenantId,
    metadata: disputeDetails,
  });
}

// ============================================================================
// Legacy exports for backwards compatibility
// ============================================================================

export async function sendPaymentFailedEmail(
  customerEmail: string,
  orderNumber: string,
  paymentAmount: number,
  currency: string = 'EUR',
  failureReason?: string
): Promise<boolean> {
  const client = getResendClient();
  
  if (!client) {
    logger.warn('Cannot send payment failed email: Resend not configured');
    return false;
  }

  const formattedAmount = new Intl.NumberFormat('de-DE', {
    style: 'currency',
    currency,
  }).format(paymentAmount / 100);

  const reasonText = failureReason ? ` Grund: ${failureReason}` : '';

  try {
    const result = await client.emails.send({
      from: getFromEmail(),
      to: customerEmail,
      subject: `Zahlung fehlgeschlagen - Bestellung ${orderNumber}`,
      html: `<p>Ihre Zahlung über ${formattedAmount} für Bestellung ${orderNumber} ist fehlgeschlagen.${reasonText}</p>`,
      text: `Ihre Zahlung über ${formattedAmount} für Bestellung ${orderNumber} ist fehlgeschlagen.${reasonText}`,
    });

    return !result.error;
  } catch (error) {
    logger.error('Error sending payment failed email', { error });
    return false;
  }
}
