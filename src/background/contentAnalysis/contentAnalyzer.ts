import type { AnalysisResult, UploadPattern } from '@/shared/types/upload';
import type { ContentMatcher } from './types';
import { TextPatternMatcher } from './matchers/textPatternMatcher';

export class ContentAnalyzer {
  private matchers: ContentMatcher[] = [];
  private textPatternMatcher: TextPatternMatcher;

  constructor(patterns: UploadPattern[]) {
    this.textPatternMatcher = new TextPatternMatcher(patterns);
    this.matchers.push(this.textPatternMatcher);
  }

  updatePatterns(patterns: UploadPattern[]): void {
    this.textPatternMatcher.updatePatterns(patterns);
  }

  registerMatcher(matcher: ContentMatcher): void {
    this.matchers.push(matcher);
  }

  analyzeSync(content: string, filename: string): AnalysisResult {
    const allMatches = [];

    for (const matcher of this.matchers) {
      if (!matcher.enabled) continue;

      const matches = matcher.analyze(content, filename);
      allMatches.push(...matches);
    }

    return {
      blocked: allMatches.length > 0,
      matches: allMatches,
    };
  }
}
