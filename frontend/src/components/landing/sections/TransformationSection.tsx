'use client';

/**
 * TransformationSection - "Von Chaos zu Kontrolle"
 * Visual before/after comparison
 */

// Check Icon
const CheckIcon = ({ className }: { className?: string }) => (
  <svg className={className || "w-5 h-5 text-emerald-600 flex-shrink-0"} fill="none" stroke="currentColor" viewBox="0 0 24 24">
    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M5 13l4 4L19 7" />
  </svg>
);

export function TransformationSection() {
  return (
    <section className="relative z-10 py-20 px-4 sm:px-6 lg:px-8 overflow-hidden">
      <div className="container mx-auto max-w-6xl">
        <div className="text-center mb-16">
          <h2 className="text-3xl sm:text-4xl font-bold mb-4 text-foreground">
            Von Chaos zu <span className="text-primary">Kontrolle</span>
          </h2>
          <p className="text-xl text-muted-foreground">
            So verändert payments.mojo deinen Alltag
          </p>
        </div>

        {/* Visual Before/After Comparison */}
        <div className="grid md:grid-cols-2 gap-0 items-stretch rounded-3xl overflow-hidden shadow-2xl border border-border">
          
          {/* VORHER - Chaos Scene */}
          <div className="relative bg-gradient-to-br from-slate-200 via-slate-100 to-red-50 p-8 lg:p-10">
            <ChaosBackground />
            <div className="relative z-10">
              <div className="flex items-center gap-3 mb-6">
                <span className="px-4 py-2 rounded-full bg-red-500 text-white text-sm font-bold">VORHER</span>
              </div>

              <ChaosIllustration />

              {/* Pain points list */}
              <ul className="space-y-3">
                {['3-4 verschiedene Tools', 'Stunden mit Papierkram', 'Steuerberater meckert', 'Kein Überblick'].map((item, idx) => (
                  <li key={idx} className="flex items-center gap-3 text-red-700 bg-white/50 px-4 py-2 rounded-lg">
                    <span className="text-red-500 font-bold">✗</span>
                    <span className="font-medium">{item}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>

          {/* NACHHER - Control Scene */}
          <div className="relative bg-gradient-to-br from-emerald-50 via-white to-primary/10 p-8 lg:p-10">
            <SuccessBackground />
            <div className="relative z-10">
              <div className="flex items-center gap-3 mb-6">
                <span className="px-4 py-2 rounded-full bg-primary text-white text-sm font-bold">NACHHER</span>
              </div>

              <SuccessIllustration />

              {/* Benefits list */}
              <ul className="space-y-3">
                {['Alles an einem Ort', '10 Min statt 5 Stunden', 'Steuerberater happy', 'Voller Überblick'].map((item, idx) => (
                  <li key={idx} className="flex items-center gap-3 text-emerald-700 bg-white/70 px-4 py-2 rounded-lg border border-emerald-100">
                    <CheckIcon />
                    <span className="font-medium">{item}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>

        {/* Arrow/Transformation indicator */}
        <div className="flex justify-center mt-8">
          <div className="inline-flex items-center gap-4 px-6 py-3 bg-white rounded-full shadow-lg border border-border">
            <span className="text-red-500 font-bold">Chaos</span>
            <div className="flex items-center gap-1 text-primary">
              <span>→</span>
              <span className="font-bold">payments.mojo</span>
              <span>→</span>
            </div>
            <span className="text-emerald-600 font-bold">Kontrolle</span>
          </div>
        </div>
      </div>
    </section>
  );
}

function ChaosBackground() {
  return (
    <div className="absolute inset-0 overflow-hidden opacity-20">
      <div className="absolute top-4 left-4 w-16 h-20 bg-white rounded shadow-lg transform -rotate-6"></div>
      <div className="absolute top-8 left-20 w-14 h-18 bg-white rounded shadow-lg transform rotate-3"></div>
      <div className="absolute top-2 right-12 w-12 h-16 bg-yellow-100 rounded shadow transform rotate-12"></div>
      <div className="absolute bottom-20 left-8 w-20 h-14 bg-white rounded shadow transform -rotate-3"></div>
      <div className="absolute bottom-10 right-20 w-16 h-12 bg-red-100 rounded shadow transform rotate-6"></div>
    </div>
  );
}

function SuccessBackground() {
  return (
    <div className="absolute inset-0 overflow-hidden">
      <div className="absolute top-10 right-10 w-20 h-20 bg-primary/10 rounded-full blur-2xl"></div>
      <div className="absolute bottom-20 left-10 w-32 h-32 bg-emerald-100/50 rounded-full blur-3xl"></div>
      <div className="absolute top-4 right-4 text-4xl opacity-60">☀️</div>
    </div>
  );
}

function ChaosIllustration() {
  return (
    <div className="mb-8 p-6 bg-white/60 backdrop-blur-sm rounded-2xl border border-red-200">
      <div className="flex items-center gap-4">
        <div className="relative">
          <div className="w-20 h-20 rounded-full bg-gradient-to-br from-amber-200 to-amber-300 flex items-center justify-center text-4xl">
            😰
          </div>
          <div className="absolute -top-2 -right-2 text-lg animate-bounce">💢</div>
        </div>
        
        <div className="flex-1 space-y-2">
          <div className="flex items-center gap-2">
            <div className="w-24 h-8 bg-slate-300 rounded flex items-center justify-center text-xs text-slate-600">Excel</div>
            <div className="w-20 h-8 bg-blue-200 rounded flex items-center justify-center text-xs text-blue-700">PayPal</div>
            <div className="w-16 h-8 bg-yellow-200 rounded flex items-center justify-center text-xs text-yellow-700 transform rotate-3">Bank</div>
          </div>
          <div className="flex items-center gap-2">
            <div className="w-12 h-6 bg-red-200 rounded text-xs flex items-center justify-center text-red-600 transform -rotate-2">STEUER</div>
            <div className="w-28 h-6 bg-orange-100 rounded text-xs flex items-center justify-center text-orange-600">Rechnung offen!</div>
          </div>
        </div>
      </div>

      <div className="flex justify-around mt-4">
        <div className="w-8 h-10 bg-white rounded shadow border transform -rotate-12 flex items-center justify-center text-xs">📄</div>
        <div className="w-8 h-10 bg-yellow-50 rounded shadow border transform rotate-6 flex items-center justify-center text-xs">💶</div>
        <div className="w-8 h-10 bg-white rounded shadow border transform -rotate-3 flex items-center justify-center text-xs">🧾</div>
        <div className="w-8 h-10 bg-red-50 rounded shadow border transform rotate-12 flex items-center justify-center text-xs">⚠️</div>
      </div>
    </div>
  );
}

function SuccessIllustration() {
  return (
    <div className="mb-8 p-6 bg-white/80 backdrop-blur-sm rounded-2xl border border-primary/20 shadow-lg shadow-primary/10">
      <div className="flex items-center gap-4">
        <div className="relative">
          <div className="w-20 h-20 rounded-full bg-gradient-to-br from-emerald-200 to-primary/30 flex items-center justify-center text-4xl">
            😌
          </div>
          <div className="absolute -top-1 -right-1 w-6 h-6 bg-emerald-500 rounded-full flex items-center justify-center text-white text-xs">✓</div>
        </div>
        
        <div className="flex-1">
          <div className="bg-slate-900 rounded-lg p-3 shadow-xl">
            <div className="flex items-center gap-2 mb-2">
              <div className="w-2 h-2 bg-red-400 rounded-full"></div>
              <div className="w-2 h-2 bg-yellow-400 rounded-full"></div>
              <div className="w-2 h-2 bg-green-400 rounded-full"></div>
              <span className="text-white/60 text-xs ml-2">payments.mojo</span>
            </div>
            <div className="bg-white rounded p-2">
              <div className="text-xs text-slate-500">Einnahmen Januar</div>
              <div className="text-lg font-bold text-primary">€ 4.280,00</div>
              <div className="flex items-center gap-1 text-xs text-emerald-600">
                <span>↑</span> +12% zum Vormonat
              </div>
            </div>
          </div>
        </div>
      </div>

      <div className="flex justify-around mt-4">
        <div className="text-center">
          <div className="w-10 h-10 bg-emerald-100 rounded-full flex items-center justify-center mx-auto mb-1">💳</div>
          <div className="text-xs text-emerald-700">Bezahlt</div>
        </div>
        <div className="text-center">
          <div className="w-10 h-10 bg-emerald-100 rounded-full flex items-center justify-center mx-auto mb-1">📊</div>
          <div className="text-xs text-emerald-700">Überblick</div>
        </div>
        <div className="text-center">
          <div className="w-10 h-10 bg-emerald-100 rounded-full flex items-center justify-center mx-auto mb-1">🧘</div>
          <div className="text-xs text-emerald-700">Entspannt</div>
        </div>
      </div>
    </div>
  );
}
