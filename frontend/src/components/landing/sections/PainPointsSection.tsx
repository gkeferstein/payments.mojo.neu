'use client';

/**
 * PainPointsSection - "Kommt dir das bekannt vor?"
 * Emotional pain points grid
 */

export function PainPointsSection() {
  const painPoints = [
    { emoji: '😰', title: 'Steuerschock', desc: 'Die Nachzahlung kommt – und du hast das Geld schon ausgegeben.' },
    { emoji: '🗂️', title: 'Zettelwirtschaft', desc: 'Shop hier, Praxis da, alles in verschiedenen Tools.' },
    { emoji: '⏰', title: 'Abende mit Excel', desc: 'Statt Zeit für Familie verbringst du Stunden mit Papierkram.' },
    { emoji: '😬', title: 'Steuerberater genervt', desc: '"Können Sie das nochmal ordentlich aufbereiten?" – Jedes Quartal.' },
  ];

  return (
    <section className="relative z-10 py-20 px-4 sm:px-6 lg:px-8 bg-slate-50">
      <div className="container mx-auto max-w-5xl">
        <div className="text-center mb-12">
          <h2 className="text-3xl sm:text-4xl font-bold mb-4 text-foreground">
            Kommt dir das bekannt vor?
          </h2>
        </div>

        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-6">
          {painPoints.map((problem, idx) => (
            <div 
              key={idx} 
              className="group p-6 rounded-2xl border border-border bg-white hover:shadow-lg hover:border-red-200 transition-all text-center"
            >
              <div className="text-4xl mb-4 group-hover:scale-110 transition-transform">{problem.emoji}</div>
              <h3 className="text-lg font-semibold mb-2 text-foreground">{problem.title}</h3>
              <p className="text-sm text-muted-foreground">{problem.desc}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
