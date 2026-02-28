'use client';

/**
 * HelpFAQ Component
 * Collapsible FAQ-Liste
 */

import { useState } from 'react';
import { Card, CardContent, Badge } from '@/components/ui';
import { ChevronDown, ChevronRight, HelpCircle } from 'lucide-react';
import { FAQItem, getCategoryById } from '../data/help-content';

interface HelpFAQProps {
  faqs: FAQItem[];
  maxItems?: number;
  expandedId?: string | null;
  onToggle?: (id: string) => void;
}

export function HelpFAQ({ faqs, maxItems, expandedId: controlledExpandedId, onToggle }: HelpFAQProps) {
  const [internalExpandedId, setInternalExpandedId] = useState<string | null>(null);
  
  // Support both controlled and uncontrolled modes
  const expandedId = controlledExpandedId !== undefined ? controlledExpandedId : internalExpandedId;
  const handleToggle = (id: string) => {
    if (onToggle) {
      onToggle(id);
    } else {
      setInternalExpandedId(expandedId === id ? null : id);
    }
  };

  const displayFaqs = maxItems ? faqs.slice(0, maxItems) : faqs;

  return (
    <div className="space-y-2">
      {displayFaqs.map(faq => {
        const isExpanded = expandedId === faq.id;
        const category = getCategoryById(faq.categoryId);

        return (
          <Card
            key={faq.id}
            className="mojo-glass-card overflow-hidden"
          >
            <button
              onClick={() => handleToggle(faq.id)}
              className="w-full p-4 flex items-center gap-3 text-left hover:bg-muted/30 transition-colors"
            >
              <div className="p-2 rounded-lg bg-amber-500/10 shrink-0">
                <HelpCircle className="h-4 w-4 text-amber-500" />
              </div>
              <div className="flex-1 min-w-0">
                <p className="font-medium pr-4">{faq.question}</p>
              </div>
              {isExpanded ? (
                <ChevronDown className="w-5 h-5 text-muted-foreground shrink-0" />
              ) : (
                <ChevronRight className="w-5 h-5 text-muted-foreground shrink-0" />
              )}
            </button>

            {isExpanded && (
              <div className="px-4 pb-4">
                <div className="pl-11 border-t border-border/50 pt-3">
                  <p className="text-sm text-muted-foreground leading-relaxed">
                    {faq.answer}
                  </p>
                  {category && (
                    <div className="mt-3 flex items-center gap-2">
                      <Badge variant="outline" className="text-xs">
                        {category.title}
                      </Badge>
                    </div>
                  )}
                </div>
              </div>
            )}
          </Card>
        );
      })}
    </div>
  );
}

