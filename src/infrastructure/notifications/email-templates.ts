/**
 * Email Templates for payments.mojo
 * 
 * Alle E-Mail-Templates als Funktionen, die HTML und Text zurückgeben.
 */

const BRAND_COLOR = '#6366f1'; // Primary color
const BRAND_NAME = 'payments.mojo';
const SUPPORT_EMAIL = process.env.SUPPORT_EMAIL || 'support@payments.mojo';

// ============================================================================
// Base Template
// ============================================================================

function baseTemplate(content: string, preheader?: string): string {
  return `
<!DOCTYPE html>
<html lang="de">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <meta http-equiv="X-UA-Compatible" content="IE=edge">
  ${preheader ? `<span style="display:none !important;visibility:hidden;mso-hide:all;font-size:1px;line-height:1px;max-height:0px;max-width:0px;opacity:0;overflow:hidden;">${preheader}</span>` : ''}
  <style>
    @import url('https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&display=swap');
    body { font-family: 'Inter', system-ui, -apple-system, sans-serif; }
  </style>
</head>
<body style="margin: 0; padding: 0; background-color: #f4f4f5; font-family: 'Inter', system-ui, -apple-system, sans-serif;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color: #f4f4f5;">
    <tr>
      <td align="center" style="padding: 40px 20px;">
        <table role="presentation" width="600" cellspacing="0" cellpadding="0" style="background-color: #ffffff; border-radius: 12px; overflow: hidden; box-shadow: 0 4px 6px rgba(0, 0, 0, 0.05);">
          <!-- Header -->
          <tr>
            <td style="background: linear-gradient(135deg, ${BRAND_COLOR} 0%, #8b5cf6 100%); padding: 32px 40px; text-align: center;">
              <h1 style="margin: 0; color: #ffffff; font-size: 24px; font-weight: 700; letter-spacing: -0.5px;">
                ${BRAND_NAME}
              </h1>
            </td>
          </tr>
          <!-- Content -->
          <tr>
            <td style="padding: 40px;">
              ${content}
            </td>
          </tr>
          <!-- Footer -->
          <tr>
            <td style="padding: 24px 40px; background-color: #f9fafb; border-top: 1px solid #e5e7eb;">
              <p style="margin: 0 0 8px; color: #6b7280; font-size: 13px; text-align: center;">
                ${BRAND_NAME} - Zahlungen & Buchhaltung für Coaches
              </p>
              <p style="margin: 0; color: #9ca3af; font-size: 12px; text-align: center;">
                <a href="mailto:${SUPPORT_EMAIL}" style="color: ${BRAND_COLOR}; text-decoration: none;">Support kontaktieren</a>
              </p>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>
  `.trim();
}

function buttonStyle(): string {
  return `display: inline-block; padding: 14px 28px; background-color: ${BRAND_COLOR}; color: #ffffff; text-decoration: none; border-radius: 8px; font-weight: 600; font-size: 15px;`;
}

// ============================================================================
// 1. Welcome Email - Nach E-Mail-Eingabe
// ============================================================================

export function welcomeEmail(firstName: string): { subject: string; html: string; text: string } {
  const subject = `Willkommen bei ${BRAND_NAME}, ${firstName}!`;
  
  const html = baseTemplate(`
    <h2 style="margin: 0 0 16px; color: #111827; font-size: 22px; font-weight: 600;">
      Hallo ${firstName}! 👋
    </h2>
    <p style="margin: 0 0 24px; color: #4b5563; font-size: 15px; line-height: 1.7;">
      Schön, dass du dabei bist! Du bist nur noch wenige Schritte davon entfernt, 
      Zahlungen zu empfangen und deine Buchhaltung zu automatisieren.
    </p>
    
    <div style="background-color: #f0fdf4; border-radius: 8px; padding: 20px; margin-bottom: 24px; border-left: 4px solid #22c55e;">
      <p style="margin: 0 0 12px; color: #166534; font-weight: 600;">Was dich erwartet:</p>
      <ul style="margin: 0; padding-left: 20px; color: #15803d;">
        <li style="margin-bottom: 8px;">Zahlungen in wenigen Minuten empfangen</li>
        <li style="margin-bottom: 8px;">Automatische Rechnungen & Buchhaltung</li>
        <li style="margin-bottom: 8px;">Steuerberater-Export mit einem Klick</li>
        <li>KI-gestützte Buchhaltungsfragen</li>
      </ul>
    </div>
    
    <p style="margin: 0 0 24px; color: #4b5563; font-size: 15px; line-height: 1.7;">
      <strong>Nächster Schritt:</strong> Verbinde dein Stripe-Konto, um Zahlungen zu empfangen.
      Das dauert nur 5 Minuten.
    </p>
    
    <div style="text-align: center; margin: 32px 0;">
      <a href="${process.env.FRONTEND_URL || 'https://app.payments.mojo'}/onboarding/stripe" style="${buttonStyle()}">
        Jetzt Stripe verbinden →
      </a>
    </div>
    
    <p style="margin: 0; color: #6b7280; font-size: 14px;">
      Bei Fragen sind wir jederzeit für dich da!<br>
      <strong>Dein ${BRAND_NAME} Team</strong>
    </p>
  `, `Willkommen bei ${BRAND_NAME}! Nur noch wenige Schritte bis zu deinen ersten Zahlungen.`);

  const text = `
Hallo ${firstName}!

Willkommen bei ${BRAND_NAME}!

Schön, dass du dabei bist! Du bist nur noch wenige Schritte davon entfernt, Zahlungen zu empfangen und deine Buchhaltung zu automatisieren.

Was dich erwartet:
- Zahlungen in wenigen Minuten empfangen
- Automatische Rechnungen & Buchhaltung
- Steuerberater-Export mit einem Klick
- KI-gestützte Buchhaltungsfragen

Nächster Schritt: Verbinde dein Stripe-Konto, um Zahlungen zu empfangen.

Link: ${process.env.FRONTEND_URL || 'https://app.payments.mojo'}/onboarding/stripe

Bei Fragen sind wir jederzeit für dich da!
Dein ${BRAND_NAME} Team
  `.trim();

  return { subject, html, text };
}

// ============================================================================
// 2. Reminder Emails - Stripe nicht abgeschlossen
// ============================================================================

export function reminderEmail(
  firstName: string, 
  daysSinceSignup: 1 | 2 | 4 | 7
): { subject: string; html: string; text: string } {
  const subjects: Record<number, string> = {
    1: `${firstName}, dein Zahlungskonto wartet auf dich`,
    2: `Nur noch ein Schritt, ${firstName}!`,
    4: `${firstName}, verpasse nicht deine Einnahmen`,
    7: `Letzte Erinnerung: Aktiviere dein ${BRAND_NAME} Konto`,
  };

  const messages: Record<number, { headline: string; body: string; urgency: string }> = {
    1: {
      headline: 'Dein Zahlungskonto wartet!',
      body: 'Du hast gestern angefangen, dein Konto einzurichten. Nur noch der Stripe-Schritt fehlt, dann kannst du sofort Zahlungen empfangen.',
      urgency: '',
    },
    2: {
      headline: 'Fast geschafft!',
      body: 'Vor 2 Tagen hast du angefangen. Dein ${BRAND_NAME} Konto ist bereit - es fehlt nur noch die Stripe-Verbindung (dauert 5 Min).',
      urgency: '',
    },
    4: {
      headline: 'Deine Einnahmen warten!',
      body: 'Jeden Tag ohne Zahlungslösung sind verpasste Einnahmen. Schließe jetzt dein Setup ab und starte durch!',
      urgency: `
        <div style="background-color: #fef3c7; border-radius: 8px; padding: 16px; margin: 20px 0; border-left: 4px solid #f59e0b;">
          <p style="margin: 0; color: #92400e; font-size: 14px;">
            <strong>Wusstest du?</strong> Die meisten unserer erfolgreichsten Nutzer haben ihr Stripe innerhalb von 24 Stunden verbunden.
          </p>
        </div>
      `,
    },
    7: {
      headline: 'Letzte Erinnerung',
      body: 'Es ist eine Woche her. Wir möchten dich nicht nerven, aber wir sind überzeugt, dass ${BRAND_NAME} dir viel Zeit und Stress ersparen kann.',
      urgency: `
        <div style="background-color: #fee2e2; border-radius: 8px; padding: 16px; margin: 20px 0; border-left: 4px solid #ef4444;">
          <p style="margin: 0; color: #991b1b; font-size: 14px;">
            <strong>Das ist unsere letzte Erinnerung.</strong> Danach hörst du nur noch von uns, wenn du dich einloggst.
          </p>
        </div>
      `,
    },
  };

  const { headline, body, urgency } = messages[daysSinceSignup];
  const subject = subjects[daysSinceSignup];

  const html = baseTemplate(`
    <h2 style="margin: 0 0 16px; color: #111827; font-size: 22px; font-weight: 600;">
      ${headline}
    </h2>
    <p style="margin: 0 0 20px; color: #4b5563; font-size: 15px; line-height: 1.7;">
      Hallo ${firstName},
    </p>
    <p style="margin: 0 0 20px; color: #4b5563; font-size: 15px; line-height: 1.7;">
      ${body.replace('${BRAND_NAME}', BRAND_NAME)}
    </p>
    
    ${urgency}
    
    <div style="text-align: center; margin: 32px 0;">
      <a href="${process.env.FRONTEND_URL || 'https://app.payments.mojo'}/onboarding/stripe" style="${buttonStyle()}">
        Jetzt Stripe verbinden →
      </a>
    </div>
    
    <p style="margin: 0; color: #6b7280; font-size: 14px;">
      <strong>Dein ${BRAND_NAME} Team</strong>
    </p>
  `, `${headline} - Schließe dein Setup ab und empfange Zahlungen.`);

  const text = `
${headline}

Hallo ${firstName},

${body.replace('${BRAND_NAME}', BRAND_NAME)}

Jetzt Stripe verbinden: ${process.env.FRONTEND_URL || 'https://app.payments.mojo'}/onboarding/stripe

Dein ${BRAND_NAME} Team
  `.trim();

  return { subject, html, text };
}

// ============================================================================
// 3. Stripe Onboarding Complete
// ============================================================================

export function stripeCompleteEmail(firstName: string, businessName: string): { subject: string; html: string; text: string } {
  const subject = `🎉 ${businessName} ist jetzt live!`;
  
  const html = baseTemplate(`
    <div style="text-align: center; margin-bottom: 24px;">
      <div style="font-size: 64px;">🎉</div>
    </div>
    
    <h2 style="margin: 0 0 16px; color: #111827; font-size: 22px; font-weight: 600; text-align: center;">
      Herzlichen Glückwunsch, ${firstName}!
    </h2>
    
    <p style="margin: 0 0 24px; color: #4b5563; font-size: 15px; line-height: 1.7; text-align: center;">
      <strong>${businessName}</strong> ist jetzt vollständig eingerichtet und bereit, Zahlungen zu empfangen!
    </p>
    
    <div style="background-color: #f0fdf4; border-radius: 12px; padding: 24px; margin-bottom: 24px; text-align: center;">
      <p style="margin: 0 0 8px; color: #166534; font-weight: 600; font-size: 16px;">
        Dein Setup ist komplett
      </p>
      <p style="margin: 0; color: #15803d; font-size: 14px;">
        ✓ Stripe verbunden &nbsp;&nbsp; ✓ Zahlungen aktiviert &nbsp;&nbsp; ✓ Buchhaltung automatisiert
      </p>
    </div>
    
    <h3 style="margin: 24px 0 16px; color: #111827; font-size: 16px; font-weight: 600;">
      Was du jetzt tun kannst:
    </h3>
    
    <div style="margin-bottom: 24px;">
      <div style="display: flex; align-items: flex-start; margin-bottom: 12px;">
        <span style="background-color: ${BRAND_COLOR}; color: white; border-radius: 50%; width: 24px; height: 24px; display: inline-flex; align-items: center; justify-content: center; font-size: 12px; font-weight: 600; margin-right: 12px; flex-shrink: 0;">1</span>
        <p style="margin: 0; color: #4b5563; font-size: 14px;"><strong>Erstelle dein erstes Produkt</strong> und generiere einen Zahlungslink</p>
      </div>
      <div style="display: flex; align-items: flex-start; margin-bottom: 12px;">
        <span style="background-color: ${BRAND_COLOR}; color: white; border-radius: 50%; width: 24px; height: 24px; display: inline-flex; align-items: center; justify-content: center; font-size: 12px; font-weight: 600; margin-right: 12px; flex-shrink: 0;">2</span>
        <p style="margin: 0; color: #4b5563; font-size: 14px;"><strong>Teile den Link</strong> mit deinen Kunden</p>
      </div>
      <div style="display: flex; align-items: flex-start;">
        <span style="background-color: ${BRAND_COLOR}; color: white; border-radius: 50%; width: 24px; height: 24px; display: inline-flex; align-items: center; justify-content: center; font-size: 12px; font-weight: 600; margin-right: 12px; flex-shrink: 0;">3</span>
        <p style="margin: 0; color: #4b5563; font-size: 14px;"><strong>Empfange Zahlungen</strong> - die Buchhaltung läuft automatisch</p>
      </div>
    </div>
    
    <div style="text-align: center; margin: 32px 0;">
      <a href="${process.env.FRONTEND_URL || 'https://app.payments.mojo'}/dashboard" style="${buttonStyle()}">
        Zum Dashboard →
      </a>
    </div>
    
    <p style="margin: 0; color: #6b7280; font-size: 14px; text-align: center;">
      Wir freuen uns auf deine ersten Einnahmen!<br>
      <strong>Dein ${BRAND_NAME} Team</strong>
    </p>
  `, `${businessName} ist live! Empfange jetzt deine ersten Zahlungen.`);

  const text = `
🎉 Herzlichen Glückwunsch, ${firstName}!

${businessName} ist jetzt vollständig eingerichtet und bereit, Zahlungen zu empfangen!

Dein Setup ist komplett:
✓ Stripe verbunden
✓ Zahlungen aktiviert
✓ Buchhaltung automatisiert

Was du jetzt tun kannst:
1. Erstelle dein erstes Produkt und generiere einen Zahlungslink
2. Teile den Link mit deinen Kunden
3. Empfange Zahlungen - die Buchhaltung läuft automatisch

Zum Dashboard: ${process.env.FRONTEND_URL || 'https://app.payments.mojo'}/dashboard

Wir freuen uns auf deine ersten Einnahmen!
Dein ${BRAND_NAME} Team
  `.trim();

  return { subject, html, text };
}

// ============================================================================
// 4. First Payment Celebration
// ============================================================================

export function firstPaymentEmail(
  firstName: string, 
  amount: number, 
  currency: string = 'EUR'
): { subject: string; html: string; text: string } {
  const formattedAmount = new Intl.NumberFormat('de-DE', {
    style: 'currency',
    currency,
  }).format(amount / 100);

  const subject = `🎊 Deine erste Zahlung: ${formattedAmount}!`;
  
  const html = baseTemplate(`
    <div style="text-align: center; margin-bottom: 24px;">
      <div style="font-size: 64px;">🎊</div>
    </div>
    
    <h2 style="margin: 0 0 16px; color: #111827; font-size: 22px; font-weight: 600; text-align: center;">
      Deine erste Zahlung ist da!
    </h2>
    
    <div style="background: linear-gradient(135deg, ${BRAND_COLOR} 0%, #8b5cf6 100%); border-radius: 12px; padding: 32px; margin: 24px 0; text-align: center;">
      <p style="margin: 0 0 8px; color: rgba(255,255,255,0.8); font-size: 14px; text-transform: uppercase; letter-spacing: 1px;">
        Dein erster Umsatz
      </p>
      <p style="margin: 0; color: #ffffff; font-size: 36px; font-weight: 700;">
        ${formattedAmount}
      </p>
    </div>
    
    <p style="margin: 0 0 24px; color: #4b5563; font-size: 15px; line-height: 1.7; text-align: center;">
      Herzlichen Glückwunsch, ${firstName}! 🎉<br>
      Das ist ein großer Meilenstein - du hast gerade deine erste echte Einnahme mit ${BRAND_NAME} erhalten.
    </p>
    
    <div style="background-color: #eff6ff; border-radius: 8px; padding: 20px; margin-bottom: 24px;">
      <p style="margin: 0 0 8px; color: #1e40af; font-weight: 600;">Was jetzt automatisch passiert:</p>
      <ul style="margin: 0; padding-left: 20px; color: #1e40af; font-size: 14px;">
        <li style="margin-bottom: 6px;">Rechnung wird automatisch erstellt</li>
        <li style="margin-bottom: 6px;">Buchhaltung wird aktualisiert</li>
        <li>Auszahlung wird in 2-3 Tagen auf deinem Konto sein</li>
      </ul>
    </div>
    
    <div style="text-align: center; margin: 32px 0;">
      <a href="${process.env.FRONTEND_URL || 'https://app.payments.mojo'}/dashboard" style="${buttonStyle()}">
        Zum Dashboard →
      </a>
    </div>
    
    <p style="margin: 0; color: #6b7280; font-size: 14px; text-align: center;">
      Auf viele weitere Zahlungen!<br>
      <strong>Dein ${BRAND_NAME} Team</strong>
    </p>
  `, `Deine erste Zahlung: ${formattedAmount}! Herzlichen Glückwunsch!`);

  const text = `
🎊 Deine erste Zahlung ist da!

Dein erster Umsatz: ${formattedAmount}

Herzlichen Glückwunsch, ${firstName}! 🎉
Das ist ein großer Meilenstein - du hast gerade deine erste echte Einnahme mit ${BRAND_NAME} erhalten.

Was jetzt automatisch passiert:
- Rechnung wird automatisch erstellt
- Buchhaltung wird aktualisiert
- Auszahlung wird in 2-3 Tagen auf deinem Konto sein

Zum Dashboard: ${process.env.FRONTEND_URL || 'https://app.payments.mojo'}/dashboard

Auf viele weitere Zahlungen!
Dein ${BRAND_NAME} Team
  `.trim();

  return { subject, html, text };
}

// ============================================================================
// 5. Revenue Milestone Emails
// ============================================================================

export function milestoneEmail(
  firstName: string,
  milestone: 1000 | 5000 | 10000,
  currency: string = 'EUR'
): { subject: string; html: string; text: string } {
  const formattedMilestone = new Intl.NumberFormat('de-DE', {
    style: 'currency',
    currency,
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(milestone);

  const emojis: Record<number, string> = {
    1000: '🚀',
    5000: '⭐',
    10000: '🏆',
  };

  const messages: Record<number, { headline: string; body: string }> = {
    1000: {
      headline: `Du hast ${formattedMilestone} Umsatz erreicht!`,
      body: `Dein Business wächst! ${formattedMilestone} Umsatz zeigen, dass deine Kunden deine Arbeit schätzen.`,
    },
    5000: {
      headline: `Wow! ${formattedMilestone} Umsatz!`,
      body: `Du gehörst jetzt zu den Top 20% unserer Nutzer. Dein Business nimmt richtig Fahrt auf!`,
    },
    10000: {
      headline: `Unglaublich! ${formattedMilestone} Umsatz!`,
      body: `Du gehörst zu unseren erfolgreichsten Nutzern! Das ist eine beeindruckende Leistung.`,
    },
  };

  const { headline, body } = messages[milestone];
  const emoji = emojis[milestone];
  const subject = `${emoji} ${headline}`;

  const html = baseTemplate(`
    <div style="text-align: center; margin-bottom: 24px;">
      <div style="font-size: 64px;">${emoji}</div>
    </div>
    
    <h2 style="margin: 0 0 16px; color: #111827; font-size: 22px; font-weight: 600; text-align: center;">
      ${headline}
    </h2>
    
    <div style="background: linear-gradient(135deg, #fbbf24 0%, #f59e0b 100%); border-radius: 12px; padding: 32px; margin: 24px 0; text-align: center;">
      <p style="margin: 0 0 8px; color: rgba(0,0,0,0.6); font-size: 14px; text-transform: uppercase; letter-spacing: 1px;">
        Meilenstein erreicht
      </p>
      <p style="margin: 0; color: #000000; font-size: 42px; font-weight: 700;">
        ${formattedMilestone}
      </p>
    </div>
    
    <p style="margin: 0 0 24px; color: #4b5563; font-size: 15px; line-height: 1.7; text-align: center;">
      ${body}
    </p>
    
    <div style="text-align: center; margin: 32px 0;">
      <a href="${process.env.FRONTEND_URL || 'https://app.payments.mojo'}/dashboard" style="${buttonStyle()}">
        Zum Dashboard →
      </a>
    </div>
    
    <p style="margin: 0; color: #6b7280; font-size: 14px; text-align: center;">
      Weiter so, ${firstName}!<br>
      <strong>Dein ${BRAND_NAME} Team</strong>
    </p>
  `, `${headline} - Herzlichen Glückwunsch!`);

  const text = `
${emoji} ${headline}

${body}

Meilenstein erreicht: ${formattedMilestone}

Zum Dashboard: ${process.env.FRONTEND_URL || 'https://app.payments.mojo'}/dashboard

Weiter so, ${firstName}!
Dein ${BRAND_NAME} Team
  `.trim();

  return { subject, html, text };
}

// ============================================================================
// 6. Waitlist Confirmation Email - Bei Eintritt in die Warteliste
// ============================================================================

export function waitlistConfirmationEmail(position: number): { subject: string; html: string; text: string } {
  const subject = `Du bist auf der Warteliste! Platz #${position}`;
  
  const html = baseTemplate(`
    <div style="text-align: center; margin-bottom: 24px;">
      <div style="font-size: 64px;">⏳</div>
    </div>
    
    <h2 style="margin: 0 0 16px; color: #111827; font-size: 22px; font-weight: 600; text-align: center;">
      Du bist auf der Warteliste!
    </h2>
    
    <div style="background: linear-gradient(135deg, ${BRAND_COLOR} 0%, #8b5cf6 100%); border-radius: 12px; padding: 32px; margin: 24px 0; text-align: center;">
      <p style="margin: 0 0 8px; color: rgba(255,255,255,0.8); font-size: 14px; text-transform: uppercase; letter-spacing: 1px;">
        Deine Position
      </p>
      <p style="margin: 0; color: #ffffff; font-size: 48px; font-weight: 700;">
        #${position}
      </p>
    </div>
    
    <p style="margin: 0 0 24px; color: #4b5563; font-size: 15px; line-height: 1.7;">
      Danke für dein Interesse an ${BRAND_NAME}! Wir nehmen aktuell neue Kunden in Batches auf, 
      um jedem die beste Erfahrung zu bieten.
    </p>
    
    <div style="background-color: #fef3c7; border-radius: 8px; padding: 20px; margin-bottom: 24px; border-left: 4px solid #f59e0b;">
      <p style="margin: 0 0 8px; color: #92400e; font-weight: 600;">Was passiert als nächstes?</p>
      <ul style="margin: 0; padding-left: 20px; color: #92400e; font-size: 14px;">
        <li style="margin-bottom: 6px;">Wir onboarden alle ~2 Wochen die nächsten 100 Kunden</li>
        <li style="margin-bottom: 6px;">Du bekommst eine E-Mail, sobald du dran bist</li>
        <li>Dann kannst du sofort loslegen!</li>
      </ul>
    </div>
    
    <p style="margin: 0; color: #6b7280; font-size: 14px;">
      Wir melden uns bald bei dir!<br>
      <strong>Dein ${BRAND_NAME} Team</strong>
    </p>
  `, `Du bist auf Platz #${position} der Warteliste. Wir melden uns bald!`);

  const text = `
Du bist auf der Warteliste!

Deine Position: #${position}

Danke für dein Interesse an ${BRAND_NAME}! Wir nehmen aktuell neue Kunden in Batches auf, um jedem die beste Erfahrung zu bieten.

Was passiert als nächstes?
- Wir onboarden alle ~2 Wochen die nächsten 100 Kunden
- Du bekommst eine E-Mail, sobald du dran bist
- Dann kannst du sofort loslegen!

Wir melden uns bald bei dir!
Dein ${BRAND_NAME} Team
  `.trim();

  return { subject, html, text };
}

// ============================================================================
// 7. Waitlist Activation Email - Bei Freischaltung durch Admin
// ============================================================================

export function waitlistActivationEmail(): { subject: string; html: string; text: string } {
  const subject = `🎉 Du bist dran! Starte jetzt mit ${BRAND_NAME}`;
  
  const html = baseTemplate(`
    <div style="text-align: center; margin-bottom: 24px;">
      <div style="font-size: 64px;">🎉</div>
    </div>
    
    <h2 style="margin: 0 0 16px; color: #111827; font-size: 22px; font-weight: 600; text-align: center;">
      Du bist dran!
    </h2>
    
    <p style="margin: 0 0 24px; color: #4b5563; font-size: 15px; line-height: 1.7; text-align: center;">
      Das Warten hat ein Ende! Du kannst jetzt dein ${BRAND_NAME} Konto erstellen 
      und sofort mit der Einrichtung beginnen.
    </p>
    
    <div style="background-color: #f0fdf4; border-radius: 12px; padding: 24px; margin-bottom: 24px; text-align: center;">
      <p style="margin: 0 0 8px; color: #166534; font-weight: 600; font-size: 16px;">
        Dein Platz ist reserviert
      </p>
      <p style="margin: 0; color: #15803d; font-size: 14px;">
        Registriere dich in den nächsten 7 Tagen, um deinen Platz zu sichern.
      </p>
    </div>
    
    <div style="background-color: #eff6ff; border-radius: 8px; padding: 20px; margin-bottom: 24px;">
      <p style="margin: 0 0 12px; color: #1e40af; font-weight: 600;">Was dich erwartet:</p>
      <ul style="margin: 0; padding-left: 20px; color: #1e40af; font-size: 14px;">
        <li style="margin-bottom: 6px;">Zahlungen in wenigen Minuten empfangen</li>
        <li style="margin-bottom: 6px;">Automatische Rechnungen & Buchhaltung</li>
        <li style="margin-bottom: 6px;">Steuerberater-Export mit einem Klick</li>
        <li>Persönlicher Support bei allen Fragen</li>
      </ul>
    </div>
    
    <div style="text-align: center; margin: 32px 0;">
      <a href="${process.env.FRONTEND_URL || 'https://app.payments.mojo'}/signup" style="${buttonStyle()}">
        Jetzt Konto erstellen →
      </a>
    </div>
    
    <p style="margin: 0; color: #6b7280; font-size: 14px; text-align: center;">
      Wir freuen uns auf dich!<br>
      <strong>Dein ${BRAND_NAME} Team</strong>
    </p>
  `, `Du bist dran! Erstelle jetzt dein ${BRAND_NAME} Konto und starte durch.`);

  const text = `
🎉 Du bist dran!

Das Warten hat ein Ende! Du kannst jetzt dein ${BRAND_NAME} Konto erstellen und sofort mit der Einrichtung beginnen.

Dein Platz ist reserviert - registriere dich in den nächsten 7 Tagen, um ihn zu sichern.

Was dich erwartet:
- Zahlungen in wenigen Minuten empfangen
- Automatische Rechnungen & Buchhaltung
- Steuerberater-Export mit einem Klick
- Persönlicher Support bei allen Fragen

Jetzt Konto erstellen: ${process.env.FRONTEND_URL || 'https://app.payments.mojo'}/signup

Wir freuen uns auf dich!
Dein ${BRAND_NAME} Team
  `.trim();

  return { subject, html, text };
}

// ============================================================================
// 8. Test Email
// ============================================================================

export function testEmail(): { subject: string; html: string; text: string } {
  const subject = `✅ ${BRAND_NAME} E-Mail-Test erfolgreich`;
  
  const html = baseTemplate(`
    <div style="text-align: center; margin-bottom: 24px;">
      <div style="font-size: 64px;">✅</div>
    </div>
    
    <h2 style="margin: 0 0 16px; color: #111827; font-size: 22px; font-weight: 600; text-align: center;">
      E-Mail-Verbindung funktioniert!
    </h2>
    
    <p style="margin: 0 0 24px; color: #4b5563; font-size: 15px; line-height: 1.7; text-align: center;">
      Deine Resend-Integration ist korrekt konfiguriert. Alle automatischen E-Mails werden jetzt versendet.
    </p>
    
    <div style="background-color: #f0fdf4; border-radius: 8px; padding: 20px; margin-bottom: 24px;">
      <p style="margin: 0 0 8px; color: #166534; font-weight: 600;">Status:</p>
      <ul style="margin: 0; padding-left: 20px; color: #15803d; font-size: 14px;">
        <li style="margin-bottom: 6px;">✓ Resend API Key gültig</li>
        <li style="margin-bottom: 6px;">✓ E-Mail-Versand funktioniert</li>
        <li>✓ Templates geladen</li>
      </ul>
    </div>
    
    <p style="margin: 0; color: #6b7280; font-size: 14px; text-align: center;">
      Gesendet um ${new Date().toLocaleString('de-DE')}<br>
      <strong>${BRAND_NAME}</strong>
    </p>
  `, 'E-Mail-Test erfolgreich - Deine Resend-Integration funktioniert.');

  const text = `
✅ E-Mail-Verbindung funktioniert!

Deine Resend-Integration ist korrekt konfiguriert. Alle automatischen E-Mails werden jetzt versendet.

Status:
✓ Resend API Key gültig
✓ E-Mail-Versand funktioniert
✓ Templates geladen

Gesendet um ${new Date().toLocaleString('de-DE')}
${BRAND_NAME}
  `.trim();

  return { subject, html, text };
}
