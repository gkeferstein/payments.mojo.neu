'use client';

/**
 * StepsSection - "So einfach geht's"
 * 3-Step showcase with app mockups
 */

export function StepsSection() {
  return (
    <section id="so-funktioniert-es" className="relative z-10 py-20 px-4 sm:px-6 lg:px-8">
      <div className="container mx-auto max-w-5xl">
        <div className="text-center mb-12">
          <h2 className="text-2xl sm:text-3xl font-bold mb-4 text-foreground">
            So einfach geht&apos;s
          </h2>
          <p className="text-lg text-muted-foreground">
            In nur 3 Schritten von deiner Leistung zur sauberen Buchhaltung
          </p>
        </div>

        <div className="space-y-16">
          {/* Schritt 1 */}
          <div className="grid lg:grid-cols-2 gap-8 items-center">
            <div className="order-2 lg:order-1">
              <div className="flex items-center gap-3 mb-4">
                <div className="w-10 h-10 rounded-full bg-primary text-white flex items-center justify-center font-bold text-lg">1</div>
                <span className="text-sm font-medium text-primary uppercase tracking-wide">Schritt 1</span>
              </div>
              <h3 className="text-2xl font-bold text-foreground mb-3">Leistungen auswählen</h3>
              <p className="text-lg text-muted-foreground leading-relaxed">
                Wähle in der App die erbrachten Leistungen aus deinem Katalog aus. 
                Preise, Steuersätze und Beschreibungen sind bereits hinterlegt. 
                Mit wenigen Taps ist die Buchung erstellt.
              </p>
            </div>
            <div className="order-1 lg:order-2">
              <Step1Mockup />
            </div>
          </div>

          {/* Schritt 2 */}
          <div className="grid lg:grid-cols-2 gap-8 items-center">
            <div>
              <Step2Mockup />
            </div>
            <div>
              <div className="flex items-center gap-3 mb-4">
                <div className="w-10 h-10 rounded-full bg-primary text-white flex items-center justify-center font-bold text-lg">2</div>
                <span className="text-sm font-medium text-primary uppercase tracking-wide">Schritt 2</span>
              </div>
              <h3 className="text-2xl font-bold text-foreground mb-3">Automatisch Geld erhalten</h3>
              <p className="text-lg text-muted-foreground leading-relaxed">
                Dein Kunde hält seine Karte oder sein Handy an dein Smartphone. Apple Pay, Google Pay oder klassische Kartenzahlung – alles funktioniert. Die Zahlung ist in Sekunden abgeschlossen.
              </p>
              <div className="mt-4 flex flex-wrap gap-3">
                <span className="px-3 py-1.5 bg-card rounded-full text-sm font-medium border border-border">Tap to Pay</span>
                <span className="px-3 py-1.5 bg-card rounded-full text-sm font-medium border border-border">Google Pay</span>
                <span className="px-3 py-1.5 bg-card rounded-full text-sm font-medium border border-border">Visa</span>
                <span className="px-3 py-1.5 bg-card rounded-full text-sm font-medium border border-border">Mastercard</span>
              </div>
            </div>
          </div>

          {/* Schritt 3 */}
          <div className="grid lg:grid-cols-2 gap-8 items-center">
            <div className="order-2 lg:order-1">
              <div className="flex items-center gap-3 mb-4">
                <div className="w-10 h-10 rounded-full bg-primary text-white flex items-center justify-center font-bold text-lg">3</div>
                <span className="text-sm font-medium text-primary uppercase tracking-wide">Schritt 3</span>
              </div>
              <h3 className="text-2xl font-bold text-foreground mb-3">Automatisch zum Steuerberater</h3>
              <p className="text-lg text-muted-foreground leading-relaxed">
                Alle Zahlungen werden automatisch erfasst und kategorisiert. 
                Am Monatsende exportierst du mit einem Klick alles für deinen Steuerberater – 
                DATEV-kompatibel, GoBD-konform, fertig.
              </p>
              <div className="mt-4 space-y-2">
                <div className="flex items-center gap-2 text-sm text-muted-foreground">
                  <span className="text-emerald-500">✓</span> DATEV-Export
                </div>
                <div className="flex items-center gap-2 text-sm text-muted-foreground">
                  <span className="text-emerald-500">✓</span> GoBD-konform
                </div>
                <div className="flex items-center gap-2 text-sm text-muted-foreground">
                  <span className="text-emerald-500">✓</span> Automatische Rechnungserstellung
                </div>
              </div>
            </div>
            <div className="order-1 lg:order-2">
              <Step3Mockup />
            </div>
          </div>
        </div>

        {/* Final Message */}
        <div className="mt-16 text-center">
          <div className="inline-block p-8 rounded-3xl bg-gradient-to-br from-primary/10 to-primary/5 border border-primary/20">
            <p className="text-2xl sm:text-3xl font-bold text-foreground mb-2">
              So kannst du dich auf das fokussieren,
            </p>
            <p className="text-2xl sm:text-3xl font-bold text-primary">
              was dir am wichtigsten ist: Deine Kunden.
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}

// Step 1: Service Selection Mockup
function Step1Mockup() {
  return (
    <div className="bg-white rounded-3xl shadow-2xl border border-border p-2 max-w-[320px] mx-auto">
      <div className="bg-slate-900 rounded-2xl p-4 text-white">
        <div className="flex items-center justify-between mb-4">
          <span className="text-sm opacity-60">9:41</span>
          <div className="flex gap-1">
            <div className="w-4 h-2 bg-white/60 rounded-sm"></div>
            <div className="w-2 h-2 bg-white/60 rounded-full"></div>
          </div>
        </div>
        <div className="text-center mb-4">
          <span className="text-lg font-semibold">Neue Buchung</span>
        </div>
        <div className="space-y-3">
          <div className="bg-white/10 rounded-xl p-3 border-2 border-primary">
            <div className="flex justify-between items-center">
              <div>
                <p className="font-medium">Krankengymnastik</p>
                <p className="text-xs opacity-60">45 Min • USt. befreit</p>
              </div>
              <div className="text-right">
                <p className="font-bold text-primary">45,00 €</p>
                <div className="w-5 h-5 bg-primary rounded-full flex items-center justify-center">
                  <span className="text-xs">✓</span>
                </div>
              </div>
            </div>
          </div>
          <div className="bg-white/10 rounded-xl p-3 border-2 border-primary">
            <div className="flex justify-between items-center">
              <div>
                <p className="font-medium">Manuelle Therapie</p>
                <p className="text-xs opacity-60">30 Min • USt. befreit</p>
              </div>
              <div className="text-right">
                <p className="font-bold text-primary">35,00 €</p>
                <div className="w-5 h-5 bg-primary rounded-full flex items-center justify-center">
                  <span className="text-xs">✓</span>
                </div>
              </div>
            </div>
          </div>
          <div className="bg-white/5 rounded-xl p-3 border border-white/10 opacity-60">
            <div className="flex justify-between items-center">
              <div>
                <p className="font-medium">Hausbesuch</p>
                <p className="text-xs opacity-60">Zuschlag</p>
              </div>
              <p className="font-medium">15,00 €</p>
            </div>
          </div>
        </div>
        <div className="mt-4 pt-4 border-t border-white/10">
          <div className="flex justify-between items-center mb-3">
            <span className="opacity-60">Gesamt</span>
            <span className="text-2xl font-bold">80,00 €</span>
          </div>
          <button className="w-full bg-primary text-white py-3 rounded-xl font-semibold">
            Weiter zur Zahlung →
          </button>
        </div>
      </div>
    </div>
  );
}

// Step 2: Payment Mockup
function Step2Mockup() {
  return (
    <div className="bg-white rounded-3xl shadow-2xl border border-border p-2 max-w-[320px] mx-auto">
      <div className="bg-gradient-to-b from-slate-900 to-slate-800 rounded-2xl p-4 text-white">
        <div className="flex items-center justify-between mb-4">
          <span className="text-sm opacity-60">9:42</span>
          <div className="flex gap-1">
            <div className="w-4 h-2 bg-white/60 rounded-sm"></div>
            <div className="w-2 h-2 bg-white/60 rounded-full"></div>
          </div>
        </div>
        <div className="text-center mb-6">
          <span className="text-lg font-semibold">Zahlung</span>
        </div>
        <div className="bg-white/10 rounded-2xl p-6 text-center mb-6">
          <p className="text-sm opacity-60 mb-1">Zu zahlen</p>
          <p className="text-4xl font-bold">80,00 €</p>
        </div>
        <div className="space-y-3 mb-6">
          <button className="w-full bg-black text-white py-4 rounded-xl font-semibold flex items-center justify-center gap-2 border border-white/20">
            <span className="text-xl"></span> Tap to Pay
          </button>
          <button className="w-full bg-white text-black py-4 rounded-xl font-semibold flex items-center justify-center gap-2">
            <span className="text-lg">💳</span> Karte
          </button>
        </div>
        <div className="flex items-center justify-center gap-2 opacity-60">
          <span className="w-2 h-2 bg-emerald-400 rounded-full animate-pulse"></span>
          <span className="text-xs">Bereit für kontaktlose Zahlung</span>
        </div>
      </div>
    </div>
  );
}

// Step 3: Report Mockup
function Step3Mockup() {
  return (
    <div className="bg-white rounded-3xl shadow-2xl border border-border p-6 max-w-[360px] mx-auto">
      <div className="flex items-center justify-between mb-6">
        <div>
          <p className="text-sm text-muted-foreground">Monatsübersicht</p>
          <p className="text-xl font-bold text-foreground">Januar 2026</p>
        </div>
        <div className="w-10 h-10 bg-emerald-100 rounded-full flex items-center justify-center">
          <span className="text-emerald-600">📊</span>
        </div>
      </div>
      <div className="space-y-4 mb-6">
        <div className="flex justify-between items-center p-3 bg-slate-50 rounded-xl">
          <span className="text-muted-foreground">Einnahmen</span>
          <span className="font-bold text-foreground">3.240,00 €</span>
        </div>
        <div className="flex justify-between items-center p-3 bg-slate-50 rounded-xl">
          <span className="text-muted-foreground">Transaktionen</span>
          <span className="font-bold text-foreground">47</span>
        </div>
        <div className="flex justify-between items-center p-3 bg-emerald-50 rounded-xl border border-emerald-200">
          <span className="text-emerald-700">Offene Posten</span>
          <span className="font-bold text-emerald-600">0 €</span>
        </div>
      </div>
      <button className="w-full bg-primary text-white py-3 rounded-xl font-semibold flex items-center justify-center gap-2">
        <span>📤</span> Export für Steuerberater
      </button>
      <p className="text-xs text-center text-muted-foreground mt-3">DATEV-Format • 1-Klick-Export</p>
    </div>
  );
}
