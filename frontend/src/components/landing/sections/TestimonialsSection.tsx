'use client';

// SVG Icons
const Icons = {
  Star: () => (
    <svg className="w-4 h-4 fill-amber-400 text-amber-400" viewBox="0 0 24 24" aria-hidden="true">
      <path d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z" />
    </svg>
  ),
  Quote: () => (
    <svg className="w-8 h-8 text-primary/20" fill="currentColor" viewBox="0 0 24 24" aria-hidden="true">
      <path d="M14.017 21v-7.391c0-5.704 3.731-9.57 8.983-10.609l.995 2.151c-2.432.917-3.995 3.638-3.995 5.849h4v10h-9.983zm-14.017 0v-7.391c0-5.704 3.748-9.57 9-10.609l.996 2.151c-2.433.917-3.996 3.638-3.996 5.849h3.983v10h-9.983z" />
    </svg>
  ),
};

// Testimonial Card
function TestimonialCard({ quote, author, role, location }: { quote: string; author: string; role: string; location: string }) {
  return (
    <article className="p-6 rounded-2xl border border-border bg-white shadow-sm hover:shadow-md transition-shadow">
      <div className="flex gap-1 mb-4" role="img" aria-label="5 von 5 Sternen">
        {[...Array(5)].map((_, i) => (
          <Icons.Star key={i} aria-hidden="true" />
        ))}
      </div>
      <Icons.Quote />
      <blockquote className="text-base text-foreground/80 mb-6 mt-3 leading-relaxed">
        {quote}
      </blockquote>
      <footer className="flex items-center gap-3 pt-4 border-t border-border">
        <div className="w-11 h-11 rounded-full bg-gradient-to-br from-primary/30 to-primary/10 flex items-center justify-center text-primary font-semibold" aria-hidden="true">
          {author.charAt(0)}
        </div>
        <div>
          <p className="font-semibold text-foreground">{author}</p>
          <p className="text-sm text-muted-foreground">
            <span className="sr-only">Rolle: </span>
            {role}, {location}
          </p>
        </div>
      </footer>
    </article>
  );
}

const testimonials = [
  { 
    quote: 'Seit ich payments.mojo nutze, muss ich Geld nicht mehr hinterherlaufen. Und meine Buchhaltung macht sich quasi von selbst.', 
    author: 'Lisa M.', 
    role: 'Mobile Physiotherapeutin', 
    location: 'München' 
  },
  { 
    quote: 'Endlich habe ich den Überblick. Früher habe ich jeden Monat einen halben Tag für die Buchhaltung gebraucht – jetzt sind es 10 Minuten.', 
    author: 'Thomas K.', 
    role: 'Heilpraktiker', 
    location: 'Hamburg' 
  },
  { 
    quote: 'Mein Steuerberater hat zum ersten Mal nichts auszusetzen. Ein Klick – und alles ist vorbereitet. Das ist Gold wert!', 
    author: 'Anna S.', 
    role: 'Ernährungsberaterin', 
    location: 'Berlin' 
  },
];

export function TestimonialsSection() {
  return (
    <section 
      className="relative z-10 py-20 px-4 sm:px-6 lg:px-8"
      aria-labelledby="testimonials-heading"
    >
      <div className="container mx-auto max-w-5xl">
        <div className="text-center mb-12">
          <h2 id="testimonials-heading" className="text-3xl sm:text-4xl font-bold mb-4 text-foreground">
            Das sagen <span className="text-primary">andere Gesundheitsprofis</span>
          </h2>
        </div>
        <div className="grid md:grid-cols-3 gap-6" role="list" aria-label="Kundenbewertungen">
          {testimonials.map((t, idx) => (
            <TestimonialCard key={idx} {...t} />
          ))}
        </div>
      </div>
    </section>
  );
}
