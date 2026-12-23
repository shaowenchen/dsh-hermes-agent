/**
 * Plugin configuration schema. Cordis validates the patch row's `config`
 * through this Standard Schema before the Host plugin activates.
 */

import Schema from '@deepseek-ai/schemastery'

export const Config = Schema.object({
  home: Schema.string().default('').description(
    'Hermes home directory. Empty uses $HERMES_HOME or ~/.hermes. Supports a leading ~/ .',
  ),
  binary: Schema.string().default('').description(
    'Hermes CLI binary. Empty auto-detects the bundled hermes-agent launcher, ~/.local/bin/hermes and hermes on PATH.',
  ),
  serviceUnit: Schema.string().default('hermes-gateway').description(
    'systemd --user service unit used to control the Hermes gateway.',
  ),
  defaultChatCwd: Schema.string().default('').description(
    'Working directory for new conversations started in the panel. Empty uses the current user home directory.',
  ),
  chatConcurrency: Schema.number().step(1).min(1).max(4).default(1).description(
    'Maximum number of Hermes chat processes started from the panel at once.',
  ),
})
