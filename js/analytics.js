// Cola de Vercel Web Analytics: guarda las llamadas a window.va hasta que cargue
// /_vercel/insights/script.js. Archivo aparte (no <script> en línea) para la CSP.
window.va = window.va || function () { (window.vaq = window.vaq || []).push(arguments); };
