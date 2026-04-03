/**
 * SSE channel manager — module-level client registry.
 *
 * LIMITATION: This implementation stores controllers in process memory, which
 * means it only works on a single Node.js instance. On Vercel (or any
 * multi-instance / Edge deployment) you must replace this with Upstash
 * pub/sub (e.g. @upstash/redis SUBSCRIBE / PUBLISH) so all instances share
 * the same channel. For local development and single-server assessment use,
 * the in-memory map is fine.
 */

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const clients = new Map<string, ReadableStreamDefaultController<any>>();

export function addClient(
  id: string,
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  controller: ReadableStreamDefaultController<any>
): void {
  clients.set(id, controller);
}

export function removeClient(id: string): void {
  clients.delete(id);
}

export type SSEEvent = Record<string, unknown> & { type: string };

export function broadcast(event: SSEEvent): void {
  const payload = `data: ${JSON.stringify(event)}\n\n`;
  for (const [id, controller] of clients) {
    try {
      controller.enqueue(payload);
    } catch {
      // Dead connection — remove silently
      clients.delete(id);
    }
  }
}
