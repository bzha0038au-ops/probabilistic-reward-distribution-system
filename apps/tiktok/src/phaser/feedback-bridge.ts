export type PhaserFeedbackKind = "spark" | "reveal";

type FeedbackHandler = (kind: PhaserFeedbackKind) => void;

let handler: FeedbackHandler | null = null;

export function registerPhaserFeedback(next: FeedbackHandler | null): void {
  handler = next;
}

export function requestPhaserFeedback(kind: PhaserFeedbackKind): void {
  handler?.(kind);
}
