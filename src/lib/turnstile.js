// Cloudflare Turnstile (spam check for the feedback form). Its script is loaded only when the
// form is opened, not with the app.
const SCRIPT = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
let loading = null;

export function loadTurnstile() {
  loading ??= new Promise((resolve, reject) => {
    const s = document.createElement('script');
    s.src = SCRIPT;
    s.async = true;
    s.onload = () => (window.turnstile ? resolve(window.turnstile) : reject(new Error('turnstile')));
    s.onerror = () => { loading = null; s.remove(); reject(new Error('turnstile')); };
    document.head.append(s);
  });
  return loading;
}
