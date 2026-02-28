'use client';

/**
 * UnifiedHelpSearch Component
 * Lokale Suche in Artikeln und FAQs
 * 
 * - Suche in Artikeln und FAQs
 * - AI-Funktion vorerst deaktiviert (Backend-Endpunkt nicht implementiert)
 */

import { useState, useRef, useEffect, useCallback } from 'react';
import { 
  Input, Card, CardContent, Badge, Button 
} from '@/components/ui';
import { 
  Search, FileText, HelpCircle, ArrowRight, X
} from 'lucide-react';
import { searchContent, HelpArticle, FAQItem, HELP_CATEGORIES } from '../data/help-content';

interface UnifiedHelpSearchProps {
  onSelectArticle: (article: HelpArticle) => void;
  onSelectFAQ: (faq: FAQItem) => void;
}

export function UnifiedHelpSearch({ onSelectArticle, onSelectFAQ }: UnifiedHelpSearchProps) {
  const [query, setQuery] = useState('');
  const [isOpen, setIsOpen] = useState(false);
  const [selectedIndex, setSelectedIndex] = useState(0);
  
  const inputRef = useRef<HTMLInputElement>(null);
  const resultsRef = useRef<HTMLDivElement>(null);

  // Local search results
  const searchResults = query.length >= 2 ? searchContent(query) : { articles: [], faqs: [] };
  const totalResults = searchResults.articles.length + searchResults.faqs.length;
  const hasResults = totalResults > 0;

  // Submit handler - KISS: Nur lokale Suche
  const handleSubmit = useCallback((e: React.FormEvent) => {
    e.preventDefault();
    
    if (!query.trim()) return;

    if (hasResults) {
      // Select first result
      if (searchResults.articles.length > 0) {
        onSelectArticle(searchResults.articles[0]);
      } else if (searchResults.faqs.length > 0) {
        onSelectFAQ(searchResults.faqs[0]);
      }
      setIsOpen(false);
      setQuery('');
    } else {
      // No local results - show empty state
      setIsOpen(true);
    }
  }, [query, hasResults, searchResults, onSelectArticle, onSelectFAQ]);

  // Keyboard navigation
  const handleKeyDown = useCallback((e: React.KeyboardEvent) => {
    if (!isOpen || !hasResults) {
      if (e.key === 'Enter') {
        handleSubmit(e);
      }
      return;
    }

    switch (e.key) {
      case 'ArrowDown':
        e.preventDefault();
        setSelectedIndex(prev => (prev + 1) % totalResults);
        break;
      case 'ArrowUp':
        e.preventDefault();
        setSelectedIndex(prev => (prev - 1 + totalResults) % totalResults);
        break;
      case 'Enter':
        e.preventDefault();
        if (selectedIndex < searchResults.articles.length) {
          onSelectArticle(searchResults.articles[selectedIndex]);
        } else {
          onSelectFAQ(searchResults.faqs[selectedIndex - searchResults.articles.length]);
        }
        setIsOpen(false);
        setQuery('');
        break;
      case 'Escape':
        setIsOpen(false);
        break;
    }
  }, [isOpen, hasResults, totalResults, selectedIndex, searchResults, onSelectArticle, onSelectFAQ, handleSubmit]);

  // Close on outside click
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (resultsRef.current && !resultsRef.current.contains(e.target as Node) &&
          inputRef.current && !inputRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  // Reset selection on query change
  useEffect(() => {
    setSelectedIndex(0);
  }, [query]);

  const getCategoryName = (categoryId: string) => {
    return HELP_CATEGORIES.find(c => c.id === categoryId)?.title || categoryId;
  };

  const clearSearch = () => {
    setQuery('');
    setIsOpen(false);
    inputRef.current?.focus();
  };

  return (
    <div className="space-y-4">
      {/* Search Input */}
      <form onSubmit={handleSubmit} className="relative">
        <div className="relative">
          <Search className="absolute left-4 top-1/2 -translate-y-1/2 h-5 w-5 text-muted-foreground" />
          <Input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setIsOpen(true);
            }}
            onFocus={() => query.length >= 2 && setIsOpen(true)}
            onKeyDown={handleKeyDown}
            placeholder="Suche in Artikeln und FAQs..."
            className="pl-12 pr-24 py-6 text-lg bg-background/50 border-border/50 focus:border-primary/50"
          />
          <div className="absolute right-2 top-1/2 -translate-y-1/2 flex items-center gap-1">
            {query && (
              <button
                type="button"
                onClick={clearSearch}
                className="p-2 rounded-lg hover:bg-muted transition-colors"
              >
                <X className="h-4 w-4 text-muted-foreground" />
              </button>
            )}
            <Button
              type="submit"
              size="sm"
              disabled={!query.trim()}
              className="gap-1"
            >
              <Search className="w-4 h-4" />
              <span className="hidden sm:inline">Suchen</span>
            </Button>
          </div>
        </div>

        {/* Mode indicator */}
        <div className="flex items-center gap-3 mt-2 px-1">
          <span className="text-xs text-muted-foreground">
            Suche in Artikeln und FAQs
          </span>
        </div>
      </form>

      {/* Local Search Results Dropdown */}
      {isOpen && query.length >= 2 && (
        <Card 
          ref={resultsRef}
          className="absolute top-full left-0 right-0 mt-2 z-50 mojo-glass-card shadow-xl max-h-[400px] overflow-y-auto"
          style={{ position: 'relative', marginTop: '0.5rem' }}
        >
          <CardContent className="p-2">
            {!hasResults ? (
              <div className="p-4 text-center">
                <p className="text-sm text-muted-foreground">Keine Ergebnisse für &quot;{query}&quot;</p>
                <p className="text-xs text-muted-foreground mt-2">
                  Versuche eine andere Suchanfrage oder durchsuche die Kategorien.
                </p>
              </div>
            ) : (
              <>
                {/* Articles */}
                {searchResults.articles.length > 0 && (
                  <div className="mb-2">
                    <p className="px-3 py-1 text-xs font-medium text-muted-foreground uppercase tracking-wide">
                      Artikel ({searchResults.articles.length})
                    </p>
                    {searchResults.articles.slice(0, 5).map((article, index) => (
                      <button
                        key={article.id}
                        onClick={() => {
                          onSelectArticle(article);
                          setIsOpen(false);
                          setQuery('');
                        }}
                        className={`w-full flex items-center gap-3 p-3 rounded-lg text-left transition-colors ${
                          selectedIndex === index
                            ? 'bg-primary/10 text-foreground'
                            : 'hover:bg-muted/50'
                        }`}
                      >
                        <div className="p-2 rounded-lg bg-primary/10">
                          <FileText className="h-4 w-4 text-primary" />
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="font-medium truncate">{article.title}</p>
                          <p className="text-xs text-muted-foreground truncate">
                            {article.description}
                          </p>
                        </div>
                        <Badge variant="outline" className="text-xs shrink-0">
                          {getCategoryName(article.categoryId)}
                        </Badge>
                      </button>
                    ))}
                  </div>
                )}

                {/* FAQs */}
                {searchResults.faqs.length > 0 && (
                  <div>
                    <p className="px-3 py-1 text-xs font-medium text-muted-foreground uppercase tracking-wide">
                      FAQs ({searchResults.faqs.length})
                    </p>
                    {searchResults.faqs.slice(0, 5).map((faq, index) => {
                      const resultIndex = searchResults.articles.length + index;
                      return (
                        <button
                          key={faq.id}
                          onClick={() => {
                            onSelectFAQ(faq);
                            setIsOpen(false);
                            setQuery('');
                          }}
                          className={`w-full flex items-center gap-3 p-3 rounded-lg text-left transition-colors ${
                            selectedIndex === resultIndex
                              ? 'bg-primary/10 text-foreground'
                              : 'hover:bg-muted/50'
                          }`}
                        >
                          <div className="p-2 rounded-lg bg-amber-500/10">
                            <HelpCircle className="h-4 w-4 text-amber-500" />
                          </div>
                          <div className="flex-1 min-w-0">
                            <p className="font-medium truncate">{faq.question}</p>
                          </div>
                          <ArrowRight className="h-4 w-4 text-muted-foreground shrink-0" />
                        </button>
                      );
                    })}
                  </div>
                )}

                {/* Keyboard hint */}
                <div className="px-3 py-2 border-t border-border/50">
                  <p className="text-xs text-muted-foreground flex items-center gap-4">
                    <span><kbd className="px-1.5 py-0.5 rounded bg-muted text-[10px]">↑↓</kbd> Navigieren</span>
                    <span><kbd className="px-1.5 py-0.5 rounded bg-muted text-[10px]">Enter</kbd> Öffnen</span>
                    <span><kbd className="px-1.5 py-0.5 rounded bg-muted text-[10px]">Esc</kbd> Schließen</span>
                  </p>
                </div>
              </>
            )}
          </CardContent>
        </Card>
      )}
    </div>
  );
}
