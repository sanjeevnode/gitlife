// Links to other sites open in a new tab. Links between the pages of this site stay where they are.
// Set at the moment of the click, so it also works for links that a design makes later.
document.addEventListener('click', (event) => {
  const link = event.target.closest?.('a[href]');
  if (link && /^https?:$/.test(link.protocol) && link.host !== location.host) { link.target = '_blank'; link.rel = 'noopener'; }
}, true);
