import { Search } from 'lucide-react';
import { useLanguage } from '../i18n/LanguageContext';

interface CatalogSearchPromptProps {
  onOpenSearch: () => void;
}

export function CatalogSearchPrompt({ onOpenSearch }: CatalogSearchPromptProps) {
  const { t } = useLanguage();

  return (
    <section
      aria-label={t.searchPromptButton}
      data-testid="catalog-search-prompt"
      className="flex flex-col items-center justify-center py-8 text-center sm:py-12"
    >
      <p className="text-base font-normal tracking-tight text-[#6e6e73] dark:text-white/45 sm:text-xl">
        {t.searchPromptQuestion}
      </p>

      <button
        type="button"
        onClick={onOpenSearch}
        data-testid="catalog-search-cta"
        className="apple-glass-interactive mt-4 inline-flex items-center gap-2.5 rounded-full bg-[#e50914] px-7 py-3.5 text-base font-semibold text-white shadow-[0_10px_28px_-6px_rgba(229,9,20,0.52)] hover:bg-[#f6121d] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#e50914] whitespace-nowrap shrink-0"
      >
        <Search className="h-[18px] w-[18px] stroke-[2.25]" aria-hidden="true" />
        <span>{t.searchPromptButton}</span>
      </button>
    </section>
  );
}
