/** Real-time co-editing is switched on with NEXT_PUBLIC_REALTIME=1 (inlined at build time). */
export function isRealtimeEnabled(): boolean {
  return process.env.NEXT_PUBLIC_REALTIME === "1";
}
