// Gør spillet til en app: det virker uden net, og nye versioner hentes af sig selv.
if ('serviceWorker' in navigator) {
  const had = !!navigator.serviceWorker.controller;
  // En ny version tages i brug med det samme, hvis man ikke er begyndt at spille. Ellers næste gang.
  navigator.serviceWorker.addEventListener('controllerchange', () => { if (had && !document.getElementById('intro').hidden) location.reload(); });
  navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' }).then(r => had && r.update()).catch(() => {});
}
navigator.storage?.persist?.().catch(() => {});
