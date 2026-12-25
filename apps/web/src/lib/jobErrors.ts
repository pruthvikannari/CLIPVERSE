/**
 * Translates technical worker/pipeline errors into simple, user-friendly explanations.
 */
export function explainJobFailure(rawError?: string | null, status?: string): string {
  if (!rawError) {
    return status === 'cancelled'
      ? 'This job was cancelled before it finished.'
      : 'Something interrupted this video job. Try running it again.';
  }

  const lower = rawError.toLowerCase();
  if (lower.includes('timeout') || lower.includes('timed out')) {
    return 'The video took too long to process and timed out. Try a shorter clip or retry.';
  }
  if (lower.includes('403') || lower.includes('private') || lower.includes('unavailable') || lower.includes('drm')) {
    return 'This video is private, age-restricted, or unavailable to download.';
  }
  if (lower.includes('quota') || lower.includes('storage') || lower.includes('limit')) {
    return 'Storage or usage limit was reached. Free up space in Clips Library and retry.';
  }
  if (lower.includes('api key') || lower.includes('unauthorized') || lower.includes('401')) {
    return 'Your AI provider key is missing or invalid. Check your key in Connections.';
  }
  if (lower.includes('ffmpeg') || lower.includes('codec') || lower.includes('format')) {
    return 'The video format could not be processed. Try a standard MP4 or YouTube link.';
  }
  if (lower.includes('network') || lower.includes('fetch') || lower.includes('econn')) {
    return 'A temporary network error interrupted processing. Tap Retry to try again.';
  }

  return 'Processing hit an unexpected error. Tap Retry to run this job again.';
}
