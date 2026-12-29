const theme = (name) => `rgb(var(--${name}) / <alpha-value>)`;
module.exports = {
  content: ['./index.html', './App.tsx', './index.tsx', './components/**/*.tsx', './admin/**/*.tsx'],
  // Site colours. Their values for each theme are at the top of index.css.
  theme: { extend: { colors: Object.fromEntries(['page', 'ink', 'name', 'line', 'card', 'cardhover', 'tile', 'accent', 'button', 'buttonhover', 'onbutton', 'marker', 'griffity'].map((n) => [n, theme(n)])) } },
};
