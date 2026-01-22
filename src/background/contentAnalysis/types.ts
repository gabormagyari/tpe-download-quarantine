import type { ContentMatch } from '@/shared/types/upload';

export interface ContentMatcher {
  id: string;
  name: string;
  enabled: boolean;
  analyze(content: string, filename: string): ContentMatch[];
}
