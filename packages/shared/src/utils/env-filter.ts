/**
 * Shared environment variable filtering for subprocess spawning.
 *
 * All code paths that pass environment variables to subprocesses (hooks, MCP
 * stdio servers, session-scoped tools) MUST use `filterSensitiveEnv()` to
 * strip credentials before handing the env map to the child process.
 */

/**
 * Explicit env-var names that must never be forwarded to subprocesses.
 * Keep this list sorted alphabetically within each category.
 */
const BLOCKED_ENV_VARS: ReadonlySet<string> = new Set([
  // Anthropic / Craft Agent
  'ANTHROPIC_API_KEY',
  'ANTHROPIC_BASE_URL',
  'CLAUDE_API_KEY',
  'CLAUDE_CODE_OAUTH_TOKEN',
  'COPILOT_GITHUB_TOKEN',

  // AWS
  'AWS_ACCESS_KEY_ID',
  'AWS_SECRET_ACCESS_KEY',
  'AWS_SESSION_TOKEN',

  // Azure
  'AZURE_CLIENT_SECRET',
  'AZURE_OPENAI_API_KEY',

  // CI / Package registries
  'NPM_TOKEN',

  // Cloud provider API keys
  'GOOGLE_API_KEY',
  'GOOGLE_APPLICATION_CREDENTIALS',
  'OPENAI_API_KEY',

  // Database / cache connection strings (may embed credentials)
  'DATABASE_URL',
  'REDIS_URL',

  // GitHub
  'GH_TOKEN',
  'GITHUB_TOKEN',

  // Messaging
  'SLACK_BOT_TOKEN',
  'SLACK_TOKEN',

  // Payments
  'STRIPE_SECRET_KEY',
]);

/**
 * Suffix patterns that indicate a variable likely contains a secret.
 * Checked case-insensitively against the trailing segment of the var name.
 */
const SENSITIVE_SUFFIXES = [
  '_SECRET',
  '_PASSWORD',
  '_TOKEN',
  '_KEY',
  '_CREDENTIAL',
  '_CREDENTIALS',
];

/**
 * Vars whose names end with a sensitive suffix but are safe to keep.
 * These are well-known non-secret values that happen to match the patterns.
 */
const SUFFIX_ALLOWLIST: ReadonlySet<string> = new Set([
  'GPG_AGENT_INFO',     // path to gpg-agent socket
  'SSH_AUTH_SOCK',       // not a key itself
  'TERM_SESSION_ID',    // terminal session identifier
  'ITERM_SESSION_ID',
  'VSCODE_GIT_ASKPASS_NODE',
  'VSCODE_GIT_ASKPASS_EXTRA_ARGS',
  'VSCODE_GIT_ASKPASS_MAIN',
]);

function isSensitiveName(name: string): boolean {
  if (BLOCKED_ENV_VARS.has(name)) return true;
  if (SUFFIX_ALLOWLIST.has(name)) return false;

  const upper = name.toUpperCase();
  return SENSITIVE_SUFFIXES.some((suffix) => upper.endsWith(suffix));
}

/**
 * Return a copy of `process.env` with sensitive variables removed.
 *
 * - Strips vars listed in `BLOCKED_ENV_VARS`.
 * - Strips vars whose names end with `_SECRET`, `_PASSWORD`, `_TOKEN`,
 *   `_KEY`, or `_CREDENTIAL` (unless allow-listed).
 * - Filters out `undefined` values so the result is `Record<string, string>`.
 */
export function filterSensitiveEnv(
  source: NodeJS.ProcessEnv = process.env,
): Record<string, string> {
  const filtered: Record<string, string> = {};
  for (const [key, value] of Object.entries(source)) {
    if (value !== undefined && !isSensitiveName(key)) {
      filtered[key] = value;
    }
  }
  return filtered;
}
