'use client';

import { useEffect } from 'react';
import { faqSchema, softwareApplicationSchema } from '@/app/landing/structured-data';

// Create organization schema on client side to avoid process.env issues
function getOrganizationSchema() {
  const siteUrl = typeof window !== 'undefined' 
    ? window.location.origin 
    : 'https://payments.mojo-institut.de';
  
  return {
    '@context': 'https://schema.org',
    '@type': 'Organization',
    name: 'MOJO Institut',
    url: siteUrl,
    logo: `${siteUrl}/logo.png`,
    contactPoint: {
      '@type': 'ContactPoint',
      email: 'support@mojo-institut.de',
      contactType: 'customer service',
      areaServed: 'DE',
      availableLanguage: 'German'
    },
    sameAs: []
  };
}

export function StructuredData() {
  useEffect(() => {
    // Inject structured data into head
    const organizationSchema = getOrganizationSchema();
    const scripts = [
      { id: 'faq-schema', schema: faqSchema },
      { id: 'org-schema', schema: organizationSchema },
      { id: 'app-schema', schema: softwareApplicationSchema },
    ];

    scripts.forEach(({ id, schema }) => {
      if (document.getElementById(id)) return; // Already exists
      
      const script = document.createElement('script');
      script.id = id;
      script.type = 'application/ld+json';
      script.textContent = JSON.stringify(schema);
      document.head.appendChild(script);
    });

    return () => {
      // Cleanup on unmount
      scripts.forEach(({ id }) => {
        const script = document.getElementById(id);
        if (script) script.remove();
      });
    };
  }, []);

  return null;
}
