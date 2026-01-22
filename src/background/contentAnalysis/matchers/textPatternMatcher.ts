import type { ContentMatch } from '@/shared/types/upload';
import type { UploadPattern } from '@/shared/types/upload';
import type { ContentMatcher } from '../types';

export class TextPatternMatcher implements ContentMatcher {
  id = 'text-pattern-matcher';
  name = 'Text Pattern Matcher';
  enabled = true;

  private patterns: UploadPattern[];

  constructor(patterns: UploadPattern[]) {
    this.patterns = patterns;
  }

  updatePatterns(patterns: UploadPattern[]): void {
    this.patterns = patterns;
  }

  analyze(content: string, _filename: string): ContentMatch[] {
    const matches: ContentMatch[] = [];
    const contentLower = content.toLowerCase();

    for (const pattern of this.patterns) {
      if (!pattern.enabled) continue;

      const patternLower = pattern.pattern.toLowerCase();
      if (contentLower.includes(patternLower)) {
        const index = contentLower.indexOf(patternLower);
        const start = Math.max(0, index - 10);
        const end = Math.min(content.length, index + pattern.pattern.length + 10);
        const matchedContent = content.substring(start, end);

        matches.push({
          matcherId: this.id,
          matcherName: this.name,
          severity: pattern.severity,
          description: pattern.description,
          matchedContent: matchedContent.length > 50
            ? matchedContent.substring(0, 50) + '...'
            : matchedContent,
        });
      }
    }

    return matches;
  }
}
