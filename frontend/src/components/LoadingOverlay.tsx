'use client';

import { useEffect, useState } from 'react';

interface LoadingOverlayProps {
  title: string;
  message?: string;
  phase?: number;
  totalPhases?: number;
  isActive?: boolean;
  onClose?: () => void;
}

/**
 * LoadingOverlay Component (pipeline.mojo-kompatibel)
 * 
 * Nahtloser Loading-State für Login/Logout/Callback Flows.
 * Exakte Styles wie pipeline.mojo für konsistente UX.
 */
export function LoadingOverlay({
  title,
  message,
  phase,
  totalPhases,
  isActive = true,
  onClose,
}: LoadingOverlayProps) {
  const [isVisible, setIsVisible] = useState(false);

  useEffect(() => {
    // Fade-in Animation (wie pipeline.mojo: 10ms delay)
    if (isActive) {
      const timer = setTimeout(() => {
        setIsVisible(true);
      }, 10);
      return () => clearTimeout(timer);
    } else {
      setIsVisible(false);
    }
  }, [isActive]);

  // Fallback: Auto-close nach 10 Sekunden (Resilienz)
  useEffect(() => {
    if (isActive && onClose) {
      const timeout = setTimeout(() => {
        console.warn('[LoadingOverlay] Timeout erreicht, schließe Overlay');
        setIsVisible(false);
        setTimeout(() => {
          onClose?.();
        }, 300); // Warte auf Fade-out Animation
      }, 10000);

      return () => clearTimeout(timeout);
    }
  }, [isActive, onClose]);

  if (!isActive && !isVisible) return null;

  return (
    <div
      className="fixed inset-0 flex items-center justify-center z-[10000] transition-opacity duration-200 ease-in-out"
      role="dialog"
      aria-labelledby="loading-title"
      aria-live="polite"
      style={{
        position: 'fixed',
        top: 0,
        left: 0,
        right: 0,
        bottom: 0,
        background: 'rgba(0, 0, 0, 0.75)',
        backdropFilter: 'blur(8px)',
        visibility: isVisible ? 'visible' : 'hidden',
        opacity: isVisible ? 1 : 0,
      }}
    >
      <div
        className="bg-white text-center transition-all duration-300 ease-in-out"
        style={{
          background: 'white',
          borderRadius: '16px',
          padding: '48px 64px',
          boxShadow: '0 20px 60px rgba(0, 0, 0, 0.4)',
          textAlign: 'center',
          minWidth: '300px',
          maxWidth: '400px',
          transform: isVisible ? 'translateY(0)' : 'translateY(20px)',
          opacity: isVisible ? 1 : 0,
        }}
      >
        {/* Spinner - Exakt wie pipeline.mojo (.login-spinner / .logout-spinner) */}
        <div
          className="mx-auto rounded-full"
          style={{
            width: '48px',
            height: '48px',
            border: '4px solid #e5e7eb',
            borderTopColor: '#66dd99',
            borderRadius: '50%',
            animation: 'spin 0.8s linear infinite',
            margin: '0 auto 24px',
          }}
        />
        
        {/* Title - Exakt wie pipeline.mojo (.login-overlay-title / .logout-title) */}
        <div
          id="loading-title"
          style={{
            fontSize: '20px',
            fontWeight: '600',
            color: '#1f2937',
            marginBottom: '8px',
          }}
        >
          {title}
        </div>

        {/* Message - Exakt wie pipeline.mojo (.login-overlay-message / .logout-message) */}
        {message && (
          <div
            style={{
              fontSize: '14px',
              color: '#6b7280',
              lineHeight: '1.5',
            }}
          >
            {message}
          </div>
        )}

        {/* Phase Progress Indicator (optional) */}
        {phase !== undefined && totalPhases !== undefined && phase > 0 && (
          <div style={{ marginTop: '24px' }}>
            <div style={{ display: 'flex', justifyContent: 'center', gap: '8px', marginBottom: '8px' }}>
              {Array.from({ length: totalPhases }, (_, i) => (
                <div
                  key={i}
                  style={{
                    width: '8px',
                    height: '8px',
                    borderRadius: '50%',
                    backgroundColor: i < phase
                      ? '#66dd99'
                      : i === phase
                      ? '#66dd99'
                      : '#d1d5db',
                    opacity: i === phase ? 0.6 : 1,
                    transition: 'all 0.3s ease',
                  }}
                  aria-hidden="true"
                />
              ))}
            </div>
            <div style={{ fontSize: '12px', color: '#9ca3af', marginTop: '4px' }}>
              Schritt {phase} von {totalPhases}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
