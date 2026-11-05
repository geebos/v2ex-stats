function findAvatarUrl(doc: Document, homepage: string, username: string): string | undefined {
  const avatars = Array.from(doc.querySelectorAll<HTMLImageElement>('img.avatar'));
  const avatar = avatars.find(image => {
    const href = image.closest('a')?.getAttribute('href');
    if (!href) return false;
    try {
      return new URL(href, homepage).pathname === `/member/${username}`;
    } catch {
      return false;
    }
  }) ?? doc.querySelector<HTMLImageElement>('#Rightbar .box img.avatar');
  const src = avatar?.getAttribute('src')?.trim();
  if (!src) return undefined;
  try {
    const url = new URL(src, homepage);
    return ['https:', 'http:'].includes(url.protocol) ? url.href : undefined;
  } catch {
    return undefined;
  }
}

export async function getAnnualSummaryAvatarUrl(username: string): Promise<string | undefined> {
  const homepage = new URL('/', window.location.origin).href;
  try {
    if (window.location.pathname === '/') {
      return findAvatarUrl(document, homepage, username);
    }
    const response = await fetch(homepage, {
      credentials: 'same-origin',
      signal: AbortSignal.timeout(5000),
    });
    if (!response.ok) return undefined;
    const doc = new DOMParser().parseFromString(await response.text(), 'text/html');
    return findAvatarUrl(doc, homepage, username);
  } catch {
    return undefined;
  }
}
