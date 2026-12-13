import { describe, expect, it } from 'vitest';
import { defaultSuggestions, findAnswer, OUT_OF_SCOPE_REPLY } from '../assistant/knowledge';

describe('setup assistant AI key routing', () => {
  it('answers "how to configure api key" with AI provider keys', () => {
    expect(findAnswer('how to configure api key').answer?.id).toBe('ai-provider-keys');
    expect(findAnswer('where do i paste my openai key').answer?.id).toBe('ai-provider-keys');
    expect(findAnswer('add my anthropic api key').answer?.id).toBe('ai-provider-keys');
    expect(findAnswer('clipping engine api key').answer?.id).toBe('ai-provider-keys');
  });

  it('keeps Supabase key questions on the Supabase topic', () => {
    expect(findAnswer('where is the supabase anon key').answer?.id).toBe('get-api-credentials');
    expect(findAnswer('supabase api key').answer?.id).toBe('get-api-credentials');
    expect(findAnswer('where do i find the project url').answer?.id).toBe('get-api-credentials');
  });

  it('still refuses questions outside the setup scope', () => {
    const match = findAnswer('who won the football match yesterday');
    expect(match.answer).toBeNull();
    expect(OUT_OF_SCOPE_REPLY).toContain('setup and troubleshooting');
  });

  it('offers the AI key topic as a default suggestion', () => {
    expect(defaultSuggestions().map(topic => topic.id)).toContain('ai-provider-keys');
  });
});
