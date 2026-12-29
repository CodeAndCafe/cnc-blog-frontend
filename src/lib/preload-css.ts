const preloadedStylesheets = new Map<string, Promise<void>>();

/**
 * Warm route-specific stylesheet URLs in parallel with client SPA loaders
 * using `<link rel="preload" as="style">`.
 */
export function preloadRouteStylesheets(
  hrefs: readonly string[],
  maxWaitMs = 250,
): Promise<void> {
  if (typeof document === 'undefined' || !hrefs.length) {
    return Promise.resolve();
  }

  const tasks: Promise<void>[] = [];
  for (const rawHref of hrefs) {
    const href = (rawHref || '').trim();
    if (!href) continue;

    const existingPromise = preloadedStylesheets.get(href);
    if (existingPromise) {
      tasks.push(existingPromise);
      continue;
    }

    let alreadyPresent = false;
    const links = document.head.querySelectorAll('link');
    for (let i = 0; i < links.length; i += 1) {
      const link = links[i];
      const attrHref = link.getAttribute('href');
      if (
        attrHref === href &&
        (link.rel === 'stylesheet' ||
          (link.rel === 'preload' && link.as === 'style'))
      ) {
        alreadyPresent = true;
        break;
      }
    }

    if (alreadyPresent) {
      const resolved = Promise.resolve();
      preloadedStylesheets.set(href, resolved);
      tasks.push(resolved);
      continue;
    }

    const promise = new Promise<void>((resolve) => {
      const link = document.createElement('link');
      link.rel = 'preload';
      link.as = 'style';
      link.href = href;

      let settled = false;
      const done = () => {
        if (settled) return;
        settled = true;
        resolve();
      };

      link.addEventListener('load', done, { once: true });
      link.addEventListener('error', done, { once: true });
      window.setTimeout(done, 4000);
      document.head.appendChild(link);
    });

    preloadedStylesheets.set(href, promise);
    tasks.push(promise);
  }

  if (tasks.length === 0) {
    return Promise.resolve();
  }

  const allDone = Promise.all(tasks).then(() => undefined);
  if (maxWaitMs <= 0) {
    return allDone;
  }

  return new Promise<void>((resolve) => {
    const timer = window.setTimeout(resolve, maxWaitMs);
    void allDone.finally(() => {
      window.clearTimeout(timer);
      resolve();
    });
  });
}
