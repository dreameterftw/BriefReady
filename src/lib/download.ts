export function downloadText(filename: string, text: string, type = 'text/markdown') {
  const url = URL.createObjectURL(new Blob([text], { type: `${type};charset=utf-8` }));
  const a = Object.assign(document.createElement('a'), { href: url, download: filename });
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/** Remove everything BriefReady keeps in this browser (theme, AI preference). */
export function clearLocalData(): number {
  let n = 0;
  try {
    for (const k of Object.keys(localStorage)) {
      if (k.startsWith('briefready:')) {
        localStorage.removeItem(k);
        n++;
      }
    }
  } catch {
    /* storage unavailable */
  }
  return n;
}
