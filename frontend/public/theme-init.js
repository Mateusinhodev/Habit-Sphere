// Aplica o tema salvo antes da primeira pintura, para a tela não piscar.
// Fica em arquivo próprio porque a política de segurança (CSP) não permite script dentro do HTML.
try {
  var t = localStorage.getItem('hs-theme');
  if (t === 'light' || t === 'dark') document.documentElement.dataset.theme = t;
  if (t === 'light') document.querySelector('meta[name="theme-color"]').setAttribute('content', '#f3f0fb');
} catch (e) {}
