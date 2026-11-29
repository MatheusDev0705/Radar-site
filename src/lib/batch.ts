/**
 * Divide uma lista em lotes para envio, limitados pela quantidade e pelo tamanho em
 * bytes do JSON. Um item que sozinho passa do limite vai num lote só dele.
 */
export function batchBySize<T>(items: T[], maxCount: number, maxBytes: number): T[][] {
  const encoder = new TextEncoder();
  const batches: T[][] = [];
  let batch: T[] = [];
  let size = 2; // os colchetes da lista
  for (const item of items) {
    const bytes = encoder.encode(JSON.stringify(item)).byteLength + 1; // a vírgula
    if (batch.length > 0 && (batch.length >= maxCount || size + bytes > maxBytes)) {
      batches.push(batch);
      batch = [];
      size = 2;
    }
    batch.push(item);
    size += bytes;
  }
  if (batch.length > 0) batches.push(batch);
  return batches;
}
