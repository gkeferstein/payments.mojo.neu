'use client';

/**
 * HelpCategoryGrid Component
 * Grid mit Hilfe-Kategorien als klickbare Cards
 */

import { Card, CardContent, Badge } from '@/components/ui';
import { 
  Rocket, ShoppingCart, CreditCard, FileText, Users, 
  AlertTriangle, ChevronRight
} from 'lucide-react';
import { HelpCategory, getArticlesByCategory } from '../data/help-content';

interface HelpCategoryGridProps {
  categories: HelpCategory[];
  onSelectCategory: (category: HelpCategory) => void;
}

const iconMap: Record<string, React.ReactNode> = {
  'Rocket': <Rocket className="w-6 h-6" />,
  'ShoppingCart': <ShoppingCart className="w-6 h-6" />,
  'CreditCard': <CreditCard className="w-6 h-6" />,
  'FileText': <FileText className="w-6 h-6" />,
  'Users': <Users className="w-6 h-6" />,
  'AlertTriangle': <AlertTriangle className="w-6 h-6" />,
};

export function HelpCategoryGrid({ categories, onSelectCategory }: HelpCategoryGridProps) {
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
      {categories.map(category => {
        const articleCount = getArticlesByCategory(category.id).length;
        const icon = iconMap[category.icon] || <FileText className="w-6 h-6" />;
        
        return (
          <Card
            key={category.id}
            className="mojo-glass-card cursor-pointer hover:border-primary/50 hover:shadow-glow-primary transition-all group"
            onClick={() => onSelectCategory(category)}
          >
            <CardContent className="p-5">
              <div className="flex items-start justify-between">
                <div className={`w-12 h-12 rounded-xl ${category.bgColor} flex items-center justify-center group-hover:scale-110 transition-transform`}>
                  <div className={category.color}>
                    {icon}
                  </div>
                </div>
                <ChevronRight className="h-5 w-5 text-muted-foreground opacity-0 group-hover:opacity-100 transition-opacity" />
              </div>
              <div className="mt-4">
                <div className="flex items-center gap-2 mb-1">
                  <h3 className="font-semibold">{category.title}</h3>
                  <Badge variant="secondary" className="text-xs">
                    {articleCount}
                  </Badge>
                </div>
                <p className="text-sm text-muted-foreground">
                  {category.description}
                </p>
              </div>
            </CardContent>
          </Card>
        );
      })}
    </div>
  );
}

