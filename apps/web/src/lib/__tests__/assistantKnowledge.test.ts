import { describe, expect, it } from 'vitest';
import { KNOWLEDGE, defaultSuggestions, findAnswer, OUT_OF_SCOPE_REPLY } from '../assistant/knowledge';
import { WORKSPACE_TEMPLATE_SQL } from '../workspaceTemplate';

/**
 * Regression guard for the whole-app knowledge base: every common question must
 * land on the right topic, and unrelated questions must stay refused.
 */
const CASES: Array<[query: string, topicId: string]> = [
  // App tour / navigation
  ['what can the app do', 'app-tour'],
  ['what does each screen do', 'app-tour'],
  ['where do i find publishing', 'app-tour'],
  ['how does the clipping workflow work', 'app-tour'],

  // AI keys and Supabase keys
  ['how to configure api key', 'ai-provider-keys'],
  ['where do i paste my openai key', 'ai-provider-keys'],
  ['add my anthropic api key', 'ai-provider-keys'],
  ['clipping engine api key', 'ai-provider-keys'],
  ['where is the supabase anon key', 'get-api-credentials'],
  ['where do i find the project url', 'get-api-credentials'],

  // Social accounts
  ['connect youtube', 'connect-youtube'],
  ['youtube shorts not uploading', 'connect-youtube'],
  ['connect tiktok', 'connect-tiktok'],
  ['connect instagram reels', 'connect-instagram-facebook'],
  ['facebook reels connection failed', 'connect-instagram-facebook'],

  // Pipeline
  ['clip failed to publish', 'publishing-errors'],
  ['publishing stuck', 'publishing-errors'],
  ['where are my clips', 'clips-and-captions'],
  ['edit caption before publishing', 'clips-and-captions'],
  ['add a video source', 'sources-discovery'],
  ['how does gaming mode work', 'sources-discovery'],
  ['jobs stuck in pending', 'processing-stuck'],
  ['worker offline', 'processing-stuck'],
  ['why is analytics empty', 'analytics-scores'],
  ['auto publish quality threshold', 'ai-intelligence'],

  // Account, notifications, workspace, updates, admin
  ['switch account', 'account-and-sessions'],
  ['can i recover a guest account', 'account-and-sessions'],
  ['link my guest account to google', 'account-and-sessions'],
  ['bind guest account to github', 'account-and-sessions'],
  ['turn off notifications', 'notifications'],
  ['connect my own database', 'workspace-data-plane'],
  ['how do i update the app', 'app-updates'],
  ['promote someone to admin', 'admin-roles'],
  ['who can see my data', 'security-privacy'],

  // Existing setup topics still work
  ['forgot password', 'password-reset'],
  ['deploy the worker', 'worker-deploy'],
  ['apk build failed', 'apk-build-failures'],
];

describe('setup assistant whole-app knowledge', () => {
  it.each(CASES)('routes "%s" to %s', (query, topicId) => {
    expect(findAnswer(query).answer?.id).toBe(topicId);
  });

  it('refuses questions outside the app', () => {
    expect(findAnswer('who won the football match yesterday').answer).toBeNull();
    expect(findAnswer('write me a poem about the sea').answer).toBeNull();
    expect(OUT_OF_SCOPE_REPLY).toContain('CLIPVERSE');
  });

  it('suggests the app tour and AI keys by default', () => {
    const ids = defaultSuggestions().map(topic => topic.id);
    expect(ids[0]).toBe('app-tour');
    expect(ids).toContain('ai-provider-keys');
    expect(ids).toContain('get-api-credentials');
  });

  it('keeps every assistant link short enough for an Android intent', () => {
    for (const topic of KNOWLEDGE) {
      for (const link of topic.links ?? []) {
        expect(link.url.length, `${topic.id}: ${link.label}`).toBeLessThan(600);
        expect(link.url).not.toContain('content=');
      }
    }
  });

  it('offers the template SQL as a copy action instead of a giant URL', () => {
    const topic = KNOWLEDGE.find(item => item.id === 'create-supabase-project');
    expect(topic?.copy?.label).toBe('Copy template SQL');
    expect(topic?.copy?.value).toBe(WORKSPACE_TEMPLATE_SQL);
    expect(topic?.copy?.value.length).toBeGreaterThan(1000);
  });
});
