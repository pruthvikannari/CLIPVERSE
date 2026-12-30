import {
  LEGAL_CONFIG,
  LEGAL_DOCUMENTS,
  type LegalDocType,
  type LegalDocumentMeta,
  type LegalOperatorConfig,
} from './config';

export interface LegalSection {
  id: string;
  heading: string;
  paragraphs?: string[];
  bullets?: string[];
}

export interface LegalDocument extends LegalDocumentMeta {
  operator: LegalOperatorConfig;
  sections: LegalSection[];
}

function effectiveDateLabel(isoDate: string): string {
  const date = new Date(`${isoDate}T00:00:00Z`);
  if (Number.isNaN(date.getTime())) return isoDate;
  return new Intl.DateTimeFormat('en-GB', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(date);
}

export function getEffectiveDateLabel(type: LegalDocType): string {
  return effectiveDateLabel(LEGAL_DOCUMENTS[type].effectiveDate);
}

export function buildPrivacyPolicy(config: LegalOperatorConfig): LegalDocument {
  const meta = LEGAL_DOCUMENTS.privacy_policy;
  return {
    ...meta,
    operator: config,
    sections: [
      {
        id: 'who-we-are',
        heading: '1. Who we are and what this policy covers',
        paragraphs: [
          `${config.productName} is an open-source web and Android application for AI-assisted short-form video clipping, scheduling, publishing and analytics (the "Service"). This Privacy Policy explains how personal data is handled when you use the Service, the public legal pages, the Android app, the cloud worker and optional integrations you configure.`,
          `For the central ${config.productName} deployment, the operator responsible for the processing described here is ${config.operatorName} ("we", "us", "our"). Operator address: ${config.operatorAddress}. Privacy contact: ${config.supportEmail}. Grievance contact: ${config.grievanceOfficer}, ${config.grievanceEmail}.`,
          `We have written this policy to align with the Digital Personal Data Protection Act, 2023 and rules notified thereunder in India, the Information Technology Act, 2000 (including applicable intermediary rules), and the Consumer Protection Act, 2019. This policy describes our current practices; it is not a claim of certification, legal advice, or a guarantee that every legal requirement applies identically in every jurisdiction.`,
        ],
      },
      {
        id: 'data-we-collect',
        heading: '2. Personal data we collect',
        paragraphs: [
          'We only process the data needed to run the Service and the features you choose to use. The categories below describe what the current codebase and configured services actually handle.',
        ],
        bullets: [
          'Account and authentication data: email address (or a generated guest address), display name, first and last name, age (must be greater than 12), gender if you provide it during onboarding, avatar URL from Google/GitHub if you sign in with them, your authentication provider and provider account identifier, and guest session status. Passwords are handled by Supabase Auth as hashes; we never receive your plaintext password.',
          'Workspace and content data: video source names and URLs, discovery settings, discovered video titles/URLs, processing job source URLs, titles, modes, status and logs, generated clip titles, descriptions, captions/SRT data, hook/virality/performance scores, storage paths and signed URLs, thumbnails, duration and file-size metadata.',
          'Publishing and analytics data: connected social platform account names, account IDs, granted permission scopes, access/refresh tokens (encrypted at rest), publishing job captions, hashtags, scheduled/published timestamps, platform post IDs, errors and retry counts, and analytics snapshots such as views, likes, comments, shares and watch time returned by connected platforms.',
          'Settings and preferences: notification preferences, auto-publish and quality threshold settings, automation schedules stored on your device, shake-to-report sensitivity, app update-check preferences, and in-app update dismissal state.',
          'Credentials and workspace connection data: OAuth client IDs/secrets and AI/worker credentials saved through the Connections screen in the backend credential vault (encrypted at rest when configured), plus your optional workspace Supabase project URL, anon/publishable key, encrypted workspace sign-in credentials, workspace auth email and linked workspace user ID.',
          'Support and problem reports: your name, optional email, report category/request type, summary and description, optional expected/actual behaviour and reproduction steps, an optional screenshot, app version, device platform, browser user-agent/OS string, current screen, diagnostics JSON, ticket ID and status. Administrators can read reports submitted through the app.',
          'Legal consent records: your user ID, the document type and version accepted, acceptance status, the method of acceptance, and the UTC timestamp of acceptance.',
          'Technical and security data: Supabase, Vercel and other processors may generate server logs containing IP address, request metadata, timestamps, browser/device details and error information for security, reliability and abuse prevention. Authentication email rate limiting stores a SHA-256 hash of the recipient email address, a counter and timestamps for a rolling 24-hour window — not the raw email in that rate-limit table.',
          'Local device storage: Supabase session tokens, local Supabase/workspace connection settings, pending legal-acceptance marker, account-switch flag, platform schedules, shake-setting preferences and update-check state are kept in your browser/WebView local storage. We do not set advertising cookies or run a first-party behavioural analytics or crash-reporting SDK in the app.',
        ],
      },
      {
        id: 'how-we-use',
        heading: '3. How we use personal data',
        bullets: [
          'Provide the Service: create and authenticate your account, onboard your profile, store your sources/jobs/clips, run clipping and rendering jobs, schedule and publish content to accounts you connect, and display analytics.',
          'Process legal acceptances: show you the current Terms & Conditions and Privacy Policy, record which versions you accepted and when, and ask you to re-accept when they change.',
          'Operate support and privacy rights: investigate problem reports, respond to privacy or data-rights requests, export your data and delete your account when you ask.',
          'Keep the Service secure and reliable: enforce row-level security and admin controls, prevent abuse, apply free-plan storage quotas and retention sweeps, debug failures and maintain audit logs.',
          'Send notifications you enable: create in-app notifications and, if push is configured and enabled in your settings, deliver push notifications through Firebase Cloud Messaging using stored device tokens.',
          'Check for app updates: when enabled, the app requests public release metadata from GitHub to tell you if a newer build is available.',
          'Comply with law: respond to lawful requests and enforce our Terms & Conditions.',
        ],
        paragraphs: [
          'Depending on where you live, we rely on your consent (for example for optional notifications or when you accept these documents), performance of our agreement with you (to provide the Service you request), our legitimate interests in operating and securing the Service, and legal obligations. You can withdraw optional choices at any time through Settings or by contacting us.',
        ],
      },
      {
        id: 'third-parties',
        heading: '4. Processors, integrations and third-party sharing',
        paragraphs: [
          'We do not sell your personal data, and we do not use it for third-party targeted advertising. Data is shared with service providers and integrations only as needed to run the Service, or when you direct us to connect them.',
        ],
        bullets: [
          'Supabase: authentication, Postgres database, Row Level Security, storage buckets and Edge Functions for the central project (and, if you link one, your own Supabase workspace project, which you control).',
          'Vercel: static frontend hosting and delivery for the web app.',
          'Google and GitHub OAuth: if you choose those sign-in buttons, the provider authenticates you and shares basic profile details (such as email, name and avatar) configured for the OAuth app.',
          'OpenAI: the cloud worker uses OpenAI Whisper for transcription and GPT-4o-mini for highlight detection and scoring when an OpenAI API key is configured; audio, transcript text and related prompts are sent to OpenAI to produce results.',
          'Other optional AI and transcription providers: the app exposes fields or references for Google Gemini, Groq, Hugging Face, OpenRouter, Anthropic and Deepgram API keys for current or future integrations. If you or an administrator save such credentials, they are stored in the backend credential vault and sent to the relevant provider only when that integration is tested or used.',
          'Social publishing platforms: when you connect YouTube Shorts, TikTok, Instagram Reels or Facebook Reels, the platform receives the authorization request and, when you publish, the clip media and caption data needed to post. The worker also calls platform APIs to read stats for connected posts.',
          'Firebase Cloud Messaging (FCM): if the operator configures a legacy FCM server key and you have a registered Android device token and push enabled, notifications are sent through FCM.',
          'Worker hosting: the video-processing worker runs in an environment configured by the operator or by you (for example a VPS or cloud container). It downloads the source URL you submit, creates temporary files during rendering and deletes its working directory after processing.',
          'GitHub: the app checks the public GitHub Releases API for updates, and by default links to the public `user_workspace_template.sql` file in the CLIPVERSE repository when you open the database template.',
          'Google Fonts: the web app loads font files from Google Fonts (`fonts.googleapis.com` / `fonts.gstatic.com`), which receives the network request metadata needed to deliver them.',
          'Professional advisers, authorities and successors: we may disclose data if required by law, to protect rights and safety, or as part of a genuine reorganisation or transfer of the deployment, subject to applicable safeguards.',
        ],
      },
      {
        id: 'workspace-and-user-projects',
        heading: '5. Your own workspace database and admin-controlled keys',
        paragraphs: [
          'CLIPVERSE lets you link your own Supabase project ("workspace database"). In that mode, your workspace rows are stored in your Supabase project under its own terms and access controls. CLIPVERSE keeps connection metadata and encrypted credentials in the central project so it can restore your workspace session on another device. Deleting your CLIPVERSE account does not delete a separate Supabase project you own or created; you must manage and delete that project in your own Supabase dashboard.',
          'API keys and OAuth client credentials saved through Connections are shared platform configuration for the deployment, not personal profile data. Removing a key stops features that rely on it. Do not enter another person\'s credentials or sensitive personal data into free-text fields, source titles, captions or support reports.',
        ],
      },
      {
        id: 'retention',
        heading: '6. How long data is kept and how deletion works',
        bullets: [
          'Account data is kept while your account is active. You can delete your account in Settings → Legal & Privacy → Delete My Account.',
          'Self-service deletion removes your central authentication account and cascades deletion of your profile, settings, device push tokens, video sources, discovered videos, processing jobs, clips metadata, social accounts and encrypted tokens, publishing jobs, analytics, notifications, workspace connections, workspace credential vault rows, legal consent rows and your problem reports. It also removes clip, thumbnail and report-screenshot objects stored under your user folder in the `clipverse-media` storage bucket where possible.',
          'Some records may remain after deletion where necessary for security, backup integrity or legal obligations: Supabase/Vercel infrastructure and security logs, provider backups until their rotation cycle, and a minimal de-identified audit-log entry (for example that a self-service deletion occurred, retaining no email address) for up to 90 days under the configured housekeeping policy. Published posts and copies already delivered to third-party platforms are controlled by those platforms and must be deleted there.',
          'Worker temporary files are removed when a job finishes or fails; the worker working directory is deleted in a cleanup step. Clip media in Supabase Storage is swept according to the deployment setting `clip_retention_days` (default 7 days); the clip metadata row is kept for analytics with a media-purged timestamp.',
          'In-app notifications are swept after 30 days and audit logs after 90 days by the worker housekeeping task. Authentication email rate-limit records use a rolling 24-hour window. Local device preferences remain on your device until you clear them or uninstall/clear app storage.',
          'If deletion is only partial because a provider or storage cleanup fails, the app reports the failure instead of pretending deletion succeeded. Contact us if you need help completing a request.',
        ],
      },
      {
        id: 'security',
        heading: '7. Security',
        paragraphs: [
          'We use Supabase Auth for authentication, Row Level Security policies to isolate user rows, admin-only controls with audit logging, private storage buckets served through time-limited signed URLs, and server-side Edge Functions for privileged operations. Password hashes and OAuth/API secrets are not shipped in the frontend bundle. Credentials stored in the backend vault are encrypted with AES-256-GCM derived from a server-side encryption key that is not exposed to the web app.',
          'No method of transmission or storage is completely secure. You are responsible for keeping your device, Google/GitHub account, Supabase project and API keys secure, and for using strong unique passwords. If you believe you found a vulnerability or a data incident, report it to ' + config.supportEmail + ' promptly.',
        ],
      },
      {
        id: 'your-rights',
        heading: '8. Your rights and choices',
        paragraphs: [
          `Subject to applicable law, including the Digital Personal Data Protection Act, 2023 where it applies, you may have the right to access a summary of personal data and processing activities, request correction or completion, request erasure, withdraw consent, nominate a person to exercise rights on your behalf in case of death or incapacity, and seek grievance redressal. Consumer law rights are not excluded by this policy.`,
        ],
        bullets: [
          'Access / portability: use Settings → Legal & Privacy → Request My Data to generate and download a JSON export of your central account data. The export excludes secrets such as encrypted tokens and passwords.',
          'Correction: update profile fields during onboarding or contact us to correct account details; you can also edit notification/automation/privacy preferences in the app.',
          'Erasure: use Settings → Legal & Privacy → Delete My Account. See section 6 for what is deleted and what may be retained.',
          'Withdraw optional consent: turn off notifiable preferences (for example push notifications or automatic update checks) in Settings → Legal & Privacy → Manage Privacy Preferences, remove API keys/social accounts in Connections/Social Accounts, or delete your account.',
          'Grievance redressal: contact ' + config.grievanceOfficer + ' at ' + config.grievanceEmail + '. We aim to acknowledge and resolve grievances within 30 days or sooner where applicable law requires. If unresolved, you may contact the Data Protection Board of India or another competent authority where the law provides for it.',
          'Nomination and other requests: contact ' + config.supportEmail + ' with enough information for us to verify your account and request.',
        ],
      },
      {
        id: 'children',
        heading: '9. Children and age requirements',
        paragraphs: [
          'The Service is not directed to children under 13, and onboarding requires users to be older than 12. If you are under 18, you may use the Service only with the involvement and verifiable consent of a parent or legal guardian as required by applicable law, and you should not provide sensitive personal data. We do not knowingly allow children under 13 to create an account; if we learn that a child under 13 has provided personal data, we will delete the account and data. Contact ' + config.supportEmail + ' if you believe a child has created an account.',
          'Note for operators: the current onboarding age gate is 13+. Under India\'s Digital Personal Data Protection Act, 2023, a child is generally defined as a person under 18 and processing children\'s data may require verifiable parental consent and restrictions on tracking/behavioural advertising. Before a commercial launch, review whether to raise the minimum age or add a verifiable parental-consent flow.',
        ],
      },
      {
        id: 'automated-ai',
        heading: '10. AI processing and automated outputs',
        paragraphs: [
          'CLIPVERSE uses AI and media-processing services to transcribe audio, identify candidate highlights, score clips, generate captions and assist with editing. These outputs are probabilistic and may be inaccurate, incomplete or unsuitable for your purpose. We do not make decisions that produce legal or similarly significant effects about you solely by automated means, and we do not use your media to train our own models. When you submit a source video or connect a platform, ensure you have the rights needed to send that content to the configured processors.',
        ],
      },
      {
        id: 'international-transfers',
        heading: '11. International transfers',
        paragraphs: [
          'Supabase, Vercel, Google, GitHub, OpenAI and other listed providers may process data in countries other than your own, including outside India. Where required, we rely on the providers\' contractual and security safeguards and applicable legal transfer mechanisms. Because deployment locations and providers depend on how the operator or self-hoster configures CLIPVERSE, check your deployment\'s Supabase/Vercel/worker regions if you need location-specific details.',
        ],
      },
      {
        id: 'changes',
        heading: '12. Changes to this policy',
        paragraphs: [
          'We may update this Privacy Policy to reflect changes in the Service, law or providers. Each version has a version number and effective date displayed on this page and in Settings → Legal & Privacy. Material changes require you to review and accept the new version before continuing to use the app; the consent record stores the version you accepted. Previous versions can be requested from ' + config.supportEmail + '.',
        ],
      },
      {
        id: 'contact',
        heading: '13. Contact us',
        bullets: [
          'Operator: ' + config.operatorName,
          'Address: ' + config.operatorAddress,
          'General and privacy support: ' + config.supportEmail,
          'Grievance Officer: ' + config.grievanceOfficer + ' — ' + config.grievanceEmail,
          'Jurisdiction context: ' + config.jurisdiction,
        ],
      },
    ],
  };
}

export function buildTermsAndConditions(config: LegalOperatorConfig): LegalDocument {
  const meta = LEGAL_DOCUMENTS.terms_conditions;
  return {
    ...meta,
    operator: config,
    sections: [
      {
        id: 'acceptance',
        heading: '1. Acceptance of these Terms',
        paragraphs: [
          `These Terms & Conditions ("Terms") govern your access to and use of ${config.productName} (the "Service"), including the web app, Android app, public legal pages, cloud worker and optional integrations. By creating an account, using a guest session, or continuing to use the Service, you agree to these Terms and the Privacy Policy. If you do not agree, do not use the Service.`,
          `The Service is operated for the central deployment by ${config.operatorName} ("we", "us", "our"). Contact: ${config.supportEmail}. Grievance Officer: ${config.grievanceOfficer}, ${config.grievanceEmail}. Address: ${config.operatorAddress}.`,
        ],
      },
      {
        id: 'eligibility',
        heading: '2. Eligibility and accounts',
        bullets: [
          'You must be at least 13 years old; onboarding enforces an age greater than 12. If you are under 18, you may use the Service only with the involvement and verifiable consent of a parent or legal guardian as required by applicable law.',
          'Provide accurate profile information and keep your login credentials, device and connected API keys secure. You are responsible for activity under your account.',
          'Guest accounts are device-bound and cannot be recovered after sign-out unless you link Google or GitHub first. Do not share your account in a way that misleads others about who is acting.',
          'Tell us promptly at ' + config.supportEmail + ' if you believe your account or credentials were compromised.',
        ],
      },
      {
        id: 'service',
        heading: '3. The Service, free plan and changes',
        paragraphs: [
          'CLIPVERSE helps you obtain or accept public video URLs, process them with FFmpeg and configured AI services, generate vertical clips and captions, and optionally publish to connected social accounts. The software is open source under the MIT License (see LICENSE in the repository); these Terms govern use of the hosted/managed Service and do not restrict rights granted by the open-source license for the code itself.',
          'The Service is offered on a free-plan-first basis with infrastructure limits such as file-size caps, per-user and global storage quotas, retention sweeps and worker availability. We do not guarantee uptime, processing time, viral performance, platform API availability, or that clips, captions, analytics or scheduled posts will be error-free or uninterrupted. Features may be added, changed, limited or removed, and we may suspend processing to protect infrastructure or comply with law.',
        ],
      },
      {
        id: 'acceptable-use',
        heading: '4. Acceptable use',
        paragraphs: ['You must follow applicable law and the rules of every platform and provider you connect. You agree not to:'],
        bullets: [
          'Upload, download, clip, transform or publish content you do not own or have permission to use, or that infringes copyright, trademark, privacy, publicity or other rights.',
          'Create or distribute illegal, harmful, abusive, harassing, hateful, sexually exploitative, violent, misleading or malicious content, including child sexual abuse material or content that violates platform policies.',
          'Bypass DRM, paywalls, authentication, access controls, rate limits or platform protections, or use private/non-public URLs without authorization.',
          'Spam, manipulate engagement, run automated inauthentic activity, scrape platforms in violation of their terms, or misuse API keys belonging to someone else.',
          'Reverse engineer, overload, probe or attack the Service, its infrastructure, other users or connected providers, or upload malware.',
          'Use the Service for emergency services, medical/legal decisions, regulated records or sensitive personal data without an independent security and compliance review.',
          'Misrepresent your identity, impersonate others, or use the Service to violate consumer, data-protection or export laws.',
        ],
      },
      {
        id: 'user-content',
        heading: '5. Your content and permissions',
        paragraphs: [
          'You retain ownership of the videos, URLs, captions, clips and other content you submit or create ("Your Content"). You grant us and our processors a limited, non-exclusive licence to host, copy, transmit, transcode, caption, analyse, display and publish Your Content solely to operate the features you request, including sending content to configured AI, storage and social-publishing providers. This licence ends when your content is deleted, except for residual backups, provider copies and content already published to third-party platforms.',
          'You represent and warrant that you have all rights, consents and permissions needed for Your Content and for any voice, likeness, music or third-party material in it. You are responsible for reviewing generated clips and captions before publishing and for complying with platform disclosure rules (for example AI-generated content labels).',
          'If you believe content processed through the Service infringes your rights, contact ' + config.supportEmail + ' with details identifying the content, your ownership/authorization and the URL or ticket involved. We will review and take appropriate action, including removing or restricting access where warranted.',
        ],
      },
      {
        id: 'ai-outputs',
        heading: '6. AI outputs and no professional advice',
        paragraphs: [
          'Transcription, highlight selection, scoring, captions, titles, hashtags and suggested platforms are generated automatically and may be inaccurate, biased or unsuitable. They are not legal, financial, medical or professional advice. You are responsible for human review, final edits and deciding whether to publish. Do not rely on AI output as the sole basis for important decisions.',
        ],
      },
      {
        id: 'third-party',
        heading: '7. Third-party platforms and services',
        paragraphs: [
          'The Service integrates with third-party services such as Supabase, Vercel, Google/YouTube, GitHub, OpenAI, TikTok, Meta/Instagram/Facebook, Firebase and other providers you configure. Your use of those services is governed by their own terms, privacy policies and quotas. We are not responsible for third-party outages, API changes, account restrictions, content moderation decisions, rate limits or data practices. Connecting a platform authorizes us to act on your behalf only within the permissions you grant, and you can disconnect accounts in the app or in the platform settings.',
        ],
      },
      {
        id: 'privacy',
        heading: '8. Privacy and data protection',
        paragraphs: [
          'Our Privacy Policy explains what personal data we collect, how we use and share it, how long we keep it and your rights. You must accept the current Privacy Policy and these Terms to create an account or use the Service, and re-accept updated versions when prompted.',
        ],
      },
      {
        id: 'termination',
        heading: '9. Suspension and termination',
        paragraphs: [
          'You may stop using the Service at any time and delete your account from Settings → Legal & Privacy. We may suspend or terminate access if you breach these Terms, create risk for other users, violate law or platform rules, or if required for security or legal reasons. Administrators can revoke access, and revoked sessions lose access to workspace data. Provisions that by their nature should survive termination (for example content licences for already published material, disclaimers, indemnities and governing law) survive.',
        ],
      },
      {
        id: 'ip',
        heading: '10. Intellectual property',
        paragraphs: [
          'The CLIPVERSE name, logo, interface design, documentation and original code are protected by applicable intellectual-property laws and the project\'s MIT License, except for third-party trademarks and services. These Terms do not grant you rights to use our branding in a misleading way or to suggest endorsement. Feedback you voluntarily provide may be used to improve the Service without obligation to you.',
        ],
      },
      {
        id: 'disclaimer',
        heading: '11. Disclaimers and limitation of liability',
        paragraphs: [
          'To the maximum extent permitted by applicable law, the Service is provided "as is" and "as available" without warranties of merchantability, fitness for a particular purpose, non-infringement, accuracy, availability or uninterrupted operation. We do not warrant that generated clips, captions, scores, analytics, scheduled posts, storage or backups will be accurate, complete, preserved or error-free.',
          'To the maximum extent permitted by applicable law, we and our contributors are not liable for indirect, incidental, special, consequential, exemplary or punitive damages, or for lost profits, revenue, data, goodwill, account access, platform standing or business opportunity arising from your use of the Service, even if advised of the possibility.',
          'Nothing in these Terms excludes or limits liability or consumer rights that cannot lawfully be excluded or limited under the Consumer Protection Act, 2019 or other applicable law. If a jurisdiction does not allow a particular limitation, that limitation applies only to the extent permitted there.',
        ],
      },
      {
        id: 'indemnity',
        heading: '12. Indemnity',
        paragraphs: [
          'To the extent permitted by law, you agree to indemnify and hold harmless the operator, contributors and service providers from claims, damages, losses and reasonable legal costs arising from Your Content, your breach of these Terms, your violation of third-party rights or platform rules, or your misuse of the Service. This does not apply to the extent a claim results from our own wilful misconduct or negligence where liability cannot be limited.',
        ],
      },
      {
        id: 'law',
        heading: '13. Governing law and dispute resolution',
        paragraphs: [
          `These Terms are governed by the laws of ${config.jurisdiction}, without prejudice to mandatory consumer protections in your place of residence. Before starting formal proceedings, please contact ${config.grievanceEmail} so we can try to resolve the issue. Subject to applicable consumer-forum rights, courts and tribunals located in ${config.jurisdiction} have jurisdiction. Consumers in India may also approach the consumer redressal authorities or the National Consumer Helpline under applicable law, and data-protection grievances may be escalated to the Data Protection Board of India where the Digital Personal Data Protection Act, 2023 applies.`,
        ],
      },
      {
        id: 'changes',
        heading: '14. Changes to these Terms',
        paragraphs: [
          'We may update these Terms from time to time. Each version has a version number and effective date shown in the app and on this page. Material changes require you to accept the updated version before continuing; your acceptance history is stored with the version and UTC timestamp. Continued use after an update becomes effective is also subject to the updated Terms where permitted by law.',
        ],
      },
      {
        id: 'contact',
        heading: '15. Contact and notices',
        bullets: [
          'Operator: ' + config.operatorName,
          'Address: ' + config.operatorAddress,
          'Support and legal notices: ' + config.supportEmail,
          'Grievance Officer: ' + config.grievanceOfficer + ' — ' + config.grievanceEmail,
        ],
      },
    ],
  };
}

export function getLegalDocument(
  type: LegalDocType,
  config: LegalOperatorConfig = LEGAL_CONFIG
): LegalDocument {
  return type === 'privacy_policy'
    ? buildPrivacyPolicy(config)
    : buildTermsAndConditions(config);
}

export const LEGAL_DOC_MAP = {
  privacy_policy: () => getLegalDocument('privacy_policy'),
  terms_conditions: () => getLegalDocument('terms_conditions'),
} as const;
