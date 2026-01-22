export { ContentAnalyzer } from './contentAnalyzer';
export { TextPatternMatcher } from './matchers/textPatternMatcher';
export type { ContentMatcher } from './types';

import type { UploadPattern } from '@/shared/types/upload';
import { ContentAnalyzer } from './contentAnalyzer';

export function createContentAnalyzer(patterns: UploadPattern[]): ContentAnalyzer {
  return new ContentAnalyzer(patterns);
}
