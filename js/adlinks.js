/* "adlinks": the small cross-promo link under the elapsed time on the home tab.
   AD_URL returns one random ad as JSON: { id, icon, text, link }.
   So the ad is in place before the first paint (no pop-in), each open shows the ad fetched on the
   previous open: it is read synchronously from localStorage, icon included as a data URL. A fresh
   ad is then fetched in the background and saved for next time. Only on the very first open,
   with nothing saved yet, is the fetched ad shown straight away (faded in). */
const AD_URL = 'https://smartazanclock.com/ad';
const AD_KEY = 'adlink';

function readSavedAd() {
    try {
        const ad = JSON.parse(localStorage.getItem(AD_KEY));
        return ad && typeof ad.text === 'string' && /^https:\/\//.test(ad.link || '') ? ad : null;
    } catch (e) { return null; }
}

function showAd(ad, fadeIn) {
    const link = document.getElementById('adlink');
    link.href = ad.link;
    link.title = ad.link.replace(/^https:\/\//, '');
    const logo = document.getElementById('adlinkLogo');
    if (ad.icon) { logo.src = ad.icon; logo.style.display = ''; }
    else logo.style.display = 'none';
    document.getElementById('adlinkText').textContent = ad.text;
    if (fadeIn) {
        link.style.opacity = '0';
        link.style.transition = 'opacity 0.25s ease';
        link.style.display = '';
        requestAnimationFrame(() => requestAnimationFrame(() => { link.style.opacity = ''; }));
    } else {
        link.style.display = '';
    }
}

/* the icon as a data URL, so the next open needs no network for it */
async function iconToDataUrl(url) {
    if (!/^https:\/\//.test(url || '')) return '';
    try {
        const res = await fetch(url, { cache: 'no-cache', signal: AbortSignal.timeout(5000) }); /* revalidate: a changed icon at the same URL is picked up */
        if (!res.ok) return '';
        const blob = await res.blob();
        return await new Promise((resolve) => {
            const reader = new FileReader();
            reader.onload = () => resolve(reader.result);
            reader.onerror = () => resolve('');
            reader.readAsDataURL(blob);
        });
    } catch (e) { return ''; }
}

async function fetchNextAd() {
    try {
        const res = await fetch(AD_URL, { cache: 'no-store', signal: AbortSignal.timeout(5000) });
        if (!res.ok) return null;
        const ad = await res.json();
        if (!ad || typeof ad.text !== 'string' || !/^https:\/\//.test(ad.link || '')) return null;
        const saved = { link: ad.link, text: ad.text, icon: await iconToDataUrl(ad.icon) };
        try { localStorage.setItem(AD_KEY, JSON.stringify(saved)); } catch (e) { /* not persisted */ }
        return saved;
    } catch (e) { return null; } /* offline or timed out */
}

document.addEventListener('DOMContentLoaded', async () => {
    if (!document.getElementById('adlink')) return;
    const saved = readSavedAd();
    if (saved) showAd(saved, false);
    const next = await fetchNextAd();
    if (!saved && next) showAd(next, true);
});
