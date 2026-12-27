export const MAX_INGEST_BODY_BYTES = 128 * 1024; // 128KB

export class PayloadTooLargeError extends Error {
  constructor(limitBytes: number) {
    super(`Payload exceeds the ${limitBytes}-byte (128KB) limit.`);
    this.name = "PayloadTooLargeError";
  }
}

/**
 * Reads a Request body as UTF-8 while strictly enforcing `maxBytes` across both
 * the Content-Length header and actual streamed chunks (protects against chunked DoS).
 */
export async function readBoundedTextBody(
  request: Request,
  maxBytes = MAX_INGEST_BODY_BYTES
): Promise<string> {
  const contentLengthHeader = request.headers.get("content-length");
  if (contentLengthHeader) {
    const declared = Number(contentLengthHeader);
    if (Number.isFinite(declared) && declared > maxBytes) {
      throw new PayloadTooLargeError(maxBytes);
    }
  }

  if (!request.body) {
    return "";
  }

  const reader = request.body.getReader();
  const chunks: Uint8Array[] = [];
  let totalBytes = 0;

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    if (!value) continue;

    totalBytes += value.byteLength;
    if (totalBytes > maxBytes) {
      await reader.cancel().catch(() => undefined);
      throw new PayloadTooLargeError(maxBytes);
    }
    chunks.push(value);
  }

  const combined = new Uint8Array(totalBytes);
  let offset = 0;
  for (const chunk of chunks) {
    combined.set(chunk, offset);
    offset += chunk.byteLength;
  }

  return new TextDecoder("utf-8").decode(combined);
}
