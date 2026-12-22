import { isApiError, isUnreachable } from "@/lib/api/errors";

export function recoveryError(error: unknown): string {
  if (isUnreachable(error))
    return "We can't reach SearchScribe right now. Check your internet connection, or try again in a few minutes.";
  if (isApiError(error)) {
    if (error.status === 429)
      return "Too many requests. Wait a few minutes and try again.";
    if (error.status === 503)
      return "Account emails are unavailable right now. Try again later. If you use Google, log in with Google.";
  }
  return "Could not complete this request. Check your connection and try again.";
}
