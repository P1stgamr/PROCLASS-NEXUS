export function apiErrorMessage(error: unknown): string {
  const data = (error as { data?: { error?: unknown } } | null)?.data;
  return typeof data?.error === 'string'
    ? data.error
    : 'সংযোগ করা যায়নি। Internet দেখে আবার চেষ্টা করুন।';
}
