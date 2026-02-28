'use client';

/**
 * Stripe Redirect Overlay
 * 
 * Zeigt eine schöne Vollbild-Animation während der User zu Stripe weitergeleitet wird.
 * Macht den Übergang nahtlos und professionell.
 */

import { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Shield, CheckCircle2 } from 'lucide-react';

interface StripeRedirectOverlayProps {
  isVisible: boolean;
  onRedirect: () => void;
}

export function StripeRedirectOverlay({ isVisible, onRedirect }: StripeRedirectOverlayProps) {
  const [step, setStep] = useState(0);

  useEffect(() => {
    if (!isVisible) {
      setStep(0);
      return;
    }

    // Schritt-Animation
    const steps = [
      { delay: 0, action: () => setStep(1) },      // "Verbindung wird hergestellt..."
      { delay: 800, action: () => setStep(2) },    // "Sicherheit geprüft ✓"
      { delay: 1600, action: () => setStep(3) },   // "Weiterleitung zu Stripe..."
      { delay: 2400, action: onRedirect },         // Actual redirect
    ];

    const timeouts = steps.map(({ delay, action }) => 
      setTimeout(action, delay)
    );

    return () => timeouts.forEach(clearTimeout);
  }, [isVisible, onRedirect]);

  return (
    <AnimatePresence>
      {isVisible && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.3 }}
          className="fixed inset-0 z-[100] flex items-center justify-center"
          style={{
            background: 'linear-gradient(135deg, #635bff 0%, #4f46e5 50%, #3730a3 100%)',
          }}
        >
          <div className="text-center text-white px-6 max-w-md">
            {/* Stripe Logo Animation */}
            <motion.div
              initial={{ scale: 0.8, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              transition={{ delay: 0.2, duration: 0.5, ease: 'easeOut' }}
              className="mb-8"
            >
              <div className="w-20 h-20 mx-auto rounded-2xl bg-white/10 backdrop-blur-sm flex items-center justify-center shadow-2xl">
                <svg className="w-12 h-12 text-white" viewBox="0 0 24 24" fill="currentColor">
                  <path d="M13.976 9.15c-2.172-.806-3.356-1.426-3.356-2.409 0-.831.683-1.305 1.901-1.305 2.227 0 4.515.858 6.09 1.631l.89-5.494C18.252.975 15.697 0 12.165 0 9.667 0 7.589.654 6.104 1.872 4.56 3.147 3.757 4.992 3.757 7.218c0 4.039 2.467 5.76 6.476 7.219 2.585.92 3.445 1.574 3.445 2.583 0 .98-.83 1.617-2.388 1.617-1.977 0-4.962-.858-7.13-2.045L3.27 22.14c1.873 1.023 5.242 1.998 8.767 1.998 2.64 0 4.828-.7 6.34-1.87 1.666-1.295 2.522-3.278 2.522-5.75 0-4.172-2.522-5.917-6.923-7.369z"/>
                </svg>
              </div>
            </motion.div>

            {/* Progress Steps */}
            <div className="space-y-4 mb-8">
              <AnimatePresence mode="wait">
                {step >= 1 && (
                  <motion.div
                    key="step1"
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="flex items-center justify-center gap-2"
                  >
                    {step > 1 ? (
                      <CheckCircle2 className="w-5 h-5 text-green-300" />
                    ) : (
                      <div className="w-5 h-5 border-2 border-white/50 border-t-white rounded-full animate-spin" />
                    )}
                    <span className={step > 1 ? 'text-green-200' : 'text-white'}>
                      Verbindung wird hergestellt...
                    </span>
                  </motion.div>
                )}
              </AnimatePresence>

              <AnimatePresence mode="wait">
                {step >= 2 && (
                  <motion.div
                    key="step2"
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="flex items-center justify-center gap-2"
                  >
                    {step > 2 ? (
                      <CheckCircle2 className="w-5 h-5 text-green-300" />
                    ) : (
                      <Shield className="w-5 h-5 text-white animate-pulse" />
                    )}
                    <span className={step > 2 ? 'text-green-200' : 'text-white'}>
                      Sicherheit geprüft
                    </span>
                  </motion.div>
                )}
              </AnimatePresence>

              <AnimatePresence mode="wait">
                {step >= 3 && (
                  <motion.div
                    key="step3"
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="flex items-center justify-center gap-2"
                  >
                    <div className="w-5 h-5 border-2 border-white/50 border-t-white rounded-full animate-spin" />
                    <span className="text-white">Weiterleitung zu Stripe...</span>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>

            {/* Info Text */}
            <motion.p
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ delay: 0.5 }}
              className="text-white/70 text-sm"
            >
              Du wirst sicher zu Stripe weitergeleitet, um dein Konto zu verifizieren.
            </motion.p>
          </div>

          {/* Decorative Elements */}
          <div className="absolute inset-0 overflow-hidden pointer-events-none">
            <motion.div
              animate={{
                scale: [1, 1.2, 1],
                opacity: [0.1, 0.2, 0.1],
              }}
              transition={{
                duration: 4,
                repeat: Infinity,
                ease: 'easeInOut',
              }}
              className="absolute -top-1/4 -right-1/4 w-1/2 h-1/2 bg-white/10 rounded-full blur-3xl"
            />
            <motion.div
              animate={{
                scale: [1.2, 1, 1.2],
                opacity: [0.1, 0.15, 0.1],
              }}
              transition={{
                duration: 5,
                repeat: Infinity,
                ease: 'easeInOut',
              }}
              className="absolute -bottom-1/4 -left-1/4 w-1/2 h-1/2 bg-white/10 rounded-full blur-3xl"
            />
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
