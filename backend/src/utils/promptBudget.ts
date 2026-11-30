/**
 * Fits file contents into a character budget so a prompt stays within the
 * provider's per-minute token limit. Files are taken in the order given.
 */
export function packFiles(
  files: Array<[string, string]>,
  totalChars: number,
  perFileChars: number,
  focusTerm?: string
): { block: string; included: string[]; omitted: string[] } {
  const parts: string[] = [];
  const included: string[] = [];
  const omitted: string[] = [];
  let used = 0;

  for (const [filePath, content] of files) {
    const room = Math.min(perFileChars, totalChars - used - filePath.length - 10);
    if (room < 200) {
      omitted.push(filePath);
      continue;
    }

    let excerpt = content;
    if (content.length > room) {
      // Keep the part around the focus term, otherwise the top of the file
      const hit = focusTerm ? content.indexOf(focusTerm) : -1;
      const start = hit > room / 2 ? hit - Math.floor(room / 2) : 0;
      excerpt = `${content.slice(start, start + room)}\n[...excerpt]`;
    }

    const part = `=== ${filePath} ===\n${excerpt}`;
    parts.push(part);
    included.push(filePath);
    used += part.length + 2;
  }

  return { block: parts.join('\n\n'), included, omitted };
}
