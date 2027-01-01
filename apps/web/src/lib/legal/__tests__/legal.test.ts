import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  LEGAL_CONFIG,
  LEGAL_DOCUMENTS,
  LEGAL_DOC_TYPES,
  consentMethodLabel,
  formatUtcTimestamp,
  type LegalDocType,
  type LegalOperatorConfig,
} from '../config';
import { buildPrivacyPolicy, buildTermsAndConditions, getLegalDocument } from '../documents';
import {
  clearPendingLegalAcceptance,
  currentLegalVersions,
  defaultGateMethod,
  isLegalAccepted,
  latestAcceptedFor,
  missingLegalDocs,
  pendingLegalUpdates,
  readPendingLegalAcceptance,
  setPendingLegalAcceptance,
  type LegalConsentRecord,
} from '../consent';

function accepted(
  type: LegalDocType,
  version: string,
  overrides: Partial<LegalConsentRecord> = {}
): LegalConsentRecord {
  return {
    id: `${type}-${version}`,
    user_id: 'user-1',
    doc_type: type,
    doc_version: version,
    status: 'accepted',
    method: 'onboarding_gate',
    accepted_at: '2026-12-30T10:00:00.000Z',
    ...overrides,
  };
}

function fullAcceptance(): LegalConsentRecord[] {
  return LEGAL_DOC_TYPES.map(type => accepted(type, LEGAL_DOCUMENTS[type].version));
}

function makeStorage() {
  const map = new Map<string, string>();
  return {
    getItem: (key: string) => map.get(key) ?? null,
    setItem: (key: string, value: string) => {
      map.set(key, value);
    },
    removeItem: (key: string) => {
      map.delete(key);
    },
    clear: () => map.clear(),
    key: (index: number) => Array.from(map.keys())[index] ?? null,
    get length() {
      return map.size;
    },
    _map: map,
  };
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('legal document configuration', () => {
  it('defines both current documents with versions and effective dates', () => {
    expect(LEGAL_DOC_TYPES).toEqual(['privacy_policy', 'terms_conditions']);
    for (const type of LEGAL_DOC_TYPES) {
      const meta = LEGAL_DOCUMENTS[type];
      expect(meta.title).toContain('CLIPVERSE');
      expect(meta.version).toMatch(/^\d+\.\d+$/);
      expect(Number.isNaN(Date.parse(`${meta.effectiveDate}T00:00:00Z`))).toBe(false);
      expect(meta.summary.length).toBeGreaterThan(40);
      expect(meta.changeSummary.length).toBeGreaterThan(0);
      expect(meta.changeSummary.every(line => line.trim().length > 0)).toBe(true);
      // When bumping a version, replace the initial changelog with what changed.
      if (meta.version !== '1.0') {
        expect(meta.changeSummary.some(line => /^Initial /i.test(line))).toBe(false);
      }
    }
  });

  it('keeps the frontend versions aligned with migration 0011', () => {
    const migrationPath = fileURLToPath(
      new URL('../../../../../../supabase/migrations/0011_legal_compliance.sql', import.meta.url)
    );
    const sql = readFileSync(migrationPath, 'utf8');
    expect(sql).toContain('CREATE TABLE IF NOT EXISTS public.legal_documents');
    expect(sql).toContain('CREATE TABLE IF NOT EXISTS public.user_legal_consents');
    expect(sql).toContain("'privacy_policy'");
    expect(sql).toContain("'terms_conditions'");
    expect(sql).toContain(LEGAL_DOCUMENTS.privacy_policy.version);
    expect(sql).toContain(LEGAL_DOCUMENTS.terms_conditions.version);
    expect(sql).toContain('ENABLE ROW LEVEL SECURITY');
    // Append-only for users: no update/delete policies on consent rows.
    expect(sql).not.toContain('user_legal_consents FOR UPDATE');
    expect(sql).not.toContain('user_legal_consents FOR DELETE');
  });

  it('uses configurable operator details and known fallback contact only', () => {
    expect(LEGAL_CONFIG.productName).toBe('CLIPVERSE');
    expect(LEGAL_CONFIG.supportEmail).toBe('support.clipverse@gmail.com');
    expect(LEGAL_CONFIG.grievanceEmail).toBe(LEGAL_CONFIG.supportEmail);
    expect(LEGAL_CONFIG.operatorAddress).toContain('Not published yet');

    const custom: LegalOperatorConfig = {
      productName: 'CLIPVERSE',
      operatorName: 'Example Operator LLP',
      operatorAddress: '1 Example Road, Bengaluru 560001',
      jurisdiction: 'India',
      supportEmail: 'privacy@example.test',
      grievanceOfficer: 'Example Grievance Officer',
      grievanceEmail: 'grievance@example.test',
      appOrigin: 'https://example.test',
    };
    const privacy = buildPrivacyPolicy(custom);
    const terms = buildTermsAndConditions(custom);
    const allText = [...privacy.sections, ...terms.sections]
      .flatMap(section => [section.heading, ...(section.paragraphs ?? []), ...(section.bullets ?? [])])
      .join('\n');

    expect(allText).toContain('Example Operator LLP');
    expect(allText).toContain('1 Example Road, Bengaluru 560001');
    expect(allText).toContain('privacy@example.test');
    expect(allText).toContain('grievance@example.test');
    expect(allText).toContain('Example Grievance Officer');
    expect(allText).not.toContain('support.clipverse@gmail.com');
  });

  it('covers the actual data flows and India legal references without claiming certification', () => {
    const privacy = getLegalDocument('privacy_policy');
    const terms = getLegalDocument('terms_conditions');
    const privacyText = JSON.stringify(privacy);
    const termsText = JSON.stringify(terms);

    for (const required of [
      'Digital Personal Data Protection Act, 2023',
      'Information Technology Act, 2000',
      'Consumer Protection Act, 2019',
      'Supabase',
      'Vercel',
      'OpenAI',
      'Whisper',
      'GPT-4o-mini',
      'GitHub',
      'Google Fonts',
      'Firebase Cloud Messaging',
      'clipverse-media',
      'clip_retention_days',
      'Request My Data',
      'Delete My Account',
    ]) {
      expect(privacyText).toContain(required);
    }

    expect(privacyText).not.toContain('SOC 2 certified');
    expect(privacyText).toContain('not a claim of certification');
    expect(termsText).toContain('Acceptable use');
    expect(termsText).toContain('AI outputs');
    expect(termsText).toContain('Consumer Protection Act, 2019');
    expect(terms.sections.length).toBeGreaterThanOrEqual(14);
    expect(privacy.sections.length).toBeGreaterThanOrEqual(12);
  });

  it('formats consent methods and UTC timestamps', () => {
    expect(consentMethodLabel('signup_checkbox')).toBe('Sign-up checkbox');
    expect(consentMethodLabel('onboarding_gate')).toBe('Onboarding acceptance');
    expect(consentMethodLabel('reacceptance_gate')).toBe('Updated version acceptance');
    expect(consentMethodLabel('custom')).toBe('custom');
    expect(formatUtcTimestamp(null)).toBe('—');
    expect(formatUtcTimestamp('not-a-date')).toBe('—');
    const formatted = formatUtcTimestamp('2026-12-30T10:05:00.000Z');
    expect(formatted).toContain('UTC');
    expect(formatted).toContain('2026');
  });
});

describe('legal consent status helpers', () => {
  it('requires both current versions to be accepted', () => {
    expect(isLegalAccepted([])).toBe(false);
    expect(missingLegalDocs([])).toEqual(['privacy_policy', 'terms_conditions']);

    const onlyPrivacy = [accepted('privacy_policy', LEGAL_DOCUMENTS.privacy_policy.version)];
    expect(isLegalAccepted(onlyPrivacy)).toBe(false);
    expect(missingLegalDocs(onlyPrivacy)).toEqual(['terms_conditions']);

    expect(isLegalAccepted(fullAcceptance())).toBe(true);
    expect(missingLegalDocs(fullAcceptance())).toEqual([]);
  });

  it('treats an older accepted version as missing after a version bump', () => {
    const oldRows = [
      accepted('privacy_policy', '0.9'),
      accepted('terms_conditions', LEGAL_DOCUMENTS.terms_conditions.version),
    ];
    expect(isLegalAccepted(oldRows)).toBe(false);
    expect(missingLegalDocs(oldRows)).toEqual(['privacy_policy']);
    expect(defaultGateMethod(oldRows)).toBe('reacceptance_gate');
    expect(defaultGateMethod([])).toBe('onboarding_gate');
  });

  it('lists pending legal updates with previous versions for the update popup', () => {
    expect(pendingLegalUpdates([])).toEqual(
      LEGAL_DOC_TYPES.map(type => ({
        type,
        currentVersion: LEGAL_DOCUMENTS[type].version,
        previousVersion: null,
        isNew: true,
      }))
    );
    expect(pendingLegalUpdates(fullAcceptance())).toEqual([]);

    const privacyOnlyChanged = [
      accepted('privacy_policy', '0.9'),
      accepted('terms_conditions', LEGAL_DOCUMENTS.terms_conditions.version),
    ];
    expect(pendingLegalUpdates(privacyOnlyChanged)).toEqual([
      {
        type: 'privacy_policy',
        currentVersion: LEGAL_DOCUMENTS.privacy_policy.version,
        previousVersion: '0.9',
        isNew: false,
      },
    ]);

    const bothChanged = [
      accepted('privacy_policy', '0.9'),
      accepted('terms_conditions', '0.8'),
    ];
    expect(pendingLegalUpdates(bothChanged)).toEqual([
      {
        type: 'privacy_policy',
        currentVersion: LEGAL_DOCUMENTS.privacy_policy.version,
        previousVersion: '0.9',
        isNew: false,
      },
      {
        type: 'terms_conditions',
        currentVersion: LEGAL_DOCUMENTS.terms_conditions.version,
        previousVersion: '0.8',
        isNew: false,
      },
    ]);

    const oneNewDoc = [accepted('privacy_policy', LEGAL_DOCUMENTS.privacy_policy.version)];
    expect(pendingLegalUpdates(oneNewDoc)).toEqual([
      {
        type: 'terms_conditions',
        currentVersion: LEGAL_DOCUMENTS.terms_conditions.version,
        previousVersion: null,
        isNew: true,
      },
    ]);
  });

  it('ignores non-accepted rows and finds the newest acceptance', () => {
    const rows: LegalConsentRecord[] = [
      accepted('privacy_policy', '1.0', {
        status: 'accepted',
        accepted_at: '2026-01-01T00:00:00.000Z',
      }),
      accepted('privacy_policy', LEGAL_DOCUMENTS.privacy_policy.version, {
        accepted_at: '2026-12-30T12:00:00.000Z',
        method: 'reacceptance_gate',
      }),
    ];
    expect(latestAcceptedFor(rows, 'privacy_policy')?.accepted_at).toBe(
      '2026-12-30T12:00:00.000Z'
    );
    expect(latestAcceptedFor(rows, 'terms_conditions')).toBeNull();
  });
});

describe('pending signup acceptance marker', () => {
  it('stores, reads and clears a short-lived marker bound to current versions', () => {
    const storage = makeStorage();
    vi.stubGlobal('window', { localStorage: storage });

    expect(readPendingLegalAcceptance()).toBeNull();
    setPendingLegalAcceptance('signup_checkbox', 'New.User@Example.com');
    const pending = readPendingLegalAcceptance('new.user@example.com');
    expect(pending?.method).toBe('signup_checkbox');
    expect(pending?.versions).toEqual(currentLegalVersions());
    expect(pending?.email).toBe('new.user@example.com');

    // Must not auto-apply a signup checkbox to a different account on the same device.
    expect(readPendingLegalAcceptance('someone.else@example.com')).toBeNull();
    expect(readPendingLegalAcceptance()).not.toBeNull();

    clearPendingLegalAcceptance();
    expect(readPendingLegalAcceptance()).toBeNull();
  });

  it('rejects expired or version-mismatched markers', () => {
    const storage = makeStorage();
    vi.stubGlobal('window', { localStorage: storage });
    const key = 'cv_pending_legal_acceptance';

    storage.setItem(
      key,
      JSON.stringify({
        method: 'signup_checkbox',
        versions: currentLegalVersions(),
        createdAt: Date.now() - 16 * 60 * 1000,
      })
    );
    expect(readPendingLegalAcceptance()).toBeNull();

    storage.setItem(
      key,
      JSON.stringify({
        method: 'signup_checkbox',
        versions: { privacy_policy: '0.0', terms_conditions: '0.0' },
        createdAt: Date.now(),
      })
    );
    expect(readPendingLegalAcceptance()).toBeNull();
  });

  it('is safe when browser storage is unavailable', () => {
    vi.stubGlobal('window', undefined);
    expect(() => setPendingLegalAcceptance('signup_checkbox')).not.toThrow();
    expect(readPendingLegalAcceptance()).toBeNull();
    expect(() => clearPendingLegalAcceptance()).not.toThrow();
  });
});
