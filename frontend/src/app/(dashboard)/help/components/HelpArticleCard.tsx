'use client';

/**
 * HelpArticleCard Component
 * Kompakte Artikel-Karte mit Details
 */

import { Card, CardContent, Badge, Button } from '@/components/ui';
import { FileText, Clock, ChevronRight, ArrowRight } from 'lucide-react';
import { HelpArticle, getCategoryById } from '../data/help-content';
import Link from 'next/link';

interface HelpArticleCardProps {
  article: HelpArticle;
  onClick: () => void;
  compact?: boolean;
}

const difficultyLabels = {
  beginner: { label: 'Einsteiger', color: 'bg-emerald-500/10 text-emerald-600' },
  intermediate: { label: 'Fortgeschritten', color: 'bg-amber-500/10 text-amber-600' },
  advanced: { label: 'Experte', color: 'bg-red-500/10 text-red-600' },
};

export function HelpArticleCard({ article, onClick, compact = false }: HelpArticleCardProps) {
  const category = getCategoryById(article.categoryId);
  const difficulty = difficultyLabels[article.difficulty];

  if (compact) {
    return (
      <button
        onClick={onClick}
        className="w-full flex items-center gap-3 p-3 rounded-lg border border-border/50 hover:border-primary/50 hover:bg-muted/30 transition-all group text-left"
      >
        <div className="p-2 rounded-lg bg-primary/10">
          <FileText className="h-4 w-4 text-primary" />
        </div>
        <div className="flex-1 min-w-0">
          <p className="font-medium truncate">{article.title}</p>
          <p className="text-xs text-muted-foreground truncate">{article.description}</p>
        </div>
        <ChevronRight className="h-4 w-4 text-muted-foreground group-hover:text-primary transition-colors" />
      </button>
    );
  }

  return (
    <Card 
      className="mojo-glass-card cursor-pointer hover:border-primary/50 hover:shadow-glow-primary transition-all group"
      onClick={onClick}
    >
      <CardContent className="p-5">
        <div className="flex items-start justify-between mb-3">
          <Badge variant="outline" className="text-xs">
            {category?.title}
          </Badge>
          <div className="flex items-center gap-2 text-xs text-muted-foreground">
            <Clock className="h-3 w-3" />
            {article.estimatedTime}
          </div>
        </div>
        
        <h3 className="font-semibold mb-2 group-hover:text-primary transition-colors">
          {article.title}
        </h3>
        <p className="text-sm text-muted-foreground mb-4 line-clamp-2">
          {article.description}
        </p>

        <div className="flex items-center justify-between">
          <Badge className={`text-xs ${difficulty.color}`}>
            {difficulty.label}
          </Badge>
          <span className="text-sm text-primary flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
            Lesen <ArrowRight className="h-3 w-3" />
          </span>
        </div>

        {article.relatedFeatures && article.relatedFeatures.length > 0 && (
          <div className="mt-4 pt-4 border-t border-border/50">
            <div className="flex flex-wrap gap-2">
              {article.relatedFeatures.map((feature, i) => (
                <Link 
                  key={i} 
                  href={feature.href}
                  onClick={(e) => e.stopPropagation()}
                >
                  <Badge 
                    variant="secondary" 
                    className="text-xs cursor-pointer hover:bg-primary/10 transition-colors"
                  >
                    {feature.label}
                  </Badge>
                </Link>
              ))}
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}

// Article Detail View
interface HelpArticleDetailProps {
  article: HelpArticle;
  onBack: () => void;
}

export function HelpArticleDetail({ article, onBack }: HelpArticleDetailProps) {
  const category = getCategoryById(article.categoryId);
  const difficulty = difficultyLabels[article.difficulty];

  return (
    <div className="space-y-6">
      {/* Back Button */}
      <button
        onClick={onBack}
        className="flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground transition-colors"
      >
        <ChevronRight className="h-4 w-4 rotate-180" />
        Zurück zur Übersicht
      </button>

      {/* Header */}
      <div>
        <div className="flex items-center gap-3 mb-3">
          <Badge variant="outline">{category?.title}</Badge>
          <Badge className={`text-xs ${difficulty.color}`}>{difficulty.label}</Badge>
          <div className="flex items-center gap-1 text-xs text-muted-foreground">
            <Clock className="h-3 w-3" />
            {article.estimatedTime}
          </div>
        </div>
        <h1 className="text-3xl font-bold mb-3">{article.title}</h1>
        <p className="text-lg text-muted-foreground">{article.description}</p>
      </div>

      {/* Steps */}
      {article.steps && article.steps.length > 0 && (
        <Card className="mojo-glass-card">
          <CardContent className="p-6">
            <h2 className="text-lg font-semibold mb-4">Schritt-für-Schritt Anleitung</h2>
            <div className="space-y-6">
              {article.steps.map((step, index) => (
                <div key={index} className="flex gap-4">
                  <div className="w-8 h-8 rounded-full bg-primary/10 flex items-center justify-center shrink-0 text-sm font-semibold text-primary">
                    {index + 1}
                  </div>
                  <div className="flex-1 pt-1">
                    <h3 className="font-medium mb-1">{step.title}</h3>
                    <p className="text-sm text-muted-foreground mb-3">{step.description}</p>
                    {step.action && (
                      <Link href={step.action.href}>
                        <Button size="sm" variant="outline" className="gap-2">
                          {step.action.label}
                          <ArrowRight className="h-4 w-4" />
                        </Button>
                      </Link>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Related Features */}
      {article.relatedFeatures && article.relatedFeatures.length > 0 && (
        <Card className="mojo-glass-card">
          <CardContent className="p-6">
            <h2 className="text-lg font-semibold mb-4">Relevante Funktionen</h2>
            <div className="flex flex-wrap gap-3">
              {article.relatedFeatures.map((feature, i) => (
                <Link key={i} href={feature.href}>
                  <Button variant="outline" className="gap-2">
                    {feature.label}
                    <ArrowRight className="h-4 w-4" />
                  </Button>
                </Link>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Tags */}
      {article.tags.length > 0 && (
        <div className="flex items-center gap-2">
          <span className="text-sm text-muted-foreground">Tags:</span>
          <div className="flex flex-wrap gap-2">
            {article.tags.map((tag, i) => (
              <Badge key={i} variant="secondary" className="text-xs">
                {tag}
              </Badge>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

