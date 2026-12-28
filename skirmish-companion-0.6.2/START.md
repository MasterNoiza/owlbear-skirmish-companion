# Codex — einmaliger Startauftrag

Lies die projektspezifische AGENTS.md und PROJECT.md. Entwickle ausschließlich Meilenstein 0.1 (technische Basis, Token Manager und Unit Cards).

Ziel: Ein schlanker, lokal startbarer und über eine Manifest-URL installierbarer Owlbear-Rodeo-Prototyp, mit dem sich Marker und Zustände an echten Modell-Tokens verwalten und per Kontextmenü kompakte Statblocks öffnen und bearbeiten lassen.

- Prüfe den Repository-Stand und die relevante offizielle Owlbear-SDK-Dokumentation bzw. die verfügbaren SDK-Typen. Nutze ein kleines geeignetes TypeScript-Frontend. Lege die notwendigen Build-, Start- und Testdateien an.
- Implementiere die Anforderungen und Abnahmekriterien aus PROJECT.md, Abschnitte 2, 3 und die dafür relevante Datenhaltung aus Abschnitt 7. Nutze fiktive manuell erzeugte Testdaten; die offizielle Spieldatenbank ist nicht Teil dieses Auftrags.
- Zeige Marker und Zustände am Token an und verwalte diese über native Kontextmenüeinträge bzw. einen kompakten, dort erreichbaren Controls-Popover. Das Statblock-Fenster muss direkt vom Token erreichbar und per X schließbar sein.
- Battle Manager, Dice Roller und Warband Library nicht implementieren. Kein Backend, keine Spielregelautomatik, kein externes Deployment.
- Prüfe die für 0.1 relevanten Zustandsoperationen, Persistenz-/Importgrenzen soweit vorhanden, UI und Build. Ein kleiner isolierter Demo-/Mockmodus kann helfen, ist aber kein Ersatz für einen Test im echten Owlbear-Raum. Führe mögliche Prüfungen tatsächlich durch; fehlende Umgebung/Anmeldung ist kein Grund, ein bestandenes Live-Ergebnis zu behaupten.
- Erstelle eine kurze README mit den konkreten Voraussetzungen, Befehlen zum Starten, Testen, Bauen und der verwendeten Manifest-URL bzw. dem lokalen Installationsweg. Ergänze einen kompakten manuellen Testablauf für zwei Owlbear-Clients, insbesondere Zustandssynchronisation und Rechte.
- Triff kleine, reversible Entscheidungen selbst; kennzeichne sie. Falls eine materielle Voraussetzung fehlt, frage konkret nach oder dokumentiere den Blocker. Behebe gefundene Fehler im Rahmen des Milestones und ende mit einem überprüfbaren Status, nicht mit bloßen Implementierungsversprechen.

Fertig ist 0.1, wenn der lokale Build erfolgreich ist, die relevanten Tests durchlaufen, alle Funktionen von Abschnitt 2/3 entweder überprüft sind oder klar als noch manuell zu verifizieren ausgewiesen werden, und ich den Prototyp anhand der Anleitung selbst in Owlbear testen kann. Stoppe danach. Kein Push oder Hosting ohne gesonderten Auftrag.
