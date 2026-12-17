CREATE TABLE `generated_exercise_concepts` (
	`exercise_id` text NOT NULL,
	`concept_id` text NOT NULL,
	`weight` real NOT NULL,
	`is_primary` integer NOT NULL,
	PRIMARY KEY(`exercise_id`, `concept_id`),
	FOREIGN KEY (`exercise_id`) REFERENCES `generated_exercises`(`id`) ON UPDATE no action ON DELETE cascade,
	CONSTRAINT "generated_exercise_concepts_is_primary" CHECK("generated_exercise_concepts"."is_primary" IN (0, 1)),
	CONSTRAINT "generated_exercise_concepts_weight" CHECK("generated_exercise_concepts"."weight" > 0 AND "generated_exercise_concepts"."weight" <= 1)
);
--> statement-breakpoint
CREATE INDEX `generated_exercise_concepts_concept` ON `generated_exercise_concepts` (`concept_id`);--> statement-breakpoint
CREATE TABLE `generated_exercises` (
	`id` text PRIMARY KEY NOT NULL,
	`learner_id` text NOT NULL,
	`job_id` text NOT NULL,
	`type` text NOT NULL,
	`difficulty` integer NOT NULL,
	`lesson_id` text NOT NULL,
	`prompt` text NOT NULL,
	`code` text,
	`estimated_seconds` integer NOT NULL,
	`spec_json` text NOT NULL,
	`public_spec_json` text NOT NULL,
	`leak_fingerprints_json` text NOT NULL,
	`hints_json` text NOT NULL,
	`explanation` text NOT NULL,
	`concepts_json` text NOT NULL,
	`misconception_ids_json` text DEFAULT '[]' NOT NULL,
	`status` text DEFAULT 'draft' NOT NULL,
	`verification_json` text NOT NULL,
	`dedupe_signature` text NOT NULL,
	`content_hash` text NOT NULL,
	`ai_call_id` text,
	`task_version` integer NOT NULL,
	`base_version` integer NOT NULL,
	`model` text,
	`served_count` integer DEFAULT 0 NOT NULL,
	`report_count` integer DEFAULT 0 NOT NULL,
	`created_at` integer NOT NULL,
	`status_changed_at` integer NOT NULL,
	FOREIGN KEY (`learner_id`) REFERENCES `learners`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`job_id`) REFERENCES `generation_jobs`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`ai_call_id`) REFERENCES `ai_calls`(`id`) ON UPDATE no action ON DELETE no action,
	CONSTRAINT "generated_exercises_status" CHECK("generated_exercises"."status" IN ('draft', 'auto_verified', 'trusted', 'flagged', 'quarantined')),
	CONSTRAINT "generated_exercises_difficulty" CHECK("generated_exercises"."difficulty" BETWEEN 1 AND 5),
	CONSTRAINT "generated_exercises_estimated_seconds" CHECK("generated_exercises"."estimated_seconds" BETWEEN 5 AND 3600),
	CONSTRAINT "generated_exercises_spec_json" CHECK(json_valid("generated_exercises"."spec_json")),
	CONSTRAINT "generated_exercises_public_spec_json" CHECK(json_valid("generated_exercises"."public_spec_json")),
	CONSTRAINT "generated_exercises_leak_fingerprints_json" CHECK(json_valid("generated_exercises"."leak_fingerprints_json")),
	CONSTRAINT "generated_exercises_hints_json" CHECK(json_valid("generated_exercises"."hints_json")),
	CONSTRAINT "generated_exercises_concepts_json" CHECK(json_valid("generated_exercises"."concepts_json")),
	CONSTRAINT "generated_exercises_misconception_ids_json" CHECK(json_valid("generated_exercises"."misconception_ids_json")),
	CONSTRAINT "generated_exercises_verification_json" CHECK(json_valid("generated_exercises"."verification_json"))
);
--> statement-breakpoint
CREATE INDEX `generated_exercises_learner_status_lesson` ON `generated_exercises` (`learner_id`,`status`,`lesson_id`);--> statement-breakpoint
CREATE INDEX `generated_exercises_dedupe` ON `generated_exercises` (`dedupe_signature`);--> statement-breakpoint
CREATE TABLE `generation_jobs` (
	`id` text PRIMARY KEY NOT NULL,
	`learner_id` text NOT NULL,
	`request_json` text NOT NULL,
	`status` text DEFAULT 'queued' NOT NULL,
	`ai_call_ids_json` text DEFAULT '[]' NOT NULL,
	`produced_count` integer DEFAULT 0 NOT NULL,
	`accepted_count` integer DEFAULT 0 NOT NULL,
	`error_code` text,
	`created_at` integer NOT NULL,
	`finished_at` integer,
	FOREIGN KEY (`learner_id`) REFERENCES `learners`(`id`) ON UPDATE no action ON DELETE no action,
	CONSTRAINT "generation_jobs_status" CHECK("generation_jobs"."status" IN ('queued', 'generating', 'verifying', 'completed', 'failed', 'cancelled')),
	CONSTRAINT "generation_jobs_request_json" CHECK(json_valid("generation_jobs"."request_json")),
	CONSTRAINT "generation_jobs_ai_call_ids_json" CHECK(json_valid("generation_jobs"."ai_call_ids_json"))
);
--> statement-breakpoint
CREATE INDEX `generation_jobs_learner_status` ON `generation_jobs` (`learner_id`,`status`);--> statement-breakpoint
CREATE TABLE `mock_exam_items` (
	`id` text PRIMARY KEY NOT NULL,
	`mock_exam_id` text NOT NULL,
	`position` integer NOT NULL,
	`exercise_id` text NOT NULL,
	`status` text DEFAULT 'pending' NOT NULL,
	`attempt_id` text,
	FOREIGN KEY (`mock_exam_id`) REFERENCES `mock_exams`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`exercise_id`) REFERENCES `generated_exercises`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`attempt_id`) REFERENCES `attempts`(`id`) ON UPDATE no action ON DELETE no action,
	CONSTRAINT "mock_exam_items_status" CHECK("mock_exam_items"."status" IN ('pending', 'answered', 'unanswered')),
	CONSTRAINT "mock_exam_items_position" CHECK("mock_exam_items"."position" >= 0)
);
--> statement-breakpoint
CREATE UNIQUE INDEX `mock_exam_items_exam_position` ON `mock_exam_items` (`mock_exam_id`,`position`);--> statement-breakpoint
CREATE INDEX `mock_exam_items_exercise` ON `mock_exam_items` (`exercise_id`);--> statement-breakpoint
CREATE INDEX `mock_exam_items_attempt` ON `mock_exam_items` (`attempt_id`);--> statement-breakpoint
CREATE TABLE `mock_exams` (
	`id` text PRIMARY KEY NOT NULL,
	`learner_id` text NOT NULL,
	`course_id` text NOT NULL,
	`request_json` text NOT NULL,
	`status` text DEFAULT 'generating' NOT NULL,
	`generation_job_id` text,
	`count` integer NOT NULL,
	`time_limit_seconds` integer NOT NULL,
	`started_at` integer,
	`deadline_at` integer,
	`completed_at` integer,
	`error_code` text,
	`result_json` text,
	`created_at` integer NOT NULL,
	FOREIGN KEY (`learner_id`) REFERENCES `learners`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`generation_job_id`) REFERENCES `generation_jobs`(`id`) ON UPDATE no action ON DELETE no action,
	CONSTRAINT "mock_exams_status" CHECK("mock_exams"."status" IN ('generating', 'ready', 'in_progress', 'completed', 'failed', 'abandoned')),
	CONSTRAINT "mock_exams_count" CHECK("mock_exams"."count" BETWEEN 10 AND 20),
	CONSTRAINT "mock_exams_time_limit" CHECK("mock_exams"."time_limit_seconds" BETWEEN 600 AND 3600),
	CONSTRAINT "mock_exams_request_json" CHECK(json_valid("mock_exams"."request_json")),
	CONSTRAINT "mock_exams_result_json" CHECK("mock_exams"."result_json" IS NULL OR json_valid("mock_exams"."result_json"))
);
--> statement-breakpoint
CREATE INDEX `mock_exams_learner_status_created` ON `mock_exams` (`learner_id`,`status`,`created_at`);--> statement-breakpoint
CREATE UNIQUE INDEX `mock_exams_one_in_progress` ON `mock_exams` (`learner_id`) WHERE "mock_exams"."status" = 'in_progress';