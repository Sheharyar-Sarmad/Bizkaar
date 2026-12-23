#Requires -Version 5.1
# Bizkaar: admin registration -> notification + outbox -> Kafka -> Brevo welcome email.
# Run from C:\Users\Dell\Desktop\bizkaar\app
# No dependencies are added or removed. No SQL or database is touched by this script.
# Original file contents are held in memory only and restored if anything fails.

Set-StrictMode -Version Latest
$ErrorActionPreference = 'Stop'

$ExpectedRoot = 'C:\Users\Dell\Desktop\bizkaar\app'
$ProjectRoot = (Get-Location).ProviderPath.TrimEnd('\')

if ($ProjectRoot -ne $ExpectedRoot) {
    throw "Run this script from '$ExpectedRoot'. Current directory: '$ProjectRoot'."
}
[Environment]::CurrentDirectory = $ProjectRoot

$Utf8NoBom = New-Object System.Text.UTF8Encoding($false)
$Plan = [ordered]@{}
$Pending = [ordered]@{}
$Snapshot = [ordered]@{}
$Results = New-Object System.Collections.ArrayList
$CreatedDirectories = New-Object System.Collections.ArrayList

# ---------------------------------------------------------------------------
# Helpers
# ---------------------------------------------------------------------------

function Get-FullPath([string]$Relative) {
    return [System.IO.Path]::GetFullPath((Join-Path $ProjectRoot $Relative))
}

function Test-ProjectFile([string]$Relative) {
    return Test-Path -LiteralPath (Get-FullPath $Relative) -PathType Leaf
}

function Read-Source([string]$Relative) {
    if (-not (Test-ProjectFile $Relative)) {
        throw "Expected source file is missing: $Relative"
    }
    return [System.IO.File]::ReadAllText((Get-FullPath $Relative))
}

function Get-FlexiblePattern([string]$Text) {
    $tokens = $Text.Trim() -split '\s+'
    return (($tokens | ForEach-Object { [regex]::Escape($_) }) -join '\s+')
}

function Assert-Contains([string]$Relative, [string]$Snippet) {
    if (-not [regex]::IsMatch((Read-Source $Relative), (Get-FlexiblePattern $Snippet))) {
        throw "Unexpected implementation in $Relative. Required code not found: $Snippet"
    }
}

function New-Patch([string]$Relative, [string]$Marker) {
    $Plan[$Relative] = @{ Marker = $Marker; Edits = New-Object System.Collections.ArrayList }
}

function Add-Edit([string]$Relative, [string]$Old, [string]$New) {
    [void]$Plan[$Relative].Edits.Add(@{ Old = $Old; New = $New })
}

function Save-Snapshot([string]$Relative) {
    if ($Snapshot.Contains($Relative)) { return }
    if (Test-ProjectFile $Relative) {
        $Snapshot[$Relative] = [System.IO.File]::ReadAllBytes((Get-FullPath $Relative))
    } else {
        $Snapshot[$Relative] = $null
    }
}

function Test-Changed([string]$Relative) {
    $exists = Test-ProjectFile $Relative
    if ($null -eq $Snapshot[$Relative]) { return $exists }
    if (-not $exists) { return $true }
    $current = [System.IO.File]::ReadAllBytes((Get-FullPath $Relative))
    return [Convert]::ToBase64String($current) -ne [Convert]::ToBase64String($Snapshot[$Relative])
}

function Restore-File([string]$Relative) {
    if (-not (Test-Changed $Relative)) { return }
    $path = Get-FullPath $Relative
    if ($null -eq $Snapshot[$Relative]) {
        Remove-Item -LiteralPath $path -Force
    } else {
        [System.IO.File]::WriteAllBytes($path, $Snapshot[$Relative])
    }
}

function Invoke-Pnpm([string[]]$Arguments) {
    $previous = $ErrorActionPreference
    $ErrorActionPreference = 'Continue'
    try {
        $lines = @(& $script:Pnpm @Arguments 2>&1 | ForEach-Object { "$_" })
        $code = $LASTEXITCODE
    } finally {
        $ErrorActionPreference = $previous
    }
    return [pscustomobject]@{ Code = $code; Lines = $lines }
}

function Invoke-Checks([string[]]$LintFiles) {
    $checks = [ordered]@{}

    Write-Host "  TypeScript..."
    $run = Invoke-Pnpm @('exec', 'tsc', '--noEmit', '--incremental', 'false', '--pretty', 'false')
    $signatures = @($run.Lines | Where-Object { $_ -match 'error TS\d+' } | ForEach-Object { $_ -replace '\(\d+,\d+\)', '' })
    if ($run.Code -ne 0 -and $signatures.Count -eq 0) { $signatures = @('tsc failed to run') }
    $checks['TypeScript'] = [pscustomobject]@{ Code = $run.Code; Signatures = $signatures; Lines = $run.Lines }

    $existing = @($LintFiles | Where-Object { Test-ProjectFile $_ })
    if ($HasEslint -and $existing.Count -gt 0) {
        Write-Host "  ESLint..."
        $run = Invoke-Pnpm (@('exec', 'eslint', '--format', 'json') + $existing)
        $json = $run.Lines | Where-Object { $_.StartsWith('[') } | Select-Object -First 1
        $found = New-Object System.Collections.ArrayList
        if ($null -eq $json) {
            [void]$found.Add('eslint failed to run')
        } else {
            $report = $json | ConvertFrom-Json
            foreach ($file in $report) {
                foreach ($message in $file.messages) {
                    if ($message.severity -eq 2) {
                        [void]$found.Add("$($file.filePath)|$($message.ruleId)|$($message.message)")
                    }
                }
            }
        }
        $checks['ESLint'] = [pscustomobject]@{ Code = $run.Code; Signatures = @($found); Lines = @($found) }
    }

    Write-Host "  Production build..."
    $run = Invoke-Pnpm $BuildArguments
    $signatures = @()
    if ($run.Code -ne 0) { $signatures = @('build failed') }
    $checks['Build'] = [pscustomobject]@{ Code = $run.Code; Signatures = $signatures; Lines = $run.Lines }

    return $checks
}

function Get-NewProblems([string[]]$Before, [string[]]$After) {
    $counts = @{}
    foreach ($item in $Before) {
        if ($counts.ContainsKey($item)) { $counts[$item]++ } else { $counts[$item] = 1 }
    }
    foreach ($item in $After) {
        if ($counts.ContainsKey($item) -and $counts[$item] -gt 0) { $counts[$item]-- } else { $item }
    }
}

# ---------------------------------------------------------------------------
# Paths
# ---------------------------------------------------------------------------

$SourcePrefix = ''
if (Test-Path -LiteralPath (Get-FullPath 'src/infrastructure')) { $SourcePrefix = 'src/' }

$WorkerDir = "${SourcePrefix}workers"
if (-not (Test-ProjectFile "$WorkerDir/email.worker.ts")) { $WorkerDir = 'workers' }

$SignUp = "${SourcePrefix}app/api/v1/admin/auth/sign-up/route.ts"
$Notification = "${SourcePrefix}modules/admin-auth/notifications/admin-notification.service.ts"
$OutboxRepo = "${SourcePrefix}infrastructure/messaging/outbox/outbox.repository.ts"
$Publisher = "${SourcePrefix}infrastructure/messaging/outbox/outbox.publisher.ts"
$OutboxIndex = "${SourcePrefix}infrastructure/messaging/outbox/index.ts"
$Runner = "${SourcePrefix}infrastructure/messaging/consumer-runner.ts"
$KafkaConnection = "${SourcePrefix}infrastructure/connections/kafka.connection.ts"
$DbConnection = "${SourcePrefix}infrastructure/connections/database.connection.ts"
$Brevo = "${SourcePrefix}modules/email/infrastructure/brevo/brevo.email.provider.ts"
$Templates = "${SourcePrefix}modules/email/domain/email.templates.ts"
$Constants = "${SourcePrefix}modules/email/domain/email.constants.ts"
$Types = "${SourcePrefix}modules/email/domain/email.types.ts"
$SendEmail = "${SourcePrefix}modules/email/application/send.email.ts"
$Handler = "${SourcePrefix}modules/email/application/handle-email-event.ts"
$EmailConsumer = "${SourcePrefix}modules/email/infrastructure/kafka/email.consumer.ts"
$EmailIndex = "${SourcePrefix}modules/email/index.ts"
$EmailWorker = "$WorkerDir/email.worker.ts"
$WorkerRuntime = "$WorkerDir/worker-runtime.ts"
$Launcher = 'scripts/run-worker.cjs'

# ---------------------------------------------------------------------------
# Environment and contract validation (read only)
# ---------------------------------------------------------------------------

Write-Host "Validating project and audited source contracts..." -ForegroundColor Cyan

foreach ($required in @('package.json', 'pnpm-lock.yaml', 'tsconfig.json', "${SourcePrefix}config/env.ts")) {
    if (-not (Test-ProjectFile $required)) { throw "Expected project file is missing: $required" }
}
if ($null -eq (Get-Command node -ErrorAction SilentlyContinue)) { throw 'node was not found on PATH.' }

$pnpmCommand = Get-Command 'pnpm.cmd', 'pnpm' -ErrorAction SilentlyContinue | Select-Object -First 1
if ($null -eq $pnpmCommand) { throw 'pnpm was not found on PATH.' }
$Pnpm = $pnpmCommand.Source

foreach ($module in @('typescript', 'next', 'pg', 'kafkajs', 'zod', 'ioredis', '@getbrevo/brevo')) {
    if (-not (Test-Path -LiteralPath (Get-FullPath "node_modules/$module"))) {
        throw "Installed dependency not found: $module. Run 'pnpm install' first; this script installs nothing."
    }
}

$nodeVersion = [version]((& node -p "process.versions.node").Trim())
if ($nodeVersion -lt [version]'22.9.0') { throw "Node.js 22.9.0 or newer is required. Found $nodeVersion." }

$package = [System.IO.File]::ReadAllText((Get-FullPath 'package.json')) | ConvertFrom-Json
if ($null -ne $package.PSObject.Properties['type'] -and $package.type -eq 'module') {
    throw 'package.json declares "type": "module", which differs from the audited setup.'
}

Assert-Contains $SignUp 'const client = await databaseConnection.getPool().connect();'
Assert-Contains $SignUp 'await client.query("COMMIT");'
Assert-Contains $SignUp 'RETURNING id, account_name, first_name, last_name, email,'
Assert-Contains $DbConnection 'public getPool(): Pool {'
Assert-Contains $Notification 'public async create('
Assert-Contains $OutboxRepo 'public async enqueue<TPayload>( client: PoolClient, event: OutboxEventInput<TPayload>, ): Promise<string> {'
Assert-Contains $OutboxIndex 'export { OutboxRepository } from "./outbox.repository";'
Assert-Contains $OutboxIndex 'export { OutboxPublisher } from "./outbox.publisher";'
Assert-Contains $Publisher 'public start(): void {'
Assert-Contains $Publisher 'public async stop(): Promise<void> {'
Assert-Contains $KafkaConnection 'public async connectProducer(): Promise<Producer> {'
Assert-Contains $Runner 'public async stop(): Promise<void> {'
Assert-Contains $Runner 'autoCommit: false,'
Assert-Contains $Constants 'ADMIN_ACCOUNT_CREATED: "ADMIN_ACCOUNT_CREATED",'
Assert-Contains $Constants 'DOMAIN_EVENTS: "bizkaar.domain-events",'
Assert-Contains $Types 'export const adminAccountCreatedEmailPayloadSchema'
Assert-Contains $Types 'public readonly retryable = false;'
Assert-Contains $SendEmail 'const claimed = await this.deliveries.claimForSending('
Assert-Contains $Handler 'public handleAdminAccountCreated('
Assert-Contains $EmailConsumer 'eventType: EMAIL_EVENTS.ADMIN_ACCOUNT_CREATED,'
Assert-Contains $EmailIndex 'export const emailConsumer = new EmailConsumer('
Assert-Contains $WorkerRuntime 'export async function runWorker('
Assert-Contains $WorkerRuntime 'await handle?.stop();'
Assert-Contains $EmailWorker 'void runWorker("email-consumer", async () => {'

$scanRoots = @("${SourcePrefix}app", "${SourcePrefix}modules", "${SourcePrefix}infrastructure", $WorkerDir)
$emailWorkerPath = Get-FullPath $EmailWorker
foreach ($root in $scanRoots) {
    $files = Get-ChildItem -LiteralPath (Get-FullPath $root) -Filter '*.ts' -File -Recurse
    foreach ($file in $files) {
        if ($file.FullName -ne $emailWorkerPath -and [System.IO.File]::ReadAllText($file.FullName).Contains('new OutboxPublisher(')) {
            throw "OutboxPublisher is already started elsewhere: $($file.FullName). This differs from the audited source."
        }
    }
}

# ---------------------------------------------------------------------------
# Patch definitions
# ---------------------------------------------------------------------------

# Registration: account, notification and outbox event share one transaction.
New-Patch $SignUp 'eventType: EMAIL_EVENTS.ADMIN_ACCOUNT_CREATED'

Add-Edit $SignUp @'
import { databaseConnection } from
  "@/infrastructure/connections/database.connection";
'@ @'
import { databaseConnection } from
  "@/infrastructure/connections/database.connection";

import { randomUUID } from "node:crypto";

import { OutboxRepository } from
  "@/infrastructure/messaging/outbox/outbox.repository";

import { ADMIN_NOTIFICATION_TYPES } from
  "@/modules/admin-auth/constants/admin-auth.constants";

import { adminNotificationService } from
  "@/modules/admin-auth/notifications/admin-notification.service";

import {
  EMAIL_EVENT_VERSION,
  EMAIL_EVENTS,
  EMAIL_TOPICS,
} from "@/modules/email/domain/email.constants";

const outboxRepository = new OutboxRepository();
'@

Add-Edit $SignUp @'
if (!account) {
        throw new Error("Admin account creation returned no record.");
      }
'@ @'
if (!account) {
        throw new Error("Admin account creation returned no record.");
      }

      // Both writes use the account transaction: all commit or none do.
      await adminNotificationService.create(
        {
          adminId: account.id,
          type: ADMIN_NOTIFICATION_TYPES.ACCOUNT,
          title: "Administrator account created",
          message: `Your administrator account "${account.account_name}" is ready.`,
          data: { accountId: account.id },
        },
        client,
      );

      await outboxRepository.enqueue(client, {
        aggregateType: "ADMIN_ACCOUNT",
        aggregateId: account.id,
        eventType: EMAIL_EVENTS.ADMIN_ACCOUNT_CREATED,
        eventVersion: EMAIL_EVENT_VERSION,
        topic: EMAIL_TOPICS.DOMAIN_EVENTS,
        payload: {
          email: account.email,
          firstName: account.first_name,
          accountName: account.account_name,
        },
        correlationId: randomUUID(),
      });
'@

New-Patch $Notification 'client?: PoolClient'

Add-Edit $Notification @'
import "server-only";
'@ @'
import "server-only";

import type { PoolClient } from "pg";
'@

Add-Edit $Notification @'
public async create(
    input: CreateAdminNotificationInput,
  ): Promise<AdminNotification> {
    const result = await this.pool.query<AdminNotificationRow>(
'@ @'
public async create(
    input: CreateAdminNotificationInput,
    client?: PoolClient,
  ): Promise<AdminNotification> {
    const executor = (client ?? this.pool) as PoolClient;

    const result = await executor.query<AdminNotificationRow>(
'@

# Outbox: recover stale PROCESSING rows. The direct database import keeps the
# web registration route from loading the Kafka and Redis clients.
New-Patch $OutboxRepo 'STALE_LOCK_SECONDS'

Add-Edit $OutboxRepo @'
import { databaseConnection } from "@/infrastructure/connections";
'@ @'
import { databaseConnection } from "@/infrastructure/connections/database.connection";
'@

Add-Edit $OutboxRepo @'
RETRY_DELAY_SECONDS: 30,
} as const;
'@ @'
RETRY_DELAY_SECONDS: 30,
  STALE_LOCK_SECONDS: 300,
} as const;
'@

Add-Edit $OutboxRepo @'
WHERE status = 'PENDING'
            AND available_at <= NOW()
'@ @'
WHERE (
              status = 'PENDING'
              AND available_at <= NOW()
            )
            OR (
              status = 'PROCESSING'
              AND (
                locked_at IS NULL
                OR locked_at < NOW() - ($2 * INTERVAL '1 second')
              )
            )
'@

Add-Edit $OutboxRepo @'
[safeLimit],
'@ @'
[safeLimit, OUTBOX_LIMITS.STALE_LOCK_SECONDS],
'@

# Publisher: a broker outage must not kill the loop or consume retry attempts.
New-Patch $Publisher 'const producer = await kafkaConnection.connectProducer();'

Add-Edit $Publisher @'
import type { Producer } from "kafkajs";
'@ ''

Add-Edit $Publisher @'
private producer: Producer | null = null;
'@ ''

Add-Edit $Publisher @'
this.loopPromise = null;
    this.producer = null;
'@ @'
this.loopPromise = null;
'@

Add-Edit $Publisher @'
this.producer = await kafkaConnection.connectProducer();

    logEvent.info("outbox.publisher.started", {
'@ @'
logEvent.info("outbox.publisher.started", {
'@

Add-Edit $Publisher @'
records = await this.repository.claimBatch(
'@ @'
// Do not claim rows while the broker is unreachable.
        await kafkaConnection.connectProducer();

        records = await this.repository.claimBatch(
'@

Add-Edit $Publisher @'
if (!this.producer) {
        throw new Error("Kafka producer is not connected.");
      }

      await this.producer.send({
'@ @'
const producer = await kafkaConnection.connectProducer();

      await producer.send({
'@

# Consumer: keep first events, retry transient failures, dead-letter permanent ones.
New-Patch $Runner 'handleWithRetry'

Add-Edit $Runner @'
export function defineRoute<TPayload>(
'@ @'
function isPermanentError(error: unknown): boolean {
  return (
    typeof error === "object" &&
    error !== null &&
    "retryable" in error &&
    error.retryable === false
  );
}

export function defineRoute<TPayload>(
'@

Add-Edit $Runner @'
fromBeginning: false,
'@ @'
// Applies only when the group has no committed offset.
        fromBeginning: true,
'@

Add-Edit $Runner @'
error: getErrorMessage(event.payload.error),
        });
      });
'@ @'
error: getErrorMessage(event.payload.error),
        });

        // KafkaJS will not restart itself: stop the worker so it can be restarted.
        if (!event.payload.restart) {
          process.exitCode = 1;
          process.emit("SIGTERM", "SIGTERM");
        }
      });
'@

Add-Edit $Runner @'
private async processMessage(
'@ @'
private async handleWithRetry(
    message: EachMessagePayload,
    options: ConsumerRunnerOptions,
    event: EventEnvelope,
    handle: () => Promise<unknown>,
  ): Promise<void> {
    let delayMs = 1_000;

    for (;;) {
      const heartbeat = setInterval(() => {
        void message.heartbeat().catch(() => undefined);
      }, 3_000);

      try {
        await handle();
        return;
      } catch (error) {
        if (isPermanentError(error) || this.stopping) {
          throw error;
        }

        logEvent.warn("kafka.event.retry_scheduled", {
          service: options.name,
          eventId: event.eventId,
          correlationId: event.correlationId,
          delayMs,
          error: getErrorMessage(error),
        });
      } finally {
        clearInterval(heartbeat);
      }

      for (let waited = 0; waited < delayMs; waited += 1_000) {
        await new Promise<void>((resolve) => setTimeout(resolve, 1_000));

        if (this.stopping) {
          throw new Error("Consumer stopped before the event was processed.");
        }

        await message.heartbeat();
      }

      delayMs = Math.min(delayMs * 2, 30_000);
    }
  }

  private async processMessage(
'@

Add-Edit $Runner @'
await route.handle({
      ...event,
      payload: validated.data,
    });
'@ @'
try {
      await this.handleWithRetry(message, options, event, () =>
        route.handle({
          ...event,
          payload: validated.data,
        }),
      );
    } catch (error) {
      if (!isPermanentError(error)) {
        throw error;
      }

      await this.deadLetterAndCommit(
        consumer,
        message,
        options,
        getErrorMessage(error),
        event,
      );

      return;
    }
'@

# Brevo: credential and quota failures are retryable. Plain text is not HTML.
New-Patch $Brevo '[401, 402, 403, 425, 429]'

Add-Edit $Brevo @'
if ([425, 429].includes(statusCode)) {
'@ @'
if ([401, 402, 403, 425, 429].includes(statusCode)) {
'@

New-Patch $Templates 'Hello ${variables.firstName'

Add-Edit $Templates @'
const textContent = [
        `Hello ${firstName},`,
        "",
        `Your administrator account "${accountName}" has been created.`,
'@ @'
const textContent = [
        `Hello ${variables.firstName ?? "Administrator"},`,
        "",
        `Your administrator account "${variables.accountName ?? "Bizkaar Admin"}" has been created.`,
'@

New-Patch $EmailConsumer 'this.runner.stop()'

Add-Edit $EmailConsumer @'
Pick<EventConsumerRunner, "start">
'@ @'
Pick<EventConsumerRunner, "start" | "stop">
'@

Add-Edit $EmailConsumer @'
/**
   * Starts the dedicated email consumer.
   */
'@ @'
/**
   * Stops consuming before shared connections are closed.
   */
  public async stop(): Promise<void> {
    await this.runner.stop();
  }

  /**
   * Starts the dedicated email consumer.
   */
'@

# The existing email worker hosts the outbox publisher. No new worker is added.
New-Patch $EmailWorker 'new OutboxPublisher('

Add-Edit $EmailWorker @'
import { emailConsumer } from "@/modules/email";
'@ @'
import { brevoConfig } from "@/config/brevo.config";
import {
  OutboxPublisher,
  OutboxRepository,
} from "@/infrastructure/messaging/outbox";
import { emailConsumer } from "@/modules/email";
'@

Add-Edit $EmailWorker @'
await databaseConnection.initialize();
'@ @'
if (!brevoConfig.isConfigured) {
    throw new Error("Brevo is not configured; email consumer cannot start.");
  }

  await databaseConnection.initialize();
'@

Add-Edit $EmailWorker @'
// worker-runtime shuts down the shared Kafka connection on termination.
  return {
    stop: async () => undefined,
  };
'@ @'
// The outbox publisher shares this process and its Kafka producer.
  const publisher = new OutboxPublisher(new OutboxRepository());
  publisher.start();

  // worker-runtime closes the shared connections after this resolves.
  return {
    stop: async () => {
      await publisher.stop();
      await emailConsumer.stop();
    },
  };
'@

# ---------------------------------------------------------------------------
# Compute all transformations in memory
# ---------------------------------------------------------------------------

foreach ($relative in $Plan.Keys) {
    $patch = $Plan[$relative]
    $original = Read-Source $relative

    if ($original.Contains($patch.Marker)) {
        foreach ($edit in $patch.Edits) {
            if ($edit.New -ne '' -and -not [regex]::IsMatch($original, (Get-FlexiblePattern $edit.New))) {
                throw "Partially patched or modified file: $relative. Missing:`n$($edit.New)"
            }
        }
        Write-Host "Already patched: $relative"
        continue
    }

    $eol = "`n"
    if ($original.Contains("`r`n")) { $eol = "`r`n" }
    $content = $original.Replace("`r`n", "`n")

    foreach ($edit in $patch.Edits) {
        $found = [regex]::Matches($content, (Get-FlexiblePattern $edit.Old))
        if ($found.Count -ne 1) {
            throw "Unexpected implementation in $relative. Expected 1 match, found $($found.Count):`n$($edit.Old)"
        }
        $match = $found[0]
        $replacement = $edit.New.Replace("`r`n", "`n").Trim()
        $content = $content.Substring(0, $match.Index) + $replacement + $content.Substring($match.Index + $match.Length)
    }

    $Pending[$relative] = $content.Replace("`n", $eol)
}

# ---------------------------------------------------------------------------
# Worker package script. An existing script for email.worker.ts is left as is.
# ---------------------------------------------------------------------------

$PackageEditor = @'
const fs = require("fs");
const source = fs.readFileSync("package.json", "utf8");
const bom = source.charCodeAt(0) === 0xfeff ? source[0] : "";
const raw = source.slice(bom.length);
const pkg = JSON.parse(raw);
const scripts = pkg.scripts || (pkg.scripts = {});
const existing = Object.keys(scripts).find((key) => scripts[key].includes("email.worker"));
if (existing) {
  console.log("KEEP " + existing);
  process.exit(0);
}
if (scripts["worker:email"]) {
  console.error("Script worker:email exists with an unrelated command.");
  process.exit(2);
}
scripts["worker:email"] =
  "node --enable-source-maps --env-file-if-exists=.env --env-file-if-exists=.env.local scripts/run-worker.cjs " +
  process.env.BZ_ENTRY;
if (process.env.BZ_WRITE === "1") {
  const indent = (raw.match(/\n([ \t]+)"/) || [null, "  "])[1];
  const eol = raw.includes("\r\n") ? "\r\n" : "\n";
  fs.writeFileSync("package.json", bom + JSON.stringify(pkg, null, indent).replace(/\n/g, eol) + eol, "utf8");
}
console.log("ADD worker:email");
'@

$env:BZ_ENTRY = $EmailWorker
$env:BZ_WRITE = '0'
$decision = @($PackageEditor | & node -)
if ($LASTEXITCODE -ne 0) { throw 'package.json validation failed. Nothing was modified.' }
$AddScript = $decision[-1].StartsWith('ADD ')
$WorkerScriptName = $decision[-1].Split(' ')[1]

# Runs the TypeScript worker with the already-installed compiler: resolves the
# "@/" alias and treats "server-only" as empty outside the Next.js bundler.
$LauncherSource = @'
/* eslint-disable */
"use strict";

const fs = require("node:fs");
const path = require("node:path");
const Module = require("node:module");
const ts = require("typescript");

const root = process.cwd();
const sourceRoot = fs.existsSync(path.join(root, "src", "infrastructure"))
  ? path.join(root, "src")
  : root;

const resolveFilename = Module._resolveFilename;
Module._resolveFilename = function (request, ...rest) {
  const target = request.startsWith("@/")
    ? path.join(sourceRoot, request.slice(2))
    : request;
  return resolveFilename.call(this, target, ...rest);
};

const load = Module._load;
Module._load = function (request, ...rest) {
  if (request === "server-only") return {};
  return load.call(this, request, ...rest);
};

require.extensions[".ts"] = (module, filename) => {
  const output = ts.transpileModule(fs.readFileSync(filename, "utf8"), {
    fileName: filename,
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2022,
      esModuleInterop: true,
      inlineSourceMap: true,
    },
  });
  module._compile(output.outputText, filename);
};

const entry = process.argv[2];
if (!entry) throw new Error("Usage: node scripts/run-worker.cjs <worker.ts>");
require(path.resolve(root, entry));
'@

if ($AddScript) {
    & node -e "process.exit(typeof require('typescript').transpileModule === 'function' ? 0 : 1)"
    if ($LASTEXITCODE -ne 0) {
        throw 'The installed typescript package has no transpileModule API. Nothing was modified.'
    }
    if (Test-ProjectFile $Launcher) {
        throw "$Launcher already exists but no package script uses it for the email worker. Nothing was modified."
    }
    $Pending[$Launcher] = $LauncherSource.Replace("`r`n", "`n") + "`n"
}

# ---------------------------------------------------------------------------
# Tooling selection. A build script with extra steps is not executed, because
# it could run migrations.
# ---------------------------------------------------------------------------

$HasEslint = (Test-Path -LiteralPath (Get-FullPath 'node_modules/eslint')) -and
    @(Get-ChildItem -LiteralPath $ProjectRoot -File | Where-Object { $_.Name -match '^(eslint\.config\.|\.eslintrc)' }).Count -gt 0

$BuildArguments = @('exec', 'next', 'build')
$scriptsProperty = $package.PSObject.Properties['scripts']
if ($null -ne $scriptsProperty) {
    $names = @($scriptsProperty.Value.PSObject.Properties | ForEach-Object { $_.Name })
    if (($names -contains 'build') -and ($names -notcontains 'prebuild') -and ($names -notcontains 'postbuild') -and
        ($scriptsProperty.Value.build -match '^next build( --(turbo|turbopack|webpack))?$')) {
        $BuildArguments = @('run', 'build')
    }
}

# Prevent pnpm from installing anything implicitly before run/exec.
$env:npm_config_verify_deps_before_run = 'false'
$env:pnpm_config_verify_deps_before_run = 'false'

$Incidental = @('pnpm-lock.yaml', 'tsconfig.json', 'next-env.d.ts')
foreach ($relative in $Incidental) { Save-Snapshot $relative }
Save-Snapshot 'package.json'
foreach ($relative in $Pending.Keys) { Save-Snapshot $relative }

$LintFiles = @(@($Plan.Keys) + @($Pending.Keys) | Select-Object -Unique)
$HasChanges = ($Pending.Count -gt 0) -or $AddScript
$Committed = $false
$Failure = $null
$ChangedFiles = @()
$probe = $null

try {
    $baseline = $null
    if ($HasChanges) {
        Write-Host "Running baseline checks before patching..." -ForegroundColor Cyan
        $baseline = Invoke-Checks $LintFiles
        foreach ($relative in $Incidental) { Restore-File $relative }

        Write-Host "Applying patch..." -ForegroundColor Cyan
        foreach ($relative in $Pending.Keys) {
            $path = Get-FullPath $relative
            $directory = Split-Path -Parent $path
            if (-not (Test-Path -LiteralPath $directory)) {
                [void](New-Item -ItemType Directory -Path $directory)
                [void]$CreatedDirectories.Add($directory)
            }
            $encoding = $Utf8NoBom
            $bytes = $Snapshot[$relative]
            if ($null -ne $bytes -and $bytes.Length -ge 3 -and $bytes[0] -eq 0xEF -and $bytes[1] -eq 0xBB -and $bytes[2] -eq 0xBF) {
                $encoding = New-Object System.Text.UTF8Encoding($true)
            }
            [System.IO.File]::WriteAllText($path, $Pending[$relative], $encoding)
        }

        if ($AddScript) {
            $env:BZ_WRITE = '1'
            $null = $PackageEditor | & node -
            if ($LASTEXITCODE -ne 0) { throw 'Updating package.json failed.' }

            if (Test-Path -LiteralPath (Get-FullPath 'node_modules/prettier')) {
                $format = Invoke-Pnpm @('exec', 'prettier', '--write', $Launcher)
                if ($format.Code -ne 0) { throw "Prettier failed:`n$($format.Lines -join "`n")" }
                [void]$Results.Add('PASS     Prettier (new launcher only; existing files keep their formatting)')
            } else {
                [void]$Results.Add('SKIPPED  Prettier (not installed)')
            }
        }
    }

    Write-Host "Running validation checks..." -ForegroundColor Cyan
    $after = Invoke-Checks $LintFiles
    $regressions = New-Object System.Collections.ArrayList

    foreach ($name in $after.Keys) {
        $check = $after[$name]
        $newProblems = @()
        if ($null -ne $baseline) {
            $previousSignatures = @()
            if ($baseline.Contains($name)) { $previousSignatures = $baseline[$name].Signatures }
            $newProblems = @(Get-NewProblems $previousSignatures $check.Signatures)
        }

        if ($newProblems.Count -gt 0) {
            [void]$regressions.Add($name)
            [void]$Results.Add("FAIL     $name (new problems introduced)")
            Write-Host ($check.Lines -join "`n")
        } elseif ($check.Signatures.Count -gt 0) {
            [void]$Results.Add("FAILING  $name (not newly introduced by this run; review it)")
        } else {
            [void]$Results.Add("PASS     $name")
        }
    }
    if (-not $HasEslint) { [void]$Results.Add('SKIPPED  ESLint (not installed or not configured)') }

    # Load the worker module graph without starting it or opening connections.
    if ($AddScript -or (Test-ProjectFile $Launcher)) {
        $probe = Join-Path ([System.IO.Path]::GetTempPath()) ("bizkaar-probe-{0}.ts" -f [guid]::NewGuid())
        $probeSource = @'
import "@/infrastructure/messaging/outbox";
import "@/modules/email";
process.exit(0);
'@
        [System.IO.File]::WriteAllText($probe, $probeSource, $Utf8NoBom)

        $previousPreference = $ErrorActionPreference
        $ErrorActionPreference = 'Continue'
        $probeOutput = @(& node '--env-file-if-exists=.env' '--env-file-if-exists=.env.local' $Launcher $probe 2>&1 | ForEach-Object { "$_" })
        $probeCode = $LASTEXITCODE
        $ErrorActionPreference = $previousPreference

        $probeText = $probeOutput -join "`n"
        if ($probeCode -eq 0) {
            [void]$Results.Add('PASS     Worker module loading (no connections opened)')
        } elseif ($probeText -match 'Invalid Bizkaar environment configuration|Unable to read Kafka CA certificate') {
            [void]$Results.Add('SKIPPED  Worker module loading (local environment or Kafka CA file is incomplete)')
        } else {
            [void]$regressions.Add('Worker module loading')
            [void]$Results.Add('FAIL     Worker module loading')
            Write-Host $probeText
        }
    }

    foreach ($relative in $Incidental) { Restore-File $relative }

    if ($regressions.Count -gt 0) {
        throw "Validation regressed: $($regressions -join ', ')."
    }

    $ChangedFiles = @($Snapshot.Keys | Where-Object { Test-Changed $_ })
    $Committed = $true
} catch {
    $Failure = $_.Exception.Message
} finally {
    # Also runs on Ctrl+C.
    if (-not $Committed) {
        foreach ($relative in $Snapshot.Keys) { Restore-File $relative }
        foreach ($directory in $CreatedDirectories) {
            if ((Test-Path -LiteralPath $directory) -and @(Get-ChildItem -LiteralPath $directory -Force).Count -eq 0) {
                Remove-Item -LiteralPath $directory -Force
            }
        }
    }
    if ($null -ne $probe -and (Test-Path -LiteralPath $probe)) { Remove-Item -LiteralPath $probe -Force }
    Remove-Item Env:BZ_ENTRY, Env:BZ_WRITE, Env:npm_config_verify_deps_before_run, Env:pnpm_config_verify_deps_before_run -ErrorAction SilentlyContinue
}

# ---------------------------------------------------------------------------
# Report
# ---------------------------------------------------------------------------

Write-Host ""
Write-Host "Validation results:" -ForegroundColor Cyan
$Results | ForEach-Object { Write-Host "  $_" }

if (-not $Committed) {
    Write-Host ""
    Write-Host "PATCH NOT APPLIED. Source and configuration files were restored." -ForegroundColor Red
    Write-Host "Reason: $Failure" -ForegroundColor Red
    exit 1
}

Write-Host ""
Write-Host "Files changed:" -ForegroundColor Cyan
if ($ChangedFiles.Count -eq 0) {
    Write-Host "  none (already patched)"
} else {
    $ChangedFiles | ForEach-Object { Write-Host "  $_" }
}

Write-Host ""
Write-Host "Start the email consumer and outbox publisher with: pnpm run $WorkerScriptName" -ForegroundColor Cyan
Write-Host ""
Write-Host "NOT VERIFIED:" -ForegroundColor Yellow
Write-Host "  - Kafka connectivity, event publishing, Brevo delivery, and worker runtime behavior."
Write-Host "  - Database compatibility: notification type ACCOUNT, aggregate type ADMIN_ACCOUNT,"
Write-Host "    the outbox_events.occurred_at default, and whether an existing trigger already"
Write-Host "    creates these rows. SQL schema files were not checked."
Write-Host "  - Topics bizkaar.domain-events, bizkaar.email-requests and bizkaar.dead-letter must exist."
Write-Host "  - A new consumer group reads all retained messages, which can include old email requests."
Write-Host "  - No Brevo webhook route was added, so delivery status is not updated past ACCEPTED"
Write-Host "    unless your project already has such a route."
Write-Host "  - Accounts registered before this patch get no retroactive notification or email."
exit 0