import { z } from "zod";
import { INBOX_EMAIL_MAX } from "./inbox-contract";

// Shared validation for the help-bubble. Lives in its own module so the
// client widget and the API route agree on the shape.
export const FEEDBACK_TYPES = ["bug", "feedback", "question"] as const;
export type FeedbackType = (typeof FEEDBACK_TYPES)[number];

// The help bubble's optional reply address. Same rule as the WitUS Inbox's `submitter_email`
// (zod email, 255 cap; src/lib/inbox-contract.ts), so an address the Inbox would refuse is
// caught here with a message the visitor can act on. Until 2026-12-09 the cap was 320, so a
// 256 to 320 character address was accepted here and refused by the Inbox.
export const CONTACT_EMAIL_MESSAGE = `Enter a valid email address of ${INBOX_EMAIL_MAX} characters or fewer, or leave it blank.`;
export const contactEmailSchema = z
  .string()
  .trim()
  .email(CONTACT_EMAIL_MESSAGE)
  .max(INBOX_EMAIL_MAX, CONTACT_EMAIL_MESSAGE)
  .optional()
  .or(z.literal(""));

export const attachmentSchema = z.object({
  url: z.string().url().max(2000),
  kind: z.enum(["image", "video"]),
});

export const feedbackInputSchema = z.object({
  type: z.enum(FEEDBACK_TYPES),
  message: z.string().trim().min(1, "Message is required").max(5000),
  // Captured client-side; both optional so a paranoid browser blocking
  // navigator/location can still submit.
  pageUrl: z.string().trim().max(2000).optional(),
  userAgent: z.string().trim().max(1000).optional(),
  // Only used for logged-out submissions so we can reply.
  contactEmail: contactEmailSchema,
  // Screenshots / screen recordings, already uploaded to Cloudinary.
  attachments: z.array(attachmentSchema).max(5).optional(),
});

export type FeedbackInput = z.infer<typeof feedbackInputSchema>;

const TYPE_LABELS: Record<FeedbackType, string> = {
  bug: "Bug report",
  feedback: "Feedback",
  question: "Question",
};

export function feedbackTypeLabel(type: FeedbackType): string {
  return TYPE_LABELS[type];
}
