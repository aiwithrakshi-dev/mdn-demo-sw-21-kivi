CREATE TABLE `agent_versions` (
	`id` int AUTO_INCREMENT NOT NULL,
	`orgId` int NOT NULL,
	`agentId` int NOT NULL,
	`label` varchar(64) NOT NULL,
	`notes` text,
	`promptSpec` text,
	`releasedAt` timestamp NOT NULL DEFAULT (now()),
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `agent_versions_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `agents` (
	`id` int AUTO_INCREMENT NOT NULL,
	`orgId` int NOT NULL,
	`clientId` int NOT NULL,
	`name` varchar(200) NOT NULL,
	`platform` enum('vapi','retell','twilio','exotel','other') NOT NULL DEFAULT 'vapi',
	`phone` varchar(64) NOT NULL,
	`languagesJson` json NOT NULL,
	`currentVersionId` int,
	`status` enum('active','paused') NOT NULL DEFAULT 'active',
	`deletedAt` timestamp,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `agents_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `alert_rules` (
	`id` int AUTO_INCREMENT NOT NULL,
	`orgId` int NOT NULL,
	`agentId` int,
	`clientId` int,
	`name` varchar(200) NOT NULL,
	`metric` enum('score_avg','failure_rate','critical_count','latency_p95') NOT NULL,
	`threshold` float NOT NULL,
	`windowMinutes` int NOT NULL DEFAULT 60,
	`channelsJson` json NOT NULL,
	`enabled` boolean NOT NULL DEFAULT true,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `alert_rules_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `alerts` (
	`id` int AUTO_INCREMENT NOT NULL,
	`orgId` int NOT NULL,
	`ruleId` int NOT NULL,
	`agentId` int NOT NULL,
	`value` float NOT NULL,
	`message` varchar(300) NOT NULL,
	`firedAt` timestamp NOT NULL DEFAULT (now()),
	`incidentId` int,
	CONSTRAINT `alerts_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `audit_log` (
	`id` int AUTO_INCREMENT NOT NULL,
	`orgId` int,
	`userId` int,
	`action` varchar(128) NOT NULL,
	`entityType` varchar(64) NOT NULL,
	`entityId` varchar(64),
	`metadataJson` json,
	`ipAddress` varchar(64),
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `audit_log_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `bookings_claimed` (
	`id` int AUTO_INCREMENT NOT NULL,
	`orgId` int NOT NULL,
	`callId` int NOT NULL,
	`service` varchar(128) NOT NULL,
	`slotStart` varchar(64) NOT NULL,
	`slotEnd` varchar(64),
	`sourceTurn` int NOT NULL,
	`valid` boolean NOT NULL DEFAULT true,
	`reason` varchar(256),
	CONSTRAINT `bookings_claimed_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `calls` (
	`id` int AUTO_INCREMENT NOT NULL,
	`orgId` int NOT NULL,
	`agentId` int NOT NULL,
	`versionId` int,
	`externalId` varchar(128),
	`source` enum('webhook','upload','simulated','test') NOT NULL DEFAULT 'simulated',
	`startedAt` timestamp NOT NULL DEFAULT (now()),
	`durationMs` int NOT NULL DEFAULT 0,
	`callerHash` varchar(64) NOT NULL,
	`language` varchar(16) NOT NULL DEFAULT 'en',
	`consent` boolean NOT NULL DEFAULT true,
	`recordingPath` varchar(512),
	`redactedRecordingPath` varchar(512),
	`outcome` enum('booked','resolved','escalated','abandoned','unknown') NOT NULL DEFAULT 'unknown',
	`intent` varchar(64) NOT NULL DEFAULT 'enquiry',
	`score` int NOT NULL DEFAULT 100,
	`band` enum('good','needs_review','failing') NOT NULL DEFAULT 'good',
	`latencyP95Ms` int NOT NULL DEFAULT 0,
	`status` enum('ingested','transcribing','evaluating','done','failed') NOT NULL DEFAULT 'done',
	`needsReview` boolean NOT NULL DEFAULT false,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `calls_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `clients` (
	`id` int AUTO_INCREMENT NOT NULL,
	`orgId` int NOT NULL,
	`name` varchar(200) NOT NULL,
	`contactEmail` varchar(320),
	`contactPhone` varchar(64),
	`reportSchedule` varchar(64) NOT NULL DEFAULT 'weekly_monday',
	`allowClientAudio` boolean NOT NULL DEFAULT true,
	`deletedAt` timestamp,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `clients_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `clusters` (
	`id` int AUTO_INCREMENT NOT NULL,
	`orgId` int NOT NULL,
	`agentId` int NOT NULL,
	`versionId` int,
	`tag` varchar(64) NOT NULL,
	`signature` varchar(256) NOT NULL,
	`title` varchar(256) NOT NULL,
	`intent` varchar(64) NOT NULL,
	`firstSeen` timestamp NOT NULL DEFAULT (now()),
	`lastSeen` timestamp NOT NULL DEFAULT (now()),
	`count` int NOT NULL DEFAULT 1,
	`baselineAvg` float NOT NULL DEFAULT 0,
	`spikeDetected` boolean NOT NULL DEFAULT false,
	`trendJson` json NOT NULL,
	`status` enum('open','monitoring','resolved') NOT NULL DEFAULT 'open',
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `clusters_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `evaluations` (
	`id` int AUTO_INCREMENT NOT NULL,
	`orgId` int NOT NULL,
	`callId` int NOT NULL,
	`evaluatorKey` varchar(64) NOT NULL,
	`verdict` enum('pass','warn','fail','not_applicable') NOT NULL,
	`severity` enum('critical','major','minor') NOT NULL,
	`scoreImpact` int NOT NULL DEFAULT 0,
	`evidenceJson` json NOT NULL,
	`judge` enum('rule','llm') NOT NULL DEFAULT 'rule',
	`llmConfidence` float,
	`disagreement` boolean NOT NULL DEFAULT false,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `evaluations_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `failure_tags` (
	`id` int AUTO_INCREMENT NOT NULL,
	`orgId` int NOT NULL,
	`callId` int NOT NULL,
	`tag` varchar(64) NOT NULL,
	`clusterId` int,
	CONSTRAINT `failure_tags_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `incidents` (
	`id` int AUTO_INCREMENT NOT NULL,
	`orgId` int NOT NULL,
	`agentId` int NOT NULL,
	`clientId` int NOT NULL,
	`title` varchar(256) NOT NULL,
	`severity` enum('critical','major','minor') NOT NULL DEFAULT 'critical',
	`status` enum('open','investigating','resolved') NOT NULL DEFAULT 'open',
	`ownerId` int,
	`openedAt` timestamp NOT NULL DEFAULT (now()),
	`resolvedAt` timestamp,
	`resolvedVersionId` int,
	`notesJson` json NOT NULL,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `incidents_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `integrations` (
	`id` int AUTO_INCREMENT NOT NULL,
	`orgId` int NOT NULL,
	`kind` enum('vapi','retell','twilio','exotel','email','webhook_out') NOT NULL,
	`status` enum('connected','disconnected','disabled') NOT NULL DEFAULT 'connected',
	`simulated` boolean NOT NULL DEFAULT true,
	`settingsJson` json NOT NULL,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `integrations_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `invites` (
	`id` int AUTO_INCREMENT NOT NULL,
	`orgId` int NOT NULL,
	`email` varchar(320) NOT NULL,
	`role` enum('owner','qa_lead','reviewer','developer','client_viewer') NOT NULL,
	`clientIdsJson` json,
	`tokenHash` varchar(64) NOT NULL,
	`expiresAt` timestamp NOT NULL,
	`usedAt` timestamp,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `invites_id` PRIMARY KEY(`id`),
	CONSTRAINT `invites_tokenHash_unique` UNIQUE(`tokenHash`)
);
--> statement-breakpoint
CREATE TABLE `job_runs` (
	`id` int AUTO_INCREMENT NOT NULL,
	`jobId` int,
	`kind` varchar(64) NOT NULL,
	`status` enum('running','done','failed') NOT NULL DEFAULT 'done',
	`startedAt` timestamp NOT NULL DEFAULT (now()),
	`finishedAt` timestamp,
	`summary` text,
	`error` text,
	CONSTRAINT `job_runs_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `jobs` (
	`id` int AUTO_INCREMENT NOT NULL,
	`orgId` int,
	`kind` varchar(64) NOT NULL,
	`payloadJson` json NOT NULL,
	`status` enum('queued','running','done','failed') NOT NULL DEFAULT 'queued',
	`attempts` int NOT NULL DEFAULT 0,
	`maxAttempts` int NOT NULL DEFAULT 3,
	`lockedAt` timestamp,
	`runAt` timestamp NOT NULL DEFAULT (now()),
	`lastError` text,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `jobs_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `knowledge_packs` (
	`id` int AUTO_INCREMENT NOT NULL,
	`orgId` int NOT NULL,
	`agentId` int NOT NULL,
	`versionId` int,
	`factsJson` json NOT NULL,
	`calendarRulesJson` json NOT NULL,
	`mustSayJson` json NOT NULL,
	`neverSayJson` json NOT NULL,
	`escalationJson` json NOT NULL,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `knowledge_packs_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `memberships` (
	`id` int AUTO_INCREMENT NOT NULL,
	`orgId` int NOT NULL,
	`userId` int NOT NULL,
	`role` enum('owner','qa_lead','reviewer','developer','client_viewer') NOT NULL,
	`clientIdsJson` json,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `memberships_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `notifications` (
	`id` int AUTO_INCREMENT NOT NULL,
	`orgId` int NOT NULL,
	`userId` int,
	`title` varchar(200) NOT NULL,
	`body` text NOT NULL,
	`link` varchar(256),
	`readAt` timestamp,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `notifications_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `organizations` (
	`id` int AUTO_INCREMENT NOT NULL,
	`kind` enum('agency','business') NOT NULL DEFAULT 'agency',
	`name` varchar(200) NOT NULL,
	`retentionJson` json NOT NULL,
	`redactionJson` json NOT NULL,
	`watermarkOn` boolean NOT NULL DEFAULT true,
	`minutesUsed` float NOT NULL DEFAULT 0,
	`isDemo` boolean NOT NULL DEFAULT false,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `organizations_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `outbox` (
	`id` int AUTO_INCREMENT NOT NULL,
	`orgId` int,
	`toEmail` varchar(320) NOT NULL,
	`subject` varchar(256) NOT NULL,
	`bodyText` text NOT NULL,
	`metadataJson` json,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `outbox_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `overrides` (
	`id` int AUTO_INCREMENT NOT NULL,
	`orgId` int NOT NULL,
	`evaluationId` int NOT NULL,
	`reviewerId` int NOT NULL,
	`verdict` enum('pass','warn','fail','not_applicable') NOT NULL,
	`note` text,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `overrides_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `password_resets` (
	`id` int AUTO_INCREMENT NOT NULL,
	`userId` int NOT NULL,
	`tokenHash` varchar(64) NOT NULL,
	`expiresAt` timestamp NOT NULL,
	`usedAt` timestamp,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `password_resets_id` PRIMARY KEY(`id`),
	CONSTRAINT `password_resets_tokenHash_unique` UNIQUE(`tokenHash`)
);
--> statement-breakpoint
CREATE TABLE `reports` (
	`id` int AUTO_INCREMENT NOT NULL,
	`orgId` int NOT NULL,
	`clientId` int NOT NULL,
	`periodLabel` varchar(128) NOT NULL,
	`periodStart` timestamp NOT NULL,
	`periodEnd` timestamp NOT NULL,
	`summaryJson` json NOT NULL,
	`pdfPath` varchar(512),
	`shareTokenHash` varchar(64) NOT NULL,
	`shareTokenDemo` varchar(64),
	`expiresAt` timestamp NOT NULL,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `reports_id` PRIMARY KEY(`id`),
	CONSTRAINT `reports_shareTokenHash_unique` UNIQUE(`shareTokenHash`)
);
--> statement-breakpoint
CREATE TABLE `scenarios` (
	`id` int AUTO_INCREMENT NOT NULL,
	`orgId` int NOT NULL,
	`suiteId` int NOT NULL,
	`title` varchar(200) NOT NULL,
	`personaJson` json NOT NULL,
	`goal` text NOT NULL,
	`mode` enum('scripted','goal_driven') NOT NULL DEFAULT 'scripted',
	`turnsJson` json NOT NULL,
	`expectationsJson` json NOT NULL,
	`critical` boolean NOT NULL DEFAULT true,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `scenarios_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `sessions` (
	`id` int AUTO_INCREMENT NOT NULL,
	`userId` int NOT NULL,
	`orgId` int,
	`tokenHash` varchar(64) NOT NULL,
	`expiresAt` timestamp NOT NULL,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `sessions_id` PRIMARY KEY(`id`),
	CONSTRAINT `sessions_tokenHash_unique` UNIQUE(`tokenHash`)
);
--> statement-breakpoint
CREATE TABLE `test_results` (
	`id` int AUTO_INCREMENT NOT NULL,
	`orgId` int NOT NULL,
	`runId` int NOT NULL,
	`scenarioId` int NOT NULL,
	`callId` int,
	`verdict` enum('pass','fail') NOT NULL,
	`failedAssertionsJson` json NOT NULL,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `test_results_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `test_runs` (
	`id` int AUTO_INCREMENT NOT NULL,
	`orgId` int NOT NULL,
	`suiteId` int NOT NULL,
	`versionId` int NOT NULL,
	`mode` enum('spec_simulation','uploaded_replay','simulated_platform') NOT NULL DEFAULT 'simulated_platform',
	`startedAt` timestamp NOT NULL DEFAULT (now()),
	`finishedAt` timestamp,
	`status` enum('queued','running','completed','failed') NOT NULL DEFAULT 'completed',
	`releaseVerdict` enum('ready','blocked','pending') NOT NULL DEFAULT 'pending',
	`summaryJson` json NOT NULL,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `test_runs_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `test_suites` (
	`id` int AUTO_INCREMENT NOT NULL,
	`orgId` int NOT NULL,
	`agentId` int NOT NULL,
	`name` varchar(200) NOT NULL,
	`description` text,
	`deletedAt` timestamp,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `test_suites_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `turns` (
	`id` int AUTO_INCREMENT NOT NULL,
	`orgId` int NOT NULL,
	`callId` int NOT NULL,
	`idx` int NOT NULL,
	`speaker` enum('caller','agent') NOT NULL,
	`startMs` int NOT NULL,
	`endMs` int NOT NULL,
	`textRedacted` text NOT NULL,
	`confidence` float NOT NULL DEFAULT 0.95,
	`latencyMs` int NOT NULL DEFAULT 0,
	`languageDetected` varchar(16) NOT NULL DEFAULT 'en',
	CONSTRAINT `turns_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `usage_events` (
	`id` int AUTO_INCREMENT NOT NULL,
	`orgId` int NOT NULL,
	`callId` int,
	`minutes` float NOT NULL,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `usage_events_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `users` (
	`id` int AUTO_INCREMENT NOT NULL,
	`openId` varchar(64),
	`email` varchar(320) NOT NULL,
	`name` varchar(200) NOT NULL,
	`passwordHash` varchar(255) NOT NULL,
	`platformRole` enum('user','platform_admin') NOT NULL DEFAULT 'user',
	`theme` enum('dark','light') NOT NULL DEFAULT 'dark',
	`failedLogins` int NOT NULL DEFAULT 0,
	`lockedUntil` timestamp,
	`lastSignedIn` timestamp NOT NULL DEFAULT (now()),
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `users_id` PRIMARY KEY(`id`),
	CONSTRAINT `users_openId_unique` UNIQUE(`openId`),
	CONSTRAINT `users_email_unique` UNIQUE(`email`)
);
--> statement-breakpoint
CREATE TABLE `videos` (
	`id` int AUTO_INCREMENT NOT NULL,
	`kind` enum('film','feature_clip') NOT NULL,
	`chapter` varchar(32) NOT NULL,
	`title` varchar(200) NOT NULL,
	`durationS` float NOT NULL DEFAULT 115,
	`filePathsJson` json NOT NULL,
	`captionsPath` varchar(512),
	`chaptersPath` varchar(512),
	`posterPath` varchar(512),
	`transcriptText` text,
	`appVersion` varchar(32) NOT NULL DEFAULT '1.0.0',
	`syncPassed` boolean NOT NULL DEFAULT false,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `videos_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `webhook_events` (
	`id` int AUTO_INCREMENT NOT NULL,
	`orgId` int NOT NULL,
	`agentId` int NOT NULL,
	`externalEventId` varchar(128) NOT NULL,
	`receivedAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `webhook_events_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `webhooks_in` (
	`id` int AUTO_INCREMENT NOT NULL,
	`orgId` int NOT NULL,
	`agentId` int NOT NULL,
	`secretHash` varchar(128) NOT NULL,
	`secretCipher` varchar(256),
	`prevSecretCipher` varchar(256),
	`graceUntil` timestamp,
	`lastEventAt` timestamp,
	`status` enum('active','disabled') NOT NULL DEFAULT 'active',
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `webhooks_in_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE INDEX `versions_org_idx` ON `agent_versions` (`orgId`);--> statement-breakpoint
CREATE INDEX `versions_agent_idx` ON `agent_versions` (`agentId`);--> statement-breakpoint
CREATE INDEX `agents_org_idx` ON `agents` (`orgId`);--> statement-breakpoint
CREATE INDEX `agents_client_idx` ON `agents` (`clientId`);--> statement-breakpoint
CREATE INDEX `alert_rules_org_idx` ON `alert_rules` (`orgId`);--> statement-breakpoint
CREATE INDEX `alerts_org_idx` ON `alerts` (`orgId`);--> statement-breakpoint
CREATE INDEX `alerts_incident_idx` ON `alerts` (`incidentId`);--> statement-breakpoint
CREATE INDEX `audit_org_idx` ON `audit_log` (`orgId`);--> statement-breakpoint
CREATE INDEX `audit_action_idx` ON `audit_log` (`action`);--> statement-breakpoint
CREATE INDEX `bookings_call_idx` ON `bookings_claimed` (`callId`);--> statement-breakpoint
CREATE INDEX `calls_org_idx` ON `calls` (`orgId`);--> statement-breakpoint
CREATE INDEX `calls_agent_idx` ON `calls` (`agentId`);--> statement-breakpoint
CREATE INDEX `calls_started_idx` ON `calls` (`startedAt`);--> statement-breakpoint
CREATE INDEX `calls_band_idx` ON `calls` (`band`);--> statement-breakpoint
CREATE INDEX `clients_org_idx` ON `clients` (`orgId`);--> statement-breakpoint
CREATE INDEX `clusters_org_idx` ON `clusters` (`orgId`);--> statement-breakpoint
CREATE INDEX `clusters_agent_idx` ON `clusters` (`agentId`);--> statement-breakpoint
CREATE INDEX `evals_call_idx` ON `evaluations` (`callId`);--> statement-breakpoint
CREATE INDEX `evals_org_idx` ON `evaluations` (`orgId`);--> statement-breakpoint
CREATE INDEX `ftags_call_idx` ON `failure_tags` (`callId`);--> statement-breakpoint
CREATE INDEX `ftags_cluster_idx` ON `failure_tags` (`clusterId`);--> statement-breakpoint
CREATE INDEX `ftags_org_idx` ON `failure_tags` (`orgId`);--> statement-breakpoint
CREATE INDEX `incidents_org_idx` ON `incidents` (`orgId`);--> statement-breakpoint
CREATE INDEX `incidents_agent_idx` ON `incidents` (`agentId`);--> statement-breakpoint
CREATE INDEX `integrations_org_idx` ON `integrations` (`orgId`);--> statement-breakpoint
CREATE INDEX `invites_org_idx` ON `invites` (`orgId`);--> statement-breakpoint
CREATE INDEX `job_runs_kind_idx` ON `job_runs` (`kind`);--> statement-breakpoint
CREATE INDEX `jobs_status_idx` ON `jobs` (`status`);--> statement-breakpoint
CREATE INDEX `kp_org_idx` ON `knowledge_packs` (`orgId`);--> statement-breakpoint
CREATE INDEX `kp_agent_idx` ON `knowledge_packs` (`agentId`);--> statement-breakpoint
CREATE INDEX `memberships_org_idx` ON `memberships` (`orgId`);--> statement-breakpoint
CREATE INDEX `memberships_user_idx` ON `memberships` (`userId`);--> statement-breakpoint
CREATE INDEX `notif_org_idx` ON `notifications` (`orgId`);--> statement-breakpoint
CREATE INDEX `outbox_org_idx` ON `outbox` (`orgId`);--> statement-breakpoint
CREATE INDEX `overrides_eval_idx` ON `overrides` (`evaluationId`);--> statement-breakpoint
CREATE INDEX `overrides_org_idx` ON `overrides` (`orgId`);--> statement-breakpoint
CREATE INDEX `pw_resets_user_idx` ON `password_resets` (`userId`);--> statement-breakpoint
CREATE INDEX `reports_org_idx` ON `reports` (`orgId`);--> statement-breakpoint
CREATE INDEX `reports_client_idx` ON `reports` (`clientId`);--> statement-breakpoint
CREATE INDEX `scenarios_suite_idx` ON `scenarios` (`suiteId`);--> statement-breakpoint
CREATE INDEX `scenarios_org_idx` ON `scenarios` (`orgId`);--> statement-breakpoint
CREATE INDEX `sessions_user_idx` ON `sessions` (`userId`);--> statement-breakpoint
CREATE INDEX `results_run_idx` ON `test_results` (`runId`);--> statement-breakpoint
CREATE INDEX `results_org_idx` ON `test_results` (`orgId`);--> statement-breakpoint
CREATE INDEX `runs_suite_idx` ON `test_runs` (`suiteId`);--> statement-breakpoint
CREATE INDEX `runs_org_idx` ON `test_runs` (`orgId`);--> statement-breakpoint
CREATE INDEX `suites_org_idx` ON `test_suites` (`orgId`);--> statement-breakpoint
CREATE INDEX `suites_agent_idx` ON `test_suites` (`agentId`);--> statement-breakpoint
CREATE INDEX `turns_call_idx` ON `turns` (`callId`);--> statement-breakpoint
CREATE INDEX `turns_org_idx` ON `turns` (`orgId`);--> statement-breakpoint
CREATE INDEX `usage_org_idx` ON `usage_events` (`orgId`);--> statement-breakpoint
CREATE INDEX `wh_events_agent_ext_idx` ON `webhook_events` (`agentId`,`externalEventId`);--> statement-breakpoint
CREATE INDEX `webhooks_org_idx` ON `webhooks_in` (`orgId`);--> statement-breakpoint
CREATE INDEX `webhooks_agent_idx` ON `webhooks_in` (`agentId`);