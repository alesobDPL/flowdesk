ALTER TABLE "requests" DROP CONSTRAINT "requests_status_check";--> statement-breakpoint
ALTER TABLE "requests" ADD CONSTRAINT "requests_status_check" CHECK ("requests"."status" in ('pending_approval', 'needs_info', 'rejected', 'approved', 'in_progress', 'completed', 'cancelled'));--> statement-breakpoint
ALTER TABLE "request_events" DROP CONSTRAINT "request_events_type_check";--> statement-breakpoint
ALTER TABLE "request_events" DROP CONSTRAINT "request_events_from_status_check";--> statement-breakpoint
ALTER TABLE "request_events" DROP CONSTRAINT "request_events_to_status_check";--> statement-breakpoint
ALTER TABLE "request_events" ADD CONSTRAINT "request_events_type_check" CHECK ("request_events"."type" in ('created', 'info_requested', 'resubmitted', 'approved', 'rejected', 'assigned', 'released', 'completed', 'cancelled'));--> statement-breakpoint
ALTER TABLE "request_events" ADD CONSTRAINT "request_events_from_status_check" CHECK ("request_events"."from_status" in ('pending_approval', 'needs_info', 'rejected', 'approved', 'in_progress', 'completed', 'cancelled'));--> statement-breakpoint
ALTER TABLE "request_events" ADD CONSTRAINT "request_events_to_status_check" CHECK ("request_events"."to_status" in ('pending_approval', 'needs_info', 'rejected', 'approved', 'in_progress', 'completed', 'cancelled'));