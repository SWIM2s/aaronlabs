// Opens the writing space with the private link. Without one, the sign-in page is the way in.
// The key comes after the #, so it never shows up in the server's log.
if (location.protocol === 'http:' && !['localhost', '127.0.0.1'].includes(location.hostname)) location.protocol = 'https:';

async function open() {
  if (!location.hash.startsWith('#key=')) {
    // write.js opens the document of this link after signing in
    if (location.hash) try { sessionStorage.setItem('write-open', location.hash) } catch {}
    location.replace('/signin/?to=/write/');
    return;
  }
  const key = location.hash.slice(5), say = document.getElementById('say');
  say.textContent = 'Opening …';
  try {
    const answer = await fetch('api.php', { method: 'POST', body: JSON.stringify({ do: 'open', key }) });
    if (answer.ok) { location.replace('/write/'); return; }
    say.textContent = answer.status === 403 ? 'This link no longer works. Reload the page to sign in with your password.' : 'The server did not answer properly. Please try the link again in a minute.';
  } catch { say.textContent = 'There is no connection right now. Please try the link again.'; }
  history.replaceState(null, '', '/write/');
}
// The page may already be open when the link is
addEventListener('hashchange', open);
open();
