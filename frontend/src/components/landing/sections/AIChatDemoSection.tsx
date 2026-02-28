'use client';

import { useEffect, useState, useRef } from 'react';

// SVG Icons für die Demo
const Icons = {
  Microphone: ({ className }: { className?: string }) => (
    <svg 
      className={className} 
      fill="none" 
      stroke="currentColor" 
      viewBox="0 0 24 24"
      aria-hidden="true"
    >
      <path 
        strokeLinecap="round" 
        strokeLinejoin="round" 
        strokeWidth={2} 
        d="M19 11a7 7 0 01-7 7m0 0a7 7 0 01-7-7m7 7v4m0 0H8m4 0h4m-4-8a3 3 0 01-3-3V5a3 3 0 116 0v6a3 3 0 01-3 3z" 
      />
    </svg>
  ),
  Send: ({ className }: { className?: string }) => (
    <svg className={className || "w-5 h-5"} fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 19l9 2-9-18-9 18 9-2zm0 0v-8" />
    </svg>
  ),
  Sparkles: ({ className }: { className?: string }) => (
    <svg className={className || "w-5 h-5"} fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 3v4M3 5h4M6 17v4m-2-2h4m5-16l2.286 6.857L21 12l-5.714 2.143L13 21l-2.286-6.857L5 12l5.714-2.143L13 3z" />
    </svg>
  ),
  CheckCircle: ({ className }: { className?: string }) => (
    <svg className={className || "w-5 h-5"} fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
    </svg>
  ),
  Download: ({ className }: { className?: string }) => (
    <svg className={className || "w-5 h-5"} fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
    </svg>
  ),
  Mail: ({ className }: { className?: string }) => (
    <svg className={className || "w-5 h-5"} fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
    </svg>
  ),
  DatevLogo: ({ className }: { className?: string }) => (
    <svg className={className || "w-6 h-6"} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path d="M12 2L2 7l10 5 10-5-10-5zM2 17l10 5 10-5M2 12l10 5 10-5" />
    </svg>
  ),
};

// Demo-Szenarien die rotieren
const demoScenarios = [
  {
    id: 'datev-export',
    userMessage: 'Bitte stelle für meinen Steuerberater die Reports von Juni bis Dezember zusammen',
    userMessageVoice: 'Stelle für meinen Steuerberater die Reports von Juni bis Dezember zusammen',
    aiResponses: [
      { text: 'Gerne! Ich analysiere deine Buchungen und Rechnungen für diesen Zeitraum...', delay: 800 },
      { text: 'Ich habe 23 Buchungen und 15 Rechnungen gefunden.', delay: 1500 },
      { text: 'Erstelle jetzt deinen DATEV-Export...', delay: 1000 },
    ],
    result: {
      type: 'download',
      title: 'DATEV-Export für Juni–Dezember 2024',
      subtitle: '427 KB • 23 Buchungen • 15 Rechnungen • DATEV-konform',
      buttonText: 'Export herunterladen',
      icon: 'datev',
    },
  },
  {
    id: 'invoice-email',
    userMessage: 'Sende bitte meinem Kunden Marc Meier alle Rechnungen aus dem Jahr 2025',
    userMessageVoice: 'Sende meinem Kunden Marc Meier alle Rechnungen aus dem Jahr 2025',
    aiResponses: [
      { text: 'Ich suche nach allen Rechnungen für Marc Meier aus 2025...', delay: 800 },
      { text: 'Ich habe 8 Rechnungen gefunden (Gesamtsumme: 2.340€).', delay: 1500 },
      { text: 'Möchtest du die Rechnungen jetzt per E-Mail an marc.meier@example.com senden?', delay: 1200 },
    ],
    result: {
      type: 'confirm',
      title: 'E-Mail-Versand bestätigen',
      subtitle: 'An: marc.meier@example.com\n8 Rechnungen • Gesamt: 2.340€',
      buttonText: 'E-Mail senden',
      icon: 'mail',
    },
  },
  {
    id: 'financial-report',
    userMessage: 'Wie viel habe ich diesen Monat verdient?',
    userMessageVoice: 'Wie viel habe ich diesen Monat verdient?',
    aiResponses: [
      { text: 'Ich analysiere deine Einnahmen für diesen Monat...', delay: 800 },
      { text: 'Im aktuellen Monat hast du 4.250€ verdient (12 Zahlungen).', delay: 1500 },
      { text: 'Möchtest du einen detaillierten Report?', delay: 1000 },
    ],
    result: {
      type: 'report',
      title: 'Monatsreport Januar 2025',
      subtitle: '4.250€ Einnahmen • 12 Zahlungen • +15% zum Vormonat',
      buttonText: 'Vollständigen Report anzeigen',
      icon: 'report',
    },
  },
];

// Typewriter-Effekt Komponente
function TypewriterText({ text, speed = 15, onComplete }: { text: string; speed?: number; onComplete?: () => void }) {
  const [displayedText, setDisplayedText] = useState('');
  const [isComplete, setIsComplete] = useState(false);
  const timeoutRef = useRef<NodeJS.Timeout | null>(null);

  useEffect(() => {
    setDisplayedText('');
    setIsComplete(false);
    
    if (!text) {
      if (onComplete) onComplete();
      return;
    }

    let currentIndex = 0;
    const interval = setInterval(() => {
      if (currentIndex < text.length) {
        setDisplayedText(text.slice(0, currentIndex + 1));
        currentIndex++;
      } else {
        setIsComplete(true);
        clearInterval(interval);
        if (onComplete) {
          timeoutRef.current = setTimeout(onComplete, 200);
        }
      }
    }, speed);

    return () => {
      clearInterval(interval);
      if (timeoutRef.current) {
        clearTimeout(timeoutRef.current);
      }
    };
  }, [text, speed, onComplete]);

  return (
    <span>
      {displayedText}
      {!isComplete && <span className="inline-block w-0.5 h-4 bg-current ml-1 animate-pulse" />}
    </span>
  );
}

// Chat-Nachricht Komponente
function ChatMessage({ 
  message, 
  isUser = false, 
  showTyping = false,
  voiceIndicator = false 
}: { 
  message: string; 
  isUser?: boolean;
  showTyping?: boolean;
  voiceIndicator?: boolean;
}) {
  if (showTyping) {
    return (
      <div className={`flex ${isUser ? 'justify-end' : 'justify-start'} mb-4 animate-fade-in`}>
        <div className={`max-w-[85%] sm:max-w-[75%] ${isUser ? 'order-2' : ''}`}>
          {!isUser && (
            <div className="flex items-center gap-2 mb-1">
              <div className="w-8 h-8 rounded-full bg-gradient-to-br from-primary/30 to-primary/10 flex items-center justify-center">
                <Icons.Sparkles className="w-4 h-4 text-primary" />
              </div>
              <span className="text-xs font-medium text-muted-foreground">Dein Buchhalter</span>
            </div>
          )}
          
          <div
            className={`rounded-2xl px-4 py-3 ${
              isUser
                ? 'bg-primary text-white ml-auto'
                : 'bg-card border border-border shadow-sm'
            }`}
          >
            <p className={`text-sm ${isUser ? 'text-white' : 'text-foreground'} leading-relaxed`}>
              <TypewriterText text={message} speed={15} />
            </p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className={`flex ${isUser ? 'justify-end' : 'justify-start'} mb-4 animate-fade-in animate-slide-in-from-bottom`}>
      <div className={`max-w-[85%] sm:max-w-[75%] ${isUser ? 'order-2' : ''}`}>
        {!isUser && (
          <div className="flex items-center gap-2 mb-1">
            <div className="w-8 h-8 rounded-full bg-gradient-to-br from-primary/30 to-primary/10 flex items-center justify-center">
              <Icons.Sparkles className="w-4 h-4 text-primary" />
            </div>
            <span className="text-xs font-medium text-muted-foreground">Dein Buchhalter</span>
          </div>
        )}
        
        <div
          className={`rounded-2xl px-4 py-3 ${
            isUser
              ? 'bg-primary text-white ml-auto'
              : 'bg-card border border-border shadow-sm'
          }`}
        >
          {isUser && voiceIndicator && (
            <div className="flex items-center gap-1 mb-2 text-xs opacity-75">
              <Icons.Microphone className="w-3 h-3" />
              <span>Spracheingabe</span>
            </div>
          )}
          
          <p className={`text-sm ${isUser ? 'text-white' : 'text-foreground'} leading-relaxed`}>
            {message}
          </p>
        </div>
      </div>
    </div>
  );
}

// Result Card Komponente
function ResultCard({ result }: { result: typeof demoScenarios[0]['result'] }) {
  const getIcon = () => {
    switch (result.icon) {
      case 'datev':
        return <Icons.DatevLogo className="text-primary" />;
      case 'mail':
        return <Icons.Mail className="text-primary" />;
      default:
        return <Icons.CheckCircle className="text-primary" />;
    }
  };

  return (
    <div className="mt-4 animate-fade-in">
      <div className="bg-gradient-to-br from-primary/10 to-primary/5 border-2 border-primary/20 rounded-2xl p-6 backdrop-blur-sm">
        <div className="flex items-start gap-4">
          <div className="w-12 h-12 rounded-xl bg-primary/20 flex items-center justify-center flex-shrink-0">
            {getIcon()}
          </div>
          <div className="flex-1 min-w-0">
            <h4 className="font-semibold text-foreground mb-1">{result.title}</h4>
            <p className="text-sm text-muted-foreground mb-4 whitespace-pre-line">
              {result.subtitle}
            </p>
            <button 
              className="inline-flex items-center gap-2 px-5 py-2.5 bg-primary text-white rounded-xl font-medium hover:bg-primary/90 transition-all shadow-lg shadow-primary/25 hover:shadow-xl hover:shadow-primary/30 hover:scale-[1.02] active:scale-[0.98] focus:outline-none focus:ring-2 focus:ring-primary focus:ring-offset-2"
              aria-label={result.buttonText}
              type="button"
            >
              {result.type === 'download' && <Icons.Download />}
              {result.type === 'confirm' && <Icons.Mail />}
              {result.buttonText}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

// Progress Bar für Processing
function ProcessingIndicator({ progress }: { progress: number }) {
  return (
    <div className="mt-2 space-y-2">
      <div className="h-1.5 bg-muted rounded-full overflow-hidden">
        <div 
          className="h-full bg-gradient-to-r from-primary to-primary/80 rounded-full transition-all duration-300 ease-out"
          style={{ width: `${progress}%` }}
        />
      </div>
      {progress < 100 && (
        <p className="text-xs text-muted-foreground animate-pulse">
          Analysiere Daten... {progress}%
        </p>
      )}
    </div>
  );
}

export function AIChatDemoSection() {
  const [currentScenarioIndex, setCurrentScenarioIndex] = useState(0);
  const [currentPhase, setCurrentPhase] = useState<'idle' | 'user-typing' | 'ai-responding' | 'result'>('idle');
  const [aiResponseIndex, setAiResponseIndex] = useState(0);
  const [processingProgress, setProcessingProgress] = useState(0);
  const [showVoiceInput, setShowVoiceInput] = useState(false);
  const progressIntervalRef = useRef<NodeJS.Timeout | null>(null);

  const currentScenario = demoScenarios[currentScenarioIndex];

  // Auto-rotation der Szenarien alle 12 Sekunden
  useEffect(() => {
    const scenarioInterval = setInterval(() => {
      setCurrentScenarioIndex((prev) => (prev + 1) % demoScenarios.length);
      setCurrentPhase('idle');
      setAiResponseIndex(0);
      setProcessingProgress(0);
      setShowVoiceInput(Math.random() > 0.5);
    }, 12000); // 12 Sekunden pro Szenario

    return () => clearInterval(scenarioInterval);
  }, []);

  // Demo-Animation starten wenn Szenario wechselt oder in idle
  useEffect(() => {
    if (currentPhase === 'idle') {
      const startDemo = setTimeout(() => {
        setCurrentPhase('user-typing');
      }, 1000);

      return () => clearTimeout(startDemo);
    }
  }, [currentScenarioIndex, currentPhase]);

  // User-Message wird angezeigt, dann zu AI-Response wechseln
  useEffect(() => {
    if (currentPhase === 'user-typing') {
      const userComplete = setTimeout(() => {
        setCurrentPhase('ai-responding');
        setAiResponseIndex(0);
        setProcessingProgress(0);
      }, 1500);

      return () => clearTimeout(userComplete);
    }
  }, [currentPhase]);

  // AI-Responses werden nacheinander angezeigt
  useEffect(() => {
    if (currentPhase === 'ai-responding') {
      // Progress-Animation während erstem Response
      if (aiResponseIndex === 0 && processingProgress < 100) {
        if (progressIntervalRef.current) {
          clearInterval(progressIntervalRef.current);
        }
        progressIntervalRef.current = setInterval(() => {
          setProcessingProgress((prev) => {
            if (prev >= 100) {
              if (progressIntervalRef.current) {
                clearInterval(progressIntervalRef.current);
                progressIntervalRef.current = null;
              }
              return 100;
            }
            return prev + 10;
          });
        }, 150);
      }

      if (aiResponseIndex < currentScenario.aiResponses.length) {
        const response = currentScenario.aiResponses[aiResponseIndex];
        const responseTimeout = setTimeout(() => {
          if (aiResponseIndex < currentScenario.aiResponses.length - 1) {
            setAiResponseIndex(aiResponseIndex + 1);
          } else {
            // Alle Responses gezeigt, zeige Result
            setTimeout(() => {
              setCurrentPhase('result');
              setProcessingProgress(100);
            }, 1000);
          }
        }, response.delay + (response.text.length * 15));

        return () => clearTimeout(responseTimeout);
      }
    }

    return () => {
      if (progressIntervalRef.current) {
        clearInterval(progressIntervalRef.current);
        progressIntervalRef.current = null;
      }
    };
  }, [currentPhase, aiResponseIndex, currentScenario, processingProgress]);

  return (
    <section 
      className="relative z-10 py-20 sm:py-28 px-4 sm:px-6 lg:px-8 overflow-hidden"
      aria-labelledby="ai-chat-demo-heading"
    >
      {/* Subtle Background Effects */}
      <div className="absolute inset-0 pointer-events-none" aria-hidden="true">
        <div className="absolute top-1/4 right-0 w-[400px] h-[400px] rounded-full bg-primary/5 blur-3xl" />
        <div className="absolute bottom-1/4 left-0 w-[300px] h-[300px] rounded-full bg-violet-500/5 blur-3xl" />
      </div>

      <div className="container mx-auto max-w-6xl relative">
        {/* Headline & Subheadline */}
        <div className="text-center mb-12 sm:mb-16">
          <h2 
            id="ai-chat-demo-heading" 
            className="text-3xl sm:text-4xl lg:text-5xl font-bold mb-4 text-foreground leading-tight"
          >
            Dein persönlicher <span className="text-primary">Buchhalter.</span>
            <br />
            Frag einfach.
          </h2>
          
          <p className="text-lg sm:text-xl text-muted-foreground max-w-3xl mx-auto mb-6 leading-relaxed">
            Stelle Fragen zu deinen Daten. Erhalte echte Funktionen. DATEV-Export, Rechnungsversand, Reports – alles per Sprachbefehl.
          </p>

          {/* Trust-Builder */}
          <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-primary/10 border border-primary/20 text-primary text-sm font-medium">
            <Icons.Sparkles className="w-4 h-4" />
            <span>Wie ein Steuerberater im Hintergrund. Nur schneller. Nur für dich. Nur auf Knopfdruck.</span>
          </div>
        </div>

        {/* Chat Demo Container */}
        <div className="max-w-4xl mx-auto">
          <div className="bg-card border-2 border-border rounded-3xl shadow-2xl overflow-hidden backdrop-blur-sm">
            {/* Chat Header */}
            <div className="bg-gradient-to-r from-primary/10 to-primary/5 border-b border-border px-6 py-4 flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-full bg-gradient-to-br from-primary/30 to-primary/10 flex items-center justify-center">
                  <Icons.Sparkles className="w-5 h-5 text-primary" />
                </div>
                <div>
                  <p className="font-semibold text-foreground">Dein Buchhalter</p>
                  <p className="text-xs text-muted-foreground">KI-Assistent • Immer verfügbar</p>
                </div>
              </div>
              
              {/* Voice Input Badge */}
              <div className="hidden sm:flex items-center gap-2 px-3 py-1.5 rounded-full bg-card border border-border text-xs font-medium text-foreground">
                <Icons.Microphone className="w-3.5 h-3.5 text-primary" />
                <span>Spracheingabe verfügbar</span>
              </div>
            </div>

            {/* Chat Messages Area */}
            <div className="p-6 sm:p-8 min-h-[400px] bg-gradient-to-b from-muted/50 to-background">
              {/* User Message */}
              {(currentPhase === 'user-typing' || currentPhase === 'ai-responding' || currentPhase === 'result') && (
                <ChatMessage 
                  message={showVoiceInput ? currentScenario.userMessageVoice : currentScenario.userMessage}
                  isUser={true}
                  voiceIndicator={showVoiceInput}
                />
              )}

              {/* AI Responses */}
              {currentPhase === 'ai-responding' && (
                <>
                  {currentScenario.aiResponses.slice(0, aiResponseIndex + 1).map((response, idx) => (
                    <div key={idx}>
                      <ChatMessage 
                        message={response.text} 
                        showTyping={idx === aiResponseIndex && currentPhase === 'ai-responding'} 
                      />
                      {idx === 0 && aiResponseIndex === 0 && (
                        <ProcessingIndicator progress={processingProgress} />
                      )}
                    </div>
                  ))}
                </>
              )}

              {/* Result Card */}
              {currentPhase === 'result' && (
                <>
                  {currentScenario.aiResponses.map((response, idx) => (
                    <ChatMessage key={idx} message={response.text} />
                  ))}
                  <ResultCard result={currentScenario.result} />
                </>
              )}

              {/* Empty State / Idle */}
              {currentPhase === 'idle' && (
                <div className="flex items-center justify-center h-[300px] text-muted-foreground">
                  <div className="text-center">
                    <Icons.Sparkles className="w-12 h-12 mx-auto mb-3 text-primary/30" />
                    <p className="text-sm">Starte eine Unterhaltung...</p>
                  </div>
                </div>
              )}
            </div>

            {/* Chat Input Bar (Visual Only für Demo) */}
            <div className="border-t border-border bg-muted/50 p-4">
              <div className="flex items-center gap-3">
                <div className="flex-1 bg-card border border-border rounded-xl px-4 py-3 flex items-center gap-3">
                  <button 
                    className="flex items-center justify-center w-10 h-10 rounded-lg bg-primary/10 text-primary hover:bg-primary/20 transition-colors disabled:opacity-50 disabled:cursor-not-allowed focus:outline-none focus:ring-2 focus:ring-primary focus:ring-offset-2"
                    aria-label="Spracheingabe starten"
                    disabled
                    type="button"
                  >
                    <Icons.Microphone 
                      className={`w-5 h-5 ${showVoiceInput && currentPhase === 'user-typing' ? 'text-red-500 animate-pulse' : ''}`} 
                    />
                  </button>
                  <input
                    type="text"
                    placeholder="Frage stellen oder Spracheingabe nutzen..."
                    className="flex-1 bg-transparent text-sm text-foreground placeholder:text-muted-foreground outline-none disabled:cursor-not-allowed"
                    disabled
                    value={currentPhase === 'user-typing' ? (showVoiceInput ? currentScenario.userMessageVoice : currentScenario.userMessage) : ''}
                    readOnly
                  />
                  <button
                    className="flex items-center justify-center w-10 h-10 rounded-lg bg-primary text-white hover:bg-primary/90 transition-colors disabled:opacity-50 disabled:cursor-not-allowed focus:outline-none focus:ring-2 focus:ring-primary focus:ring-offset-2"
                    aria-label="Nachricht senden"
                    disabled
                    type="button"
                  >
                    <Icons.Send />
                  </button>
                </div>
              </div>
              
              {/* Quick Actions (Visual Only) */}
              <div className="flex flex-wrap items-center gap-2 mt-3">
                <span className="text-xs text-muted-foreground">Beispiele:</span>
                <button 
                  className="px-3 py-1 text-xs rounded-lg bg-card border border-border text-muted-foreground hover:border-primary/30 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                  disabled
                  type="button"
                >
                  DATEV-Export erstellen
                </button>
                <button 
                  className="px-3 py-1 text-xs rounded-lg bg-card border border-border text-muted-foreground hover:border-primary/30 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                  disabled
                  type="button"
                >
                  Rechnungen senden
                </button>
                <button 
                  className="px-3 py-1 text-xs rounded-lg bg-card border border-border text-muted-foreground hover:border-primary/30 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                  disabled
                  type="button"
                >
                  Finanzreport
                </button>
              </div>
            </div>
          </div>

          {/* Demo Indicator */}
          <div className="mt-6 text-center">
            <p className="text-xs text-muted-foreground">
              💡 <span className="font-medium">Das ist eine Live-Demo.</span> Diese Beispiele zeigen echte Funktionen aus payments.mojo.
            </p>
            <div className="flex items-center justify-center gap-2 mt-3">
              {demoScenarios.map((_, idx) => (
                <button
                  key={idx}
                  className={`h-2 rounded-full transition-all focus:outline-none focus:ring-2 focus:ring-primary focus:ring-offset-2 ${
                    idx === currentScenarioIndex
                      ? 'bg-primary w-8'
                      : 'bg-border hover:bg-primary/50 w-2'
                  }`}
                  aria-label={`Szenario ${idx + 1}`}
                  onClick={() => {
                    setCurrentScenarioIndex(idx);
                    setCurrentPhase('idle');
                    setAiResponseIndex(0);
                    setProcessingProgress(0);
                    setShowVoiceInput(Math.random() > 0.5);
                  }}
                  type="button"
                />
              ))}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}