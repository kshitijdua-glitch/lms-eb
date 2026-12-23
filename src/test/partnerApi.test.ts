import { describe, expect, it } from "vitest";
import { nextWebhookEvent } from "@/services/partnerApi";
import type { STBSubmission } from "@/types/lms";

const submission = (minutesAgo: number): STBSubmission =>
  ({
    id: "stb-1",
    partnerId: "lp-1",
    partnerName: "HDFC Bank",
    submittedAt: new Date(Date.now() - minutesAgo * 60000).toISOString(),
    status: "submitted",
    statusHistory: [],
  }) as unknown as STBSubmission;

describe("lender status updates", () => {
  it("moves a just-submitted application to under review after its waiting time", () => {
    expect(nextWebhookEvent(submission(1))?.status).toBe("under_review");
  });

  it("leaves an application older than 30 minutes untouched", () => {
    expect(nextWebhookEvent(submission(60 * 24 * 3))).toBeNull();
  });
});
