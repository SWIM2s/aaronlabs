// Face ID and Touch ID in the browser. passkeys.php checks the answers. Without this script the password still works.
{
const agent = navigator.userAgent, touch = navigator.maxTouchPoints > 1;
// iPads say they are Macs, and have either Face ID or Touch ID
const [way, device] = /iPhone|iPod/.test(agent) ? ['Face ID', 'iPhone']
  : /iPad/.test(agent) || /Mac/.test(agent) && touch ? ['Face ID or Touch ID', 'iPad']
  : /Mac/.test(agent) ? ['Touch ID', 'Mac']
  : /Android/.test(agent) ? ['fingerprint or face', 'Android'] : ['a passkey', /Windows/.test(agent) ? 'Windows' : 'Computer'];
// Which passkey this browser used last. With it, the page knows that Face ID is already on here
const mine = { get() { try { return localStorage.getItem('lab-passkey') } catch {} }, set(id) { try { localStorage.setItem('lab-passkey', id) } catch {} } };
const title = text => text[0].toUpperCase() + text.slice(1);

const pack = buffer => btoa(String.fromCharCode(...new Uint8Array(buffer))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const unpack = text => Uint8Array.from(atob(text.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));

const signed = document.querySelector('[data-face=add]') !== null;
document.querySelectorAll('[data-way]').forEach(n => n.textContent = n.matches('h2, [data-on] *') ? title(way) : way);

const ask = async (form, question) => {
  const challenge = unpack(question), rp = form.dataset.site;
  if (form.dataset.face === 'face') {
    const { rawId, response } = await navigator.credentials.get({ publicKey: { challenge, rpId: rp, userVerification: 'required', timeout: 120000 } });
    return { id: rawId, client: response.clientDataJSON, device: response.authenticatorData, signature: response.signature };
  }
  const { person, known } = JSON.parse(form.dataset.setup);
  const { rawId, response } = await navigator.credentials.create({ publicKey: {
    challenge, rp: { id: rp, name: 'aaronlab' }, user: { id: unpack(person), name: 'aaronlab', displayName: 'Aaron' },
    pubKeyCredParams: [{ type: 'public-key', alg: -7 }, { type: 'public-key', alg: -257 }],
    excludeCredentials: known.map(id => ({ type: 'public-key', id: unpack(id) })),
    authenticatorSelection: { authenticatorAttachment: 'platform', residentKey: 'required', requireResidentKey: true, userVerification: 'required' },
    attestation: 'none', timeout: 120000,
  } });
  return { id: rawId, client: response.clientDataJSON, device: response.getAuthenticatorData(), public: response.getPublicKey() };
};

const start = form => {
  let fresh = Date.now(), busy = false;
  const button = form.querySelector('button'), note = form.querySelector('.notice');
  const say = text => { note.textContent = text; note.hidden = !text };
  // A question is good for ten minutes. Safari wants Face ID to follow the tap at once, so a new one is fetched ahead
  const renew = async () => {
    if (document.hidden || busy || Date.now() - fresh < 240000) return;
    try { const r = await fetch('/signin/?question', { cache: 'no-store' }); if (r.ok) { form.dataset.question = await r.text(); fresh = Date.now() } } catch {}
  };
  setInterval(renew, 30000);
  document.addEventListener('visibilitychange', renew);
  addEventListener('pageshow', event => { if (event.persisted) location.reload() });

  form.addEventListener('submit', async event => {
    event.preventDefault();
    if (busy) return;
    busy = true; say(''); button.setAttribute('aria-disabled', 'true');
    try {
      const answer = await ask(form, form.dataset.question);
      const add = (name, value) => { const f = lab.el('input'); f.type = 'hidden'; f.name = name; f.value = value; form.append(f) };
      Object.entries(answer).forEach(([name, value]) => add(name, pack(value)));
      add('name', device);
      mine.set(pack(answer.id));
      form.submit();
    } catch (error) {
      busy = false; button.removeAttribute('aria-disabled');
      say(error.name === 'InvalidStateError' ? `${title(way)} is already on for this device. You can use it the next time you sign in.`
        : error.name === 'NotAllowedError' ? (signed ? 'It was not turned on. You can try again.' : 'That was cancelled. Try again, or use your password.')
        : 'That does not work in this browser. Please use your password.');
    }
  });
  form.hidden = false;
};

const form = document.querySelector('[data-face]');
if (form && window.PublicKeyCredential) {
  if (!signed) start(form);
  // Only offered where the device itself can check a face or a finger
  else if (window.AuthenticatorAttestationResponse?.prototype.getPublicKey) PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable().then(can => {
    if (!can) return;
    document.querySelector('[data-none]').hidden = true;
    if (JSON.parse(form.dataset.setup).known.includes(mine.get())) { document.querySelector('[data-on]').hidden = false; return; }
    document.querySelector('[data-can]').hidden = false;
    start(form);
  }).catch(() => {});
}
}
