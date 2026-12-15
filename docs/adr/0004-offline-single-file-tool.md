# 0004 Konfigurator als eine Offline-HTML-Datei

**Status:** angenommen (14.12.2026)

Der Konfigurator wird mit Vite + TypeScript gebaut und mit `vite-plugin-singlefile` zu `balkon-konfigurator.html` gebündelt, inklusive three.js. Die Datei liegt im Repo und läuft ohne Internet per Doppelklick.

**Folgen:** Nach Codeänderungen `npm run build` ausführen und die HTML-Datei mit committen. Varianten werden im Browser (localStorage) gespeichert und als JSON exportiert, Pläne und Materiallisten erzeugt `npm run export` reproduzierbar.
