/**
 * The repo name becomes a folder under `.repos`, which gets deleted and
 * re-created on clone, so it must never resolve anywhere else.
 */
export class InvalidRepoUrlError extends Error {
  constructor(repoUrl: unknown) {
    super(`Invalid repository URL: ${String(repoUrl).slice(0, 200)}`);
    this.name = 'InvalidRepoUrlError';
  }
}

export function getRepoName(repoUrl: unknown): string {
  if (typeof repoUrl !== 'string') throw new InvalidRepoUrlError(repoUrl);

  const lastSegment = repoUrl.trim().replace(/\/+$/, '').split('/').pop() || '';
  const name = lastSegment.replace(/\.git$/, '');

  // A trailing dot is rejected because Windows strips it, which also covers "." and "..".
  if (!/^[A-Za-z0-9._-]+$/.test(name) || name.endsWith('.')) {
    throw new InvalidRepoUrlError(repoUrl);
  }

  return name;
}
