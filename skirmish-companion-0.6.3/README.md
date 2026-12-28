# Owlbear Skirmish Companion 0.6.3

## Korrekturen in 0.6.3

- In Profilen und auf Terrain Cards funktionieren sowohl `-1,25` als auch `-1.25`. Das Speichern prüft Viertelzollschritte und die Profilgrenzen. Nur optionale Grenzen dürfen leer bleiben.
- Verweigert Owlbear eine Änderung, zeigt die Terrain Card die Fehlermeldung. Der Entwurf bleibt im offenen Fenster erhalten. Nach Prüfung der Rechte erneut **Save terrain** wählen.
- **Import JSON** erscheint im Warband Manager, sobald die veröffentlichte Armoury mit ihren Einheiten geladen ist. Bereits gespeicherte Warbands lassen sich auch ohne Armoury exportieren.
- **Items** und **Units** in der Armoury zeigen zunächst bis zu 50 Treffer. **Show more** erweitert die Liste um jeweils bis zu 50. Suche und Filter berücksichtigen den kompletten Katalog. Export und Veröffentlichung umfassen weiterhin alle Einträge.

**Beim Umstieg von 0.6.2** bitte manuell eingetippte Maße prüfen. Beispielsweise konnte aus `0.25` der Wert `250` werden. Die beabsichtigte Zahl lässt sich im Nachhinein nicht sicher erkennen. Profile und bereits verknüpfte Props haben unabhängige Werte. Beide bei Bedarf einzeln korrigieren. Ein erneuter JSON-Import ist für das Update nicht erforderlich.

## Terrain ab 0.6.2

In Owlbear **Battle Manager → Terrain** öffnen. Dafür braucht die Szene weder eine aktive Schlacht noch einen Armoury-Import. Der eigenständige Demo-Modus simuliert keine Prop-Bibliothek.

1. Als GM **New profile** wählen oder über **Import** die Datei [Terrain-Examples-0.6.2.json](examples/Terrain-Examples-0.6.2.json) laden. Sie enthält sechs anpassbare Beispielprofile mit frei gewählten Testmaßen, keine PNGs. Ein bestätigter Import ersetzt die Terrain Library der Szene. Eigene Profile vorher mit **Export** sichern. Armoury und Warbands bleiben getrennt.
2. **Length** entspricht der horizontalen, **Width** der vertikalen Bildachse vor Drehung. Beide Maße müssen positiv sein. Der GM kann Kategorien frei benennen und Eigenschaften kombinieren. Unter **Modular terrain & notes** lassen sich System und Segmenttyp festhalten.
3. Je aufgedrucktem Buchstaben einen Messwert mit Name und Standardwert eingeben. Buchstaben A–Z dürfen übersprungen werden. **Min** und **Max** sind optional. Für alle Maße gelten Viertelzollschritte, auch bei direkter Eingabe. Grabensohlen können beispielsweise −1,25″ haben. Keine Bezugshöhen werden addiert. **Editable during placement** speichert die Freigabe für die spätere Platzierungsphase. Aktuell bearbeitet nur der GM.
4. Eine PNG-Grafik in Owlbear auf die Ebene **Prop** legen und über das Kontextmenü **Terrain Card** öffnen. Profil wählen, bei Bedarf Werte anpassen und **Save terrain** drücken. **Stored** kennzeichnet den Vorrat, **Available** die freigegebenen Teile, **Fixed** den festen Aufbau. Die native Sperre bleibt unverändert. Sichtbare Props lassen sich über die Card lesen, auch wenn sie im Lager liegen.
5. Die optionale Größenanpassung **Resize PNG to profile on save** setzt ein Rasterfeld pro Zoll voraus. Sie skaliert das komplette PNG inklusive Transparenz in beiden Achsen. Abweichende Seitenverhältnisse führen zur Verzerrung. Bei bereits kalibrierten Bildern ausgeschaltet lassen.
6. Über **Props** öffnet der GM verknüpfte Teile. Spieler sehen dort freigegebene und feste, sichtbare Stücke. Die Werte sind Kopien. Nach einer Änderung des Profils lässt sich die neue Fassung am Prop mit **Load latest profile & defaults** übernehmen. **Restore defaults** nutzt die am Prop gespeicherte Fassung. **Unlink** entfernt die Verknüpfung. Bei nativen Duplikaten mit kopierten Metadaten gelten die Maße weiter, die Kopie startet als **Stored**.
7. **My terrain overlays** bietet pro Browser **Off**, **Selected** und **All**. Nur sichtbare Props mit Messwerten erhalten lokale Beschriftungen. Einträge wie „A 3″“ stehen gesammelt am Bildrand. Die Buchstaben im Bild stammen aus dem PNG. Unit Cards zeigen bei Eingaben wie „35 mm“ zusätzlich den Zollwert. Höhe, Deckung und Sichtlinien beurteilt die Gruppe selbst.

### Manuelle Abnahme in Owlbear

- Zwei Browserprofile mit GM und Spieler öffnen. Ein Beispielprofil an ein Prop binden, eine Kopie verschieben und die Werte separat verändern. Mit dem Measure Tool Länge und Breite kontrollieren. Drehung und Spiegelung prüfen.
- Als Spieler die Card lesen und **Selected** wählen. Das Objekt auswählen, zoomen und abwählen. Die GM-Anzeige muss unabhängig bleiben. Verstecken und erneutes Einblenden testen. Bei gesperrten Props, deren Kontextmenü der Host ausblendet, die Liste **Props** benutzen.
- Als GM „Ruined chapel“ zuweisen. A auf 3,25″ stellen, D unverändert lassen. 3,1″ und Werte außerhalb der Grenzen müssen scheitern. Nach einem Szenenwechsel die persistierten Werte kontrollieren.
- Platzierungsreihenfolge, Passen, Abschlussphase, Skalierungsschutz und automatische Lagerrückgabe sind spätere Schritte. Die Verfügbarkeit in dieser Version steuert die Liste innerhalb der Extension.

## Anchorite Shrine ab 0.5.2

Vor dem Aufstellen das Opfer selbst aus dem Roster entfernen. Auf der stehenden Shrine-Karte **Battle uses → Broken on the Wheel** anhaken. **Occupied** zeigt den aktiven Schutz. Rüstung 0 ersetzt den Profilwert, TOUGH und NEGATE SHRAPNEL entfallen vorübergehend. Bei Saint Methodius fehlt diese Fähigkeit.

Auf Karte oder im Battle Manager **Down** wählen, um einen Minor Hit mit einem Blood Marker zu buchen. Der Shrine bleibt stehen. Das erste **Out of Action** leert Blood, beendet den Schutz und stellt das ursprüngliche Profil wieder her. **Used** bleibt als Erinnerung markiert. Spätere Ergebnisse einschließlich TOUGH wie gewohnt manuell abhandeln. Das Häkchen entfernen, um die Fähigkeit zurückzusetzen. Bei älteren Tokens gilt ein vorhandenes Häkchen als verbraucht. Zum Aktivieren einmal abwählen und wieder setzen. Alle Clients aktualisieren. Der Katalog 0.3.6 bleibt gültig.

Lokaler Prototyp für Tokenzustände und editierbare Unit Cards in Owlbear Rodeo. Die Oberfläche ist englisch. Alle Änderungen am Spielzustand erfolgen manuell.

Version 0.5.1 ergänzt das Tutorial, sechs Starter-Warbands und ausgeschriebene Listennamen. Fähigkeiten und Zauber haben aufklappbare Erklärungen. Für die vollständigen Angaben und Sonderfälle den separaten Katalog 0.3.6 importieren und veröffentlichen. Ältere JSON-Dateien der Formatversion 1 bleiben lesbar. Vor gemeinsamen Änderungen alle Clients aktualisieren. Ältere Versionen können beim Speichern Fireteams, Budgetoptionen oder Verbrauchsstände verlieren. Nur einen Gesamtkatalog importieren. Einzeldateien ersetzen einander. Die Extension synchronisiert Loadouts zwischen aktiver Warband und verknüpftem Token. Die Fenster lassen sich am Titel versetzen. Der GM verwaltet Vorlagen, Kosten und feste Werte. Spieler mit nativer Bearbeitungsfreigabe wählen ihr Loadout und ändern Gefechtswerte. Die Extension enthält keine offizielle Spiel-Datenbank.

## Start

Node.js 22.18 oder neuer und npm verwenden. Im entpackten Projektordner ausführen und das Terminal geöffnet lassen.

```sh
npm ci
npm run dev
```

- **Demo:** [http://localhost:5173/](http://localhost:5173/) zeigt zwei fiktive Modelle. Die Demo speichert Änderungen lokal im Browser. Der runde Pfeil setzt das ausgewählte Modell zurück. Die Illustration veranschaulicht die Zustände. In Owlbear bleiben die eigenen Tokenbilder erhalten.
- **Owlbear:** Im eigenen Profil unter Extensions eine benutzerdefinierte Extension hinzufügen, `http://localhost:5173/manifest.json` eintragen und die Extension im Raum aktivieren. Wenn der Browser nach lokalem Netzwerkzugriff fragt, diesen für Owlbear erlauben. Bei Problemen zuerst die Manifest-URL im selben Browser öffnen.
- **Mehrere Clients:** Für den lokalen Test drei getrennte Browserprofile auf demselben Rechner verwenden. Auf einem anderen Gerät verweist localhost auf das jeweilige Gerät. Externes Hosting ist nicht eingerichtet.

**Update auf 0.6.3** Den bisherigen Server mit Strg+C stoppen. Das vollständige ZIP in einen neuen Ordner entpacken und im Ordner mit `package.json` die beiden Befehle oben ausführen. Die Manifest-URL muss Version 0.6.3 liefern. Den Raum in jedem Client neu laden. Bei einer laufenden Partie aus 0.4.0 klickt der GM auf **Enable activations and requests**. Bestehende Partien aus 0.4.1 laufen weiter. Katalog 0.3.5 funktioniert weiterhin. Wer die neuen Erklärungen möchte, sichert seine Änderungen und importiert 0.3.6. Die vorhandenen Tokenwerte bleiben erhalten. Bei einem späteren Hosting in einem Unterverzeichnis muss dessen Präfix in die vier Manifestpfade aufgenommen werden.

**Vor dem Katalogwechsel** Eigene Änderungen über **Armoury → Export** sichern. Ein Import ersetzt den Entwurf, beim Veröffentlichen wird die bisherige Szenenbibliothek ersetzt. Vorhandene Cards behalten ihre gespeicherten Werte. Alte Armoury-Cards erhalten die neue Berechnung aus ihrer vorhandenen Ausrüstung auch ohne Neuimport.

## Einstieg ab 0.5.1

**Tools** öffnet Battle Manager, Warbands oder Armoury. **Tutorial** erklärt in sieben aufklappbaren Abschnitten den Weg von der Szeneneinrichtung bis zu Rückfragen und Würfen. Im Tokenmenü führt **Statblock** direkt zur vollständigen Karte mit den Gefechtswerten. **View Statblock** bleibt für Spieler als Lesezugang erhalten, auch bei eigenen Tokens. Die native Berechtigung gilt weiterhin für das Bearbeiten.

In der Armoury zeigen die Listenfilter Fraktion und Variante aus dem Katalog. Auch die Suche berücksichtigt diese Namen. Die fünf allgemeinen Einträge ohne Listenpreis stehen unter **Core equipment**. Technische IDs bleiben für eigene Kataloge im GM-Editor und in den Dateien erhalten.

### Starter-Warbands

1. Ist der Gesamtkatalog 0.3.6 in der Szene veröffentlicht, ist kein erneuter Import nötig.
2. Unter **Warbands → Templates → Starter warbands** eine Fraktion auswählen. Den Namen der neuen Warband bestätigen. Es entsteht eine eigenständige Kopie in **Private**. Die Vorlage bleibt unverändert.
3. Bei Bedarf das Loadout anpassen und speichern. Für gemeinsame Gefechte **Share to scene** wählen und die Mitglieder der Szenenkopie mit Tokens verbinden.

| Grundfraktion | Warband | Modelle |
|---|---|---:|
| New Antioch | The Brass Watch | 9 |
| Trench Pilgrims | The Bell Road | 9 |
| Heretic Legions | The Hollow Choir | 8 |
| Iron Sultanate | The Saffron Gate | 9 |
| Cult of the Black Grail | The Bitter Harvest | 8 |
| Court of the Seven-Headed Serpent | The Ember Pact | 8 |

Alle sechs sind eigene Testaufstellungen mit je 700 Dukaten, 0 Glory und maximal 10 Modellen im Feld. New Antioch startet mit zwei Fireteams. Bei der Erstellung stimmten die sechs verlinkten Grundkompendien der [offiziellen Regelseite](https://www.trenchcrusade.com/rules/) anhand ihrer SHA-256-Prüfsummen mit den Quellen des Katalogs überein. Listen und Kosten wurden mit 0.3.6 geprüft. Die Gruppe entscheidet über Szenarioregeln und Ausnahmen. Die Extension enthält nur Namen, Paarungen und Verweise auf die Einträge des GM-Katalogs. Bei Teilkatalogen erscheinen nur die vollständig referenzierbaren Listen. Geänderte Preise oder Einschränkungen des GM können Kosten und Verfügbarkeit beeinflussen.

## Fenster verschieben

In Owlbear am Griff oder Titel von **Statblock**, **Battle Manager**, **Warbands** oder **Armoury** ziehen und loslassen. Alternativ die Titelleiste fokussieren und die Pfeiltasten verwenden. Der Platz auf kleinen Displays begrenzt die Bewegung.

Das offizielle SDK 3.1.0 bietet eine Startposition und Größenänderungen. Für einen Positionswechsel öffnet die Hintergrundseite das Popover beim Loslassen am neuen Ort. Während des Ziehens zeigt der Titel den Versatz. Positionen gelten pro Fenstertyp und Browser-Tab. Das eingebaute Extension-Panel bleibt unter Owlbears Kontrolle. Die lokale Demo hat ein festes Layout.

Die Übergabe von Entwurf und Scrollposition nutzt kurzzeitig den Sitzungsspeicher derselben Extension im selben Tab. Die aktive Hintergrundseite und erlaubter Sitzungsspeicher sind dafür nötig. Vor dem Update alle Entwürfe speichern und anschließend sämtliche Clients neu laden. Bei Problemen mit dem Umsetzen zuerst die Hintergrundseite durch Neuladen des Raums aktualisieren.

## Battle Manager ab 0.4.0

1. Falls Katalog 0.3.6 fehlt, eigene Katalogänderungen exportieren. Als GM in **Armoury → Import JSON** den separaten Gesamtkatalog `Armoury-All-0.3.6.json` importieren, bestätigen und über **Publish** freigeben. Alle Clients aktualisieren und die Szene neu laden.
2. Unter **Warbands → Private** eine gespeicherte Warband über **Share to scene** teilen. Dabei wird das ganze Roster für die Szene einsehbar. Für das Gefecht als GM die Modelle aus **Warbands → Scene** den gewünschten Character-Tokens zuweisen. Zuweisungen aus **Private** bleiben unabhängig. Bereits platzierte Tokens behalten ihren Profilstand. Für aktualisierte Beschreibungen als GM **Edit loadout** öffnen, Auswahl kontrollieren und erneut speichern.
3. Im Owlbear-Panel **Battle Manager → Add warband → Pick faction** öffnen. Bei mehreren passenden Listen die konkrete Warband wählen. **Select units** bietet alle Mitglieder an, auch frühere Reservisten. Mit **All** und **None** oder einzeln auswählen. Unter **Battle limits** die Voreinstellungen für diese Partie anpassen. **Add to battle** speichert die Seite. Für weitere Warbands wiederholen.
4. Über **Edit selection** kann der GM die Aufstellung ändern. Die Kosten umfassen nur aufgestellte Mitglieder und deren Anteil an Fireteam-Aufpreisen. Field Strength berücksichtigt zusätzlich Trench Companions und Ausnahmen. Ein getrennt aufgestelltes Fireteam erzeugt einen Hinweis. Die Paarung und alle Listenlimits des Rosters bleiben erhalten.
5. Turn, Phase, Initiative, aktive Warband und **Shaken** verwaltet vorerst der GM. Die Übersicht und das Buchsymbol öffnen den Weg zur Card. Spieler erhalten dort eine Leseansicht. Zum Bearbeiten wie bisher das native Tokenmenü verwenden. Blood, Blessing, aktiviertes Infection-Tracking, Condition und Activated stammen vom Token. Der Fortschritt zählt eindeutig verknüpfte sichtbare Tokens. Ein fehlender oder mehrdeutiger Link liefert keinen Status. Kopien und private Links zählen nicht doppelt.
6. **Next turn** setzt die Phase auf Initiative und leert die beiden Warband-Auswahlen. Der Minusknopf korrigiert die Rundenzahl. In beiden Richtungen verfallen laufende Aktivierungen. **Reset activated** setzt nach Bestätigung nur Activated bei verknüpften Teilnehmern zurück. Marker, Battle uses, Shaken und Condition bleiben bestehen. **End battle** entfernt nach Bestätigung Gefechtsauswahl, Rundendaten, offene Anfragen, Wurfhistorie und das gesamte Battle Log der Szene. Token, Roster und Links bleiben erhalten.

Die Szene speichert unter `io.github.masternoiza.skirmish/battle` eine gemeinsame Revision, Warband- und Mitglieds-IDs, gewählte Grenzen und Rundeneinstellungen. Die Daten sind für die Szene lesbar. Keine vertraulichen Nachrichten darin ablegen. Bei parallelen Änderungen prüft die Extension die Revision, aber das SDK bietet keine gemeinsame Transaktion für mehrere Clients. Ein Szenenwechsel schließt das Fenster. Die lokale Demo enthält nur den privaten Bereich.

**Test im Raum mit GM und zwei Spielern** Die Beispiel-Warbands Papal States und Sloth teilen und je zwei Modelle verknüpfen. Als Spieler A bei einem erlaubten Modell Activated und Blood ändern. Den Fortschritt auf dem zweiten Client und nach erneutem Öffnen prüfen. Als GM ein aktiviertes Modell aus der Auswahl nehmen. **Reset activated** zuerst abbrechen und dann bestätigen. Beim abgewählten Modell muss Activated erhalten bleiben. Die Szene wechseln und in der ursprünglichen Szene die Partie beenden. Roster und Marker vergleichen.

### Gefechtswerte ab 0.4.2

**Markers & condition** am verknüpften Modell öffnen. Mit + und − einzelne Marker buchen. Die Anzeige liest dieselben Werte wie Card und Overlay. Der GM erteilt native Tokenrechte. Bei verweigertem Schreiben den Stand beider Clients prüfen. Für ein Modell mit Sin erscheint das Flammensymbol im Overlay. Die Court-Card bietet den Zähler bereits bei null an. Das Überschreiten von sechs Markern erzeugt im Battle Manager einen Hinweis.

Die Zeile **Initiative · Morale · Out** je Seite lässt sich öffnen. Für die Initiative zählen bekannte stehende Modelle und die Trench Companions der Aufstellung. Für Moral werden Down und Out gegen die ausgewählte Modellzahl ohne Companions gestellt. **Partial** kennzeichnet unbekannte Zustände. Die Zahlen können bei unterschiedlicher Sichtbarkeit lokal abweichen. Field Strength bleibt die Größe der Aufstellung einschließlich ihrer Ausnahmen. Der GM kann die drei Zählwerte für abwesende Modelle, Begleiter und Sonderfälle korrigieren. Die Korrekturen bleiben über Runden hinweg erhalten. Nach Aufstellungsänderungen oder einer Rückkehr **Clear adjustments** prüfen.

**Reset activated** bleibt die Rundenfunktion. **Reset participants** ist ein separater, bestätigter GM-Befehl für die verknüpften Teilnehmer. Er löscht laufende Aktivierungen, Marker, Aktiviert-Status und Verbrauch, setzt alle auf Standing und die Elevation auf 0. Infection-Tracking, Profil, Loadout, Tokenlinks und Roster bleiben erhalten. Den Umfang vor der Bestätigung kontrollieren. Für eine neue Schlacht danach **End battle** und die neue Aufstellung wählen. Der Reset allein bewahrt Shaken, Zählkorrekturen, Runde, Anfragen und Würfe. Bei einer Fehlermeldung einzelne Tokens prüfen, da mehrere Schreibvorgänge teilweise angenommen werden können.

### Fraktionen ab 0.4.3

- **Faction reminders** bündelt Phasenhinweise und die Fähigkeiten der aufgestellten Modelle. Der aktuelle Hinweis steht direkt über den Zählwerten. Szenario, Position, Ausnahmen und Ziele beurteilt die Gruppe.
- **Enable Infection** schaltet die Anzeige ein. Auf einem zu Beginn der Solo- oder Teamaktivierung infizierten Modell lässt sich **Spread Infection +1** vor den Aktionen einmal bestätigen. Bei sechs erscheint der Grenzhinweis. Ein Einzelbefehl löst die Erinnerung nicht aus. Ein Abbruch der Aktivierung erstattet keine bereits gebuchten Marker.
- Die Zauberliste unter **Markers & condition** zeigt Kosten und Merkhäkchen je laufender Aktivierung. Die Kosten selbst an den beteiligten Tokens einzeln abbuchen. Bei Pride, Lust und Heretic Legions die Hinweise zur Quelle beachten. Ein Häkchen bucht keine Marker.
- In einer **House of Wisdom**-Warband über **Alchemist for …** jedem Takwin Homunculus genau einen freien Jabirean Alchemist zuweisen. Diese Verbindung ist vom Fireteam unabhängig. Die Zuordnung wird beim vollständigen Kopieren, Speichern und Importieren mitgeführt. Beim Entfernen oder Typwechsel wird sie gelöst. Die Aufstellung zeigt fehlende Bindungen und abwesende Partner an.

### Dice Roller ab 0.5.0

**Battle Manager → Dice roller** öffnen. **Success** und **Injury** behalten zwei D6, **Bloodbath** drei. **± Dice** fügt bis zu 30 Würfel hinzu. Positive Werte behalten die höchsten Ergebnisse, negative die niedrigsten. Der **Sum modifier** wird einmal auf das Ergebnis addiert und darf negativ oder dezimal sein. Durchgestrichene Würfel zählen nicht mit. Ergebnisse lösen keine Änderung an Tokens aus.

**Local** vor Beginn oder Freischaltung einer Partie zeigt bis zu 20 Probewürfe für dieses Fenster. **Shared** in der laufenden Schlacht speichert je Wurf Spielername, Runde, Zeit, Würfel und Modifikatoren im Klartext für die gesamte Szene bis **End battle**. Die privaten Rückfragen bleiben getrennt. Das Protokoll beruht auf den Uhren und Eingaben der Clients. Es ist kein manipulationssicherer Nachweis. Die Historie wächst mit der Zahl der Würfe. Wenn die Bestätigung ausbleibt, vor einem erneuten Wurf den Verlauf prüfen.

### Aktivieren ab 0.4.1

- **Start solo** beginnt eine einzelne Aktivierung. **Start both** erscheint bei aufgestellten Fireteam-Paaren mit zwei sichtbaren, eindeutig verknüpften und noch verfügbaren Tokens. Die Gruppe entscheidet über Reihenfolge und einzelne Aktionen. Bei geeigneten Modellen erscheint ein Hinweis auf Concentrated Attack.
- **Finish** bzw. bestätigtes **Finish both** setzt Activated. **Cancel** bzw. **Cancel both** verwirft den Start. **Undo activated** korrigiert ein Modell. **Command → End command** lässt Activated unverändert, auch bei bereits aktivierten Modellen.
- Owlbear prüft die Tokenrechte. Bei einem unvollständigen Schreibvorgang beide Tokens kontrollieren, verbliebene Starts abbrechen und Activated einzeln korrigieren. Laufende Aktionen vor einer Änderung der Aufstellung abschließen. Die Kennung unter `/activation` gilt nur für den verknüpften Token und die aktuelle Runde der Partie. Ältere Kennungen am Token werden ignoriert und beim nächsten Start überschrieben.

### Private Rückfragen ab 0.4.1

1. **Zu Beginn jeder Partie** öffnen GM und alle Mitspieler den Battle Manager gleichzeitig in getrennten Browserprofilen. Unter **New request** prüfen, dass alle anderen Personen auf jedem Gerät erscheinen. Bei gleichen Namen auf die Enden der Spieler-IDs achten. Danach können bekannte Empfänger auch offline sein. Die Zustellung setzt eine erfolgreich gespeicherte Nachricht in der Szene voraus.
2. Unter **New request** einen oder mehrere Empfänger auswählen, optional **Attacker** und **Target** angeben und die Frage eingeben. Der GM kann immer mitlesen. Für eine Antwort des GM diesen zusätzlich als Empfänger markieren. **Send request** speichert die Frage. Entwürfe vor dem Schließen oder Verschieben des Fensters absenden.
3. **Your response** zählt eigene offene Antworten ganz oben. Mit **Agree**, **Disagree** oder **Reply** einmal je Empfänger antworten. **Waiting for reply** zeigt fehlende Antworten, **Answered** eine vollständige Rückmeldung. Absender oder GM schließen mit **Resolve** ab. Marker weiter manuell ändern. Es gibt keine Push-Nachrichten oder Zugsperren.
4. **Battle log** zeigt für Beteiligte und GM Fragen, Antworten und Abschlüsse mit Runde und lokaler Zeit. **End battle** löscht nach Bestätigung auch unerledigte Einträge aus der Szene. Ein Rundenwechsel, Verlassen oder erneutes Öffnen erhält die Einträge.

**Technik und Grenzen** Für die Rückkehr dieselbe Owlbear-ID, Rolle, Extension-Adresse und dasselbe Browserprofil verwenden. HTTPS oder localhost und dauerhaft verfügbarer Browserspeicher sind nötig. Die Extension übernimmt öffentliche Schlüssel beim ersten Kontakt aus den Owlbear-Spielerdaten und speichert sie zusammen mit den eigenen privaten Schlüsseln je Raum, Spieler und Partie über `idb-keyval` in IndexedDB. Diese Schlüssel und Kontakte können lokal nach Spielende verbleiben. Das Log liegt nur als einzelne signierte, verschlüsselte Ereignisse in der Szene. Bei einem erkannten Rollen- oder Schlüsselkonflikt werden Rückfragen gesperrt. Gelöschte Schlüssel sind nicht wiederherstellbar. Browserprofile mit anderen Personen zu teilen gefährdet die Vertraulichkeit.

`jose` nutzt Web Crypto für Signaturen und Verschlüsselung an Absender, ausgewählte Empfänger und GM. Die gemeinsamen Metadaten können Anzahl und Größe der verschlüsselten Ereignisse erkennen lassen. Die Lösung setzt vertrauenswürdige Clients, den Owlbear-Host und korrekte Rollen beim ersten Kontakt voraus. Sie verhindert weder das Löschen durch Schreibberechtigte noch das Anfertigen eigener Kopien. Die tatsächlichen Größenlimits und Schreibrechte der Szene im Raum prüfen.

**Abnahme im Raum mit GM und drei Spielern** A startet und beendet ein Fireteam. Mit nur einer Tokenfreigabe den Fehlerfall prüfen. Nachdem alle die anderen unter **New request** gesehen haben, verlässt B den Raum. A fragt nur B nach Deckung. C sollte weder Text noch persönliche Zähler sehen. B kehrt nach dem Rundenwechsel im selben Profil zurück und antwortet. GM und A prüfen das Log. Eine weitere Anfrage an B und GM gleichzeitig beantworten. **End battle** abbrechen und dann bestätigen. Nach dem erneuten Öffnen muss die Szene frei von Nachrichten sein.

## Warband Library

Die bisherige Armoury-Datei für 0.2.1 bleibt lesbar. Für neue Listen den Gesamtkatalog separat importieren und veröffentlichen.

1. Im Extension-Panel **Warbands → Private → New warband** öffnen. Namen und Liste wählen. Sobald die Warband Mitglieder hat, ist die Liste fest. Für eine andere Fraktion eine neue Warband erstellen. Es stehen die Listen mit Einheitenprofilen aus der aktuellen Armoury zur Verfügung.
2. **Recruit model** öffnet die Loadout-Auswahl. Modell benennen, Einheitentyp und Ausrüstung wählen. **Keep model** übernimmt die Auswahl in den Entwurf. Das Kopiersymbol erzeugt ein unabhängiges Modell. Über das Lesezeichen eine benannte Vorlage in **Templates** sichern. **From template** setzt eine Kopie aus derselben Liste ein. Unter **Templates → New model template** sind auch unabhängige Varianten möglich.
3. Die Library verwaltet das ganze Roster. Der GM stellt die Teilnehmer im Battle Manager zusammen. **Save warband** bzw. **Save template** speichert lokal im jeweiligen Browserprofil unter der Owlbear-Spieler-ID. Die Demo hat einen eigenen Speicher. Browserdaten können gelöscht oder blockiert werden. Vor einem Geräte- oder Hostingwechsel JSON exportieren.
4. **Share to scene** veröffentlicht eine getrennte Kopie einschließlich Reserven und Loadouts. Alle in der Szene können sie in **Scene** lesen. Der veröffentlichende Spieler und der GM können sie bearbeiten und die Freigabe zurücknehmen. **Save warband** in diesem Bereich aktualisiert die Szene. **Update scene copy** ersetzt nach Bestätigung diesen Stand durch die private Version. **Copy to private** erzeugt eine unabhängige Kopie. Bei konkurrierenden Änderungen den Eintrag neu öffnen oder einen offenen Entwurf über **Save draft as private copy** retten. Die Demo unterstützt nur private Pläne.
5. Als GM einen Character-Token auf der Karte auswählen und bei einem beliebigen gespeicherten Mitglied **Assign to selected token** wählen. Alternativ über die Card des gewünschten Tokens **Assign warband member** öffnen, eine private oder freigegebene Warband auswählen und **Assign to this token** bestätigen. Das ersetzt Profil, Kosten und Ausrüstung. Eingetragene Körpergröße, Gefechtszustand einschließlich Elevation, Tokenbild und native Freigaben bleiben erhalten. Bei einer Mehrfachzuweisung erscheint eine Rückfrage.
6. **Edit → Keep model → Save warband** aktualisiert die Ausrüstung des verknüpften Tokens. Am Token übernimmt **Edit loadout → Save loadout** die Auswahl ins zugehörige Warband-Mitglied. Eine offene, unveränderte Library aktualisiert sich automatisch. Bei laufender Bearbeitung bleibt der eigene Entwurf erhalten.

**Katalogwechsel** Eigene Katalogänderungen vorab exportieren. Der GM veröffentlicht `Armoury-All-0.3.6.json` über **Armoury → Import JSON → Confirm → Publish → Confirm**. Die bisherigen Angebots- und Einheiten-IDs bleiben erhalten. Die Veröffentlichung wechselt die Revision. Bereits platzierte Tokens behalten ihren alten Stand. Für die neuen Angaben und Spielerbearbeitung öffnet der GM bei diesen Tokens **Edit loadout**, prüft die Auswahl und speichert sie erneut. Mit 0.3.2 bleiben vorhandene Powers lesbar. Dort fehlen unter anderem die neuen Pledges und die einzelnen Warlock-Zauber.

### Warband-Limits und Rekrutierung ab 0.3.8

**Roster limits · all models** zeigt den Stand für ELITE, Modellgruppen, Mindestzahlen und begrenzte Käufe. Eine Überschreitung bleibt als Warnung sichtbar. Das Modell kann in Reserve bleiben, zählt dort aber weiterhin gegen Roster-Limits. Für die Kosten der Force zählen nur aufgestellte Modelle.

- Bei **Papal States Intervention Force** unter **Name, list & budget** die vereinbarten Ausgangsbeträge eintragen. **Specialist Force** zieht von jedem ausgefüllten Dukatenbudget 200 D ab, mindestens bis null, und erhöht eingetragenes Glory um 11 G. Für 700 D und 0 G ergeben sich 500 D und 11 G. Leere Felder bleiben offen. Sind die Beträge schon angepasst, den Schalter ausgeschaltet lassen. Der Export enthält die Ausgangswerte und den gewählten Schalter.
- Die Angebote bei der Rekrutierung bewusst auswählen. Ein Yeoman zahlt für das vergünstigte Gewehr 5 D, später 10 D. Das erste Supreme Pontiff’s Crucifix ist kostenlos, Ersatz kostet 3 G. Der erste Goetic Warlock kostet bei Greed 100 D und bei Knights of Avarice 110 D, der zusätzliche jeweils 4 G. Beim Grail Devotee unterscheiden sich erster und zweiter Kauf mit 15 D und 2 G.
- Die Kaufgeschichte einer Kampagne liegt der Extension nicht vor. Beim Entfernen, Kopieren oder Verschieben von Modellen bleiben gewählte Preise erhalten. Hinweise zur Reihenfolge bei Verlusten anhand der Kampagne prüfen.

### Verbrauch auf der Unit Card ab 0.3.9

**Battle uses** erscheint auf der vollständigen Card bei passenden Einträgen. GM und Spieler mit Bearbeitungsrecht am Token können zwischen **Ready** und **Used** wechseln. **Reset uses** setzt nach Bestätigung nur die Verbrauchsstände dieses Tokens zurück. Zum nächsten Spiel manuell zurücksetzen. Ausrüstung, Kosten und sonstige Marker bleiben erhalten.

- Die Card berücksichtigt **CONSUMABLE**, **TOUGH**, **Memento Mori**, **Broken on the Wheel**, **Chosen Sons** und als einmalig gekennzeichnete Angebote. Gleiche Exemplare lassen sich einzeln markieren. Auslöser, Wirkungen, Verluste nach dem Spiel und Kosten für Marker verwaltet die Gruppe.
- Eigene Einträge kann der GM mit **Once per battle** kennzeichnen. Für Fähigkeiten in der Einheitenvorlage eine Zeile wie `*Signal | Call for support` verwenden. Bei Angeboten entspricht der Schalter `"once": true` in der Armoury-Datei.
- Der Zustand gehört zum Token. Änderungen an anderer Ausrüstung lassen ihn bestehen. Entfernte Einträge verlieren ihre Häkchen. Beim Wechsel der Vorlage oder des verknüpften Warband-Mitglieds beginnt die Anzeige neu. Warband-Exporte enthalten keine Verbrauchsstände. Eine native Tokenkopie übernimmt wie bei anderen Markern den aktuellen Stand.

**Raumtest für beide Versionen**

1. Mit Katalog 0.3.6 die separate Datei `Papal-States-Test.warband.json` über **Templates → Import JSON → Create warband** übernehmen. Saint Michael’s Guard kostet 190 D und 2 G bei 500 D und 11 G Budget. Unter **Roster limits** stehen zwei von zwei Martyrdom Pills. Die Budgetoption aus- und wieder einschalten. Die Kosten müssen gleich bleiben.
2. Als GM Lucia einem Token zuweisen und Spieler A die native Bearbeitung erlauben. Spieler B erhält nur Leserechte. A hakt die Martyrdom Pills ab. Bei allen drei Clients müssen TOUGH und Satchel Charge verfügbar bleiben. Nach Neuladen und nach einer anderen Ausrüstungsänderung den Status erneut prüfen.
3. Blood erhöhen, **Reset uses** bestätigen und auf allen Clients prüfen, dass nur der Verbrauch zurückgesetzt wurde. Bei Father Raphael bleiben die eigenen Martyrdom Pills unabhängig.

### Goetic Powers ab 0.3.7

- Unter **Recruit model** oder **Edit loadout** filtert **Goetic Powers** die Auswahl nach Liste, Modell und Voraussetzungen. Erneut klicken, um zur Gesamtauswahl zurückzukehren. **Show all powers for this list** erklärt ausgeblendete Optionen der aktuellen Liste. Bei fest zugeordneten Zaubern zeigt das Schloss an, dass sie zum Profil gehören.
- **Purchased Goetic Powers** zählt die regulär gekauften Einträge. In einer Warband zeigt **Roster** auch die Nutzung begrenzter Powers durch andere Modelle inklusive Reserven an. Die Obergrenzen geben Hinweise. Die Auswahl von zwei verschiedenen Pledges oder zwei Koraktor-Boni gleichzeitig ist ausgeschlossen.
- Die Card zeigt Typ, Markerkosten, Kaufpreis und einen kurzen Hinweis mit Quellenverweis. **Casting reminders** nennt die möglichen Markerquellen. **Sin** oder **Blood** bezeichnen die Kosten im Gefecht. **Included** bezeichnet den Kaufpreis im Profil. Für die Auslösung und Markerbuchung bleibt die Gruppe zuständig.
- Im Kampagnenspiel die Lerngebühr im Quartermaster Step separat verbuchen. Pro lernendem Modell fällt gewöhnlich ein Glory Point an. Die Software kennt weder den Kaufzeitpunkt noch erworbene Patron Skills. **The Koraktor** öffnet eine eigene Bonusauswahl. Diese wird zum Dukatenpreis des Zaubers oder der Fähigkeit berechnet und belegt keinen regulären Platz.
- Eigene Powers in der Kategorie **Faction Abilities & Spells** anlegen. Unter **Type / hands** `Goetic Spell` oder `Goetic Ability` eintragen. Im Feld **Limit / note** beispielsweise `Spell (Cost 1-3) · ELITE only, Limit: 2` oder `Spell (2/4/6)` verwenden. Modellzugriff über die zugelassenen Einheiten setzen. Für die Zählung neuer Powers die Kauf-IDs in den passenden `limits` der Katalogdatei ergänzen.

**Prüffall im Raum** Die separate Datei `Sloth-Goetic-Powers.warband.json` unter **Templates → Import JSON** einlesen und mit **Create warband** kopieren. The Silent Hour kostet 270 D und 5 G. Malphas hat Burning Inferno und drei gekaufte Powers, Vesper hat Blood Magic und zwei gekaufte Powers. Orias hat drei feste Zauber. Als GM die Warband teilen, Vesper aus **Scene** einem Token zuweisen und die native Bearbeitungsfreigabe für Spieler A setzen. Als A über **Edit loadout → Goetic Powers** zusätzlich Black Heart wählen und die Warnung für drei von zwei Käufen prüfen. Dispassionate Gaze entfernen und speichern. Auf dem zweiten Client die geänderte Auswahl in **Scene** und auf der Card prüfen. Marker müssen unverändert bleiben.

### Fireteams ab 0.3.6

1. Zwei freie Modelle rekrutieren. Unter **Add fireteam** die Regel bei **Fireteam source** und beide Partner wählen. Die Nummer vor dem Namen unterscheidet gleichnamige Modelle. **Keep fireteam** übernimmt das Paar in den Entwurf. Mit **Save warband** oder **Save template** speichern.
2. Der Stift ändert das Paar, das getrennte Kettensymbol löst es auf. Beide Modelle bleiben im Roster. Umbenennen, Loadout-Änderungen und Reserve erhalten die Zuordnung. Entfernen eines Modells oder Wechsel seines Einheitentyps löst die Paarung auf. Eine Warband-Kopie behält die Teams, eine einzelne Modellkopie startet ohne manuell zugewiesenen Partner.
3. Listenlimits und besondere Voraussetzungen erscheinen als Hinweise. **Other / house rule** erlaubt eine vereinbarte Ausnahme ohne Aufpreis und ohne regulären Platz. **Loyal Hound** kostet je Partner 5 D. Die Force berücksichtigt nur den Anteil aufgestellter Partner. **Enslaved Mind** und **Loyal Beast** werden im Loadout bezahlt. Die feste Bindung an einen Trench Companion erscheint bei **Loyal Beast** automatisch. Der Begleiter zählt bei aufgestelltem Halter für Field Strength mit.
4. Das Bilden von Fireteams im Roster lässt die Tokens unverändert. Die gemeinsame Aktivierung erfolgt im Battle Manager.

**Test im Owlbear-Raum mit GM und zwei Spielern** Mit Katalog 0.3.6 als Spieler A die separat mitgelieferte Datei `Red-Brigade-Fireteams.warband.json` über **Templates → Import JSON → Create warband** übernehmen. Ein reguläres Team und ein Loyal-Hound-Paar sollten sichtbar sein. Speichern und über **Share to scene** teilen. Als GM beim Hinzufügen zur Partie Flint unter **Select units** abwählen. Die Force sinkt von 224 auf 179 D, das Roster bleibt bei 224 D. Spieler B sollte beide Paare nur lesen können. Als GM unter **Scene** ein Team auflösen und speichern. In der Szenenkopie beider Spieler die Änderung prüfen. Private Warband und Vorlage von Spieler A behalten beide Teams.

### Warband-JSON als Vorlage verwenden

1. **Warbands → Templates → Import JSON** öffnen und eine Warband-Datei auswählen. Das gesamte Roster mit Modellnamen, Ausrüstung, Reserven, Kampagneneinstellung und Budgets wird als eine bearbeitbare Vorlage gespeichert. Unter **Private** wird dabei kein Eintrag angelegt. **Save template** sichert Änderungen an der Vorlage.
2. **Create warband** wählen und den Namen bestätigen. Die neue Warband erscheint unter **Private** und erhält eigene IDs für die Warband und jedes Modell. Erst diese Kopie lässt sich mit Tokens verknüpfen oder mit der Szene teilen. Änderungen an Vorlage, Kopie oder ursprünglicher Warband bleiben voneinander unabhängig.
3. Um nur ein Modell zu übernehmen, in einer Warband derselben Liste **From template** verwenden. Auch Reservisten stehen zur Wahl. Die Aufstellung wird erst für die Partie festgelegt.

Die Vorlage lässt sich als normale Warband-JSON exportieren. Beim Import einer solchen Datei entscheidet der aktive Tab über das Ziel. **Private → Import JSON** behält den bisherigen direkten Import bei. Einzelne Modellvorlagen landen weiterhin unter **Templates**. Vor dem Update bereits privat importierte Warbands bleiben erhalten. Um sie zusätzlich als Vorlage zu verwenden, dieselbe Datei erneut unter **Templates** laden.

### Verknüpfungen ab 0.3.1

- Eine Verknüpfung gilt für genau ein Modell in **Private** oder **Scene**. Für gemeinsame Spiele zuerst teilen und anschließend aus **Scene** zuweisen. Die private Version und die veröffentlichte Kopie sind getrennte Listen. Auch das erneute Veröffentlichen übernimmt geänderte Ausrüstung in Tokens der Szenenkopie.
- Übertragen werden die gewählten Angebots-IDs mit Mengen. Basisprofil, feste Ausrüstung, Typ, Name, Kampagnenfreigabe, Körpergröße, GM-Korrekturen und Gefechtszustand bleiben beim bisherigen Token. Ein Wechsel des Einheitentyps erfordert eine ausdrückliche GM-Zuweisung. Die Library rechnet zu Listenpreisen. Individuelle Preisänderungen am Token können daher zu abweichenden Summen führen.
- Der GM vergibt weiterhin die Tokenrechte in Owlbear. Beim Speichern einer Warband braucht der Bearbeiter Schreibrechte für die betroffenen Tokens. Wer ein Token bearbeiten darf, kann durch einen bestätigten Loadout-Wechsel genau die Auswahl des verknüpften Modells aktualisieren. Versteckte Tokens veröffentlichen beim Speichern der Card keine Ausrüstung in einer geteilten Warband. Bei privaten GM-Zuweisungen übernimmt die Hintergrundseite des GM die Spieleränderung im zugehörigen Browser, auch beim erneuten Öffnen der Szene.
- Bereits vorhandene Zuordnungen aus 0.3.0 verwenden bei gleicher Warband-ID vorrangig die Szenenkopie, ansonsten den privaten GM-Eintrag. Bei verschiedenen Ausrüstungsständen kann der GM am Modell **Use token loadout** und anschließend **Save warband** wählen. **Use warband loadout** übernimmt nach Bestätigung die gespeicherte Auswahl am Token. Bei mehreren älteren Zuordnungen zuerst klären, welches Token verknüpft bleiben soll. Bei neuen Zuordnungen bleibt eine native Tokenkopie eigenständig. Eine zusätzliche Zuweisung desselben Mitglieds an ein anderes Token erzeugt nach Rückfrage eine unabhängige Kopie.
- Vorlagen, nicht verknüpfte Modelle, Marker sowie andere Szenen bleiben unabhängig. Entfernen eines Mitglieds oder Aufheben einer Freigabe löscht keine Card. Verknüpfungen werden über stabile IDs aufgelöst. Die jeweils aktive Szene muss den passenden Katalog enthalten. Bei einer neuen Katalogrevision die Card zuerst als GM prüfen.
- Owlbear speichert Token und Szenenmetadaten getrennt. Bei gleichzeitigen Änderungen, Verbindungsabbruch oder fehlenden Rechten kann ein Teilschritt bereits gespeichert sein. Meldungen beachten und die beiden Fassungen vor einem erneuten Versuch vergleichen. Für die Kampagne regelmäßig JSON-Backups erstellen.

### Budgets und Hinweise

Alle Grenzwerte sind optional. Ein leeres Feld setzt keine Grenze. Null ist ein gültiger Wert. Unter **Name, list & budget** lassen sich die Einstellungen erneut öffnen.

| Feld | Auswertung |
|---|---|
| Roster budget (D) | Eigenes Gesamtbudget einschließlich Reserve, etwa bei der Rekrutierung |
| Force threshold (D) | Dukaten der aufgestellten Modelle, zugleich Spielschwelle für eine zweite Artillery Witch ab 1.000 D |
| Field Strength | Zahl der aufgestellten Modelle. Bei kleinerem Szenariolimit diesen Wert eintragen |
| Force Glory limit | Optionales Glory-Limit für die Force im Einzelspiel |
| Campaign access | Erlaubt Kampagnenangebote im Entwurf. Das Glory-Feld zeigt den manuell eingetragenen Vorrat. Es erfolgt keine Abbuchung und kein Vergleich der Modellkosten mit dem Vorrat |

Beispiel mit dem Testkatalog. War Prophet mit Sword/Axe (94 D), Stigmatic Nun mit Pistol und Warcross (71 D) und Trench Pilgrim mit Bolt-Action Rifle (40 D) kosten zusammen 205 D. Bleibt der Pilgrim in Reserve, zählt die Force zwei Modelle mit 165 D.

Modell- und Ausrüstungslimits gelten für das Roster. Die Hinweise lesen Angaben wie `Roster 0-4`, `Roster 1` und `Limit: 2` aus den jeweiligen Katalognotizen. Hinzu kommen ELITE-Anzahl, das Verhältnis von Legionnaires und regulären Troopers sowie die Tragelast- und Schutzhinweise der Card. Die Prüfung deckt nicht alle Sonderregeln, Kampagnenausnahmen oder fehlenden Katalogangaben ab. Hinweise verhindern das Speichern nicht. Unbekannte oder nicht mehr passende Einträge müssen vor einer neuen Speicherung korrigiert werden. Bei unvollständigen Kosten zählen nur auflösbare Modelle.

### Auswahlgrenzen ab 0.3.5

**Armoury → Limits** zeigt zusätzliche Hinweise je Liste. In **Counted entries** stehen die gemeinsam gezählten Varianten oder Angebote. Der GM kann die angezeigten Zahlen anklicken, anpassen und den Entwurf über **Publish** freigeben. **Remove limit** entfernt nach Bestätigung den zusätzlichen Hinweis. Ältere Angaben im Feld **Limit / note** können dann wieder greifen. Neue Gruppen oder andere Bedingungen lassen sich per Katalog-JSON hinterlegen.

- Im Roster erscheinen Abweichungen für die gesamte Warband inklusive Reserven. Mindestzahlen wie bei `Roster 2-8` werden ab dem ersten angelegten Mitglied geprüft. Bei nicht auflösbaren Mitgliedern entfallen Mindestzahlen und zusätzliche Gruppenhinweise bis zur Korrektur. Das vermeidet irreführende Aussagen auf Basis unvollständiger Daten.
- Im Loadout zeigt die Vorschau den aktuellen Stand pro Modell. Orange markiert Abweichungen. Die Hinweise erscheinen auch beim Bearbeiten eines Tokens über **Edit loadout**. Die gespeicherte Card und das Overlay erhalten keine zusätzlichen Warnsymbole.
- Der Schwellenwert für eine dritte Trench Mole oder eine zweite Artillery Witch ist der eingetragene Wert in **Force threshold (D)** von mindestens 1.000 D. Ohne Angabe gilt der kleinere Grenzwert. **Exclude from Field Strength** in der Einheitenvorlage nimmt Modelle wie Cradle Thralls nur aus dieser Zählung aus. Kosten zählen weiterhin.
- Bei eigenen Katalogen ist `limits` ein optionales Array im Format 1. Jeder Eintrag enthält `list` und `label`. `ids` gruppiert Einheiten oder Angebote derselben Liste. `units` begrenzt die Prüfung auf ein einzelnes Modell der genannten Vorlagen. Die Referenzen sind Arrays von IDs. `min`, `max` und `maxAt1000` sind ganze Zahlen. Die unterstützten Zählweisen und Bedingungen stehen in [src/limits.ts](src/limits.ts). Gruppenlimits mit unbedingtem Maximum haben Vorrang vor den bisherigen Einzelobergrenzen der enthaltenen IDs.

**Kurzer Test in Owlbear** Eine New-Antioch-Warband mit zwei Mechanized Heavy Infantry je Rüstungsvariante anlegen. Beim vierten Modell erscheint das gemeinsame Limit 3. Eines der vier Modelle im Battle Manager abwählen und danach im Roster entfernen. Erst beim Entfernen soll der Hinweis verschwinden. Anschließend bei einem Plague Knight einen Schild und danach Standard Armour auswählen. Erst die Rüstung erfüllt die Vorgabe. Mit einem zweiten Client prüfen, dass nur der GM Grenzwerte ändern kann.

### JSON und Datenhaltung

**Export JSON** sichert je eine gespeicherte Warband oder Vorlage. Zum Einlesen **Private → Import JSON** oder **Templates → Import JSON** verwenden. Der aktuelle GM-Katalog muss die referenzierten Listen, Einheiten und Angebote enthalten. Zur Archivierung des Preisstands zusätzlich den zugehörigen Armoury-Export aufbewahren. Bei gleicher lokaler ID wird nach Bestätigung eine unabhängige Kopie erstellt.

- Format `version: 1` mit `kind` (warband oder template), `id`, `name`, `list`, `rosterDucats`, `ducats` (Force), `fieldStrength`, `glory`, `campaign` und `members`. Optionale Beträge und Modellgrenzen sind ganze nichtnegative Zahlen oder `null`.
- Jedes Mitglied enthält `id`, `name`, `template` (Einheiten-ID), `items` (Liste gekaufter Angebots-IDs, Wiederholungen für Mengen) und optional das frühere Feld `fielded`. Der Battle Manager ignoriert diese alte Auswahl. Eine einzelne Modellvorlage enthält genau ein Modell. Eine Warband-Vorlage verwendet das Warband-Dateiformat. Nur die Browserbibliothek speichert dafür das Merkmal `asTemplate`. Bis 300 Modelle, 100 Auswahlen pro Modell und 4 MB pro Import. Version, IDs, Namen, Werte, doppelte Mitglieds-IDs und Katalogbezug werden geprüft. Profilwerte, Einzelpreise, Tokenrechte und Marker werden aus Importdateien nicht übernommen.
- Optional enthält die Warband `fireteams` mit je zwei unterschiedlichen Mitglieds-IDs `first` und `second` sowie `source` (`regular`, `hound`, `sworn`, `mind`, `plutocracy` oder `other`). Unbekannte Quellen, fehlende Mitglieder und doppelte Zuordnungen werden abgewiesen. Aufpreise und die Bindung an einen Trench Companion werden beim Öffnen neu ermittelt.
- Die Szenenkopie liegt mit Eigentümer-ID und Revision unter einem eigenen Schlüssel `io.github.masternoiza.skirmish/band-<id>`. Der Token speichert die Herkunft als `kit.settings.link` mit Warband- und Mitglieds-ID. Nur der GM sieht Zuweisungszahlen. Neue Links enthalten zusätzlich Token-ID und Quelle, bei privaten Links die Spieler-ID des GM. Es gibt keine automatische Vergabe von Tokenrechten.

## Armoury einrichten

1. Als GM eine Szene öffnen und im Extension-Panel **Armoury → Import JSON** wählen. Die separate private Datei `Armoury-All-0.3.6.json` oder einen eigenen Export öffnen. Die Zusammenfassung zeigt neue, geänderte und entfernte Einträge. **Confirm** ersetzt den Entwurf vollständig. **Publish → Confirm** stellt ihn in der aktuellen Szene bereit. Spieler brauchen keinen Import. Für eine andere Szene erneut veröffentlichen.
2. Unter **Items**, **Units** und **Glossary** suchen, hinzufügen oder bearbeiten. **Keep changes** übernimmt Änderungen in den Entwurf. Nach dem Bearbeiten **Publish** wählen. **Export** sichert den angezeigten Stand einschließlich bereits übernommener Entwurfsänderungen als JSON. Entwürfe vor dem Schließen oder Szenenwechsel exportieren. In der Demo bleiben veröffentlichte Daten lokal.
3. Ein Bild auf der Ebene **Character** platzieren. Die Base sollte mittig in einem transparenten PNG mit einheitlichen Außenmaßen liegen. Als GM im Tokenmenü **Statblock → Assign from armoury** öffnen, **Faction / list** und **Unit type** auswählen. Unter **Identity & GM adjustments** Name, Warband, Profilwerte, Kampagnenzugriff und Preiskorrekturen festlegen. **Model height** ist die Körpergröße mit frei wählbarer Einheit, z. B. `38 mm`. Sie bleibt unabhängig von **Base** und **Elevation**.
4. Über **Statblock → Edit loadout** nach Kategorie, Name oder Keyword filtern. Mehrfaches **Add** erhöht bei wiederholbaren Käufen die Menge. Der Papierkorb entfernt jeweils ein Exemplar. Ein Schloss kennzeichnet enthaltene Ausrüstung. **Show all items** zeigt auch unpassende Angebote mit Grund. Nur der GM kann Ausnahmen zulassen. Fehlende Voraussetzungen vor dem Speichern wiederherstellen oder den abhängigen Gegenstand entfernen. **Save loadout** übernimmt die Vorschau.
5. Die Card zeigt die beiden Summen. Der Editor listet Basispreis und Käufe einzeln auf. **Unit price** ersetzt den Einzelpreis für alle Exemplare desselben Angebots auf diesem Token. **Reset price** stellt den Listenpreis wieder her. **Adjust ducats** und **Adjust glory** sind positive oder negative Gesamtkorrekturen. Keine Umrechnung. Hinweise auf Unverträglichkeiten und Listenlimits sind Entscheidungshilfen. Die Warband Library summiert die geplanten Ausgaben.
6. Mit **View Statblock** lesen Spieler fremde sichtbare Cards. **Details** und **Equipment keywords** öffnen Kurztexte auch in der Leseansicht. Über **Statblock** Marker, Condition, Activated und Elevation bearbeiten. Höhe in Zoll, z. B. `-1,5`, mit Enter oder beim Verlassen des Felds übernehmen. Über die Bildschirm- und Telefonsymbole zwischen Desktop und Mobile wechseln. Die Einstellung bleibt im Browser.

### Profiländerungen ab 0.3.4

**Vor dem Import** eigene Änderungen mit **Export** sichern. Der Import ersetzt den Entwurf. Nach dem Veröffentlichen bestehende Token-Loadouts wie unten beschrieben prüfen. Die Warband-Vorschau nutzt direkt den neuen Katalog.

- Im Warband-Manager, im Loadout und auf der Card zeigt **Profile changes** die Quellen der Änderungen. **Armour breakdown** schlüsselt den Schutz separat auf. Das Entfernen eines Kaufs berechnet die Werte erneut aus dem Grundprofil.
- Im GM-Editor unter **Items → Model modifiers** können Einträge Movement, Ranged und Melee ersetzen oder erhöhen bzw. senken. Für Boni Zahlen ohne Einheit verwenden, z. B. `-1` oder `1,5`. Erst gilt der feste Wert, dann die Summe der Boni. Bei widersprüchlichen Festwerten bleibt der Ausgangswert für die Berechnung maßgeblich. Eine Warnung weist auf den Konflikt hin.
- Eine Mindestbase vergrößert nur kleinere Rundbases. Ovale Bases und nicht auswertbare Texte bitte manuell prüfen. Modell-Keywords und Namen zu entfernender Profilfähigkeiten mit Komma trennen. Entfernen hat Vorrang vor Hinzufügen. Waffenboni und situationsabhängige Effekte bleiben beim jeweiligen Eintrag.
- Unter **Identity & GM adjustments** am Token haben individuelle GM-Vorgaben Vorrang. **Base armour** verändert den Ausgangswert, **Final armour override** legt den fertigen Schutz fest. **Override model keywords** mit einem leeren Feld entfernt alle Modell-Keywords. Zum Zurücksetzen Zahlenfelder leeren bzw. den Haken entfernen. Die Vorgaben gelten nur für dieses Token und bleiben bei Spieleränderungen erhalten.

**Kurzer Test mit zwei Clients** Als GM einen Grail Thrall aus der Grundliste des Cult of the Black Grail einem Token zuweisen und dem Spieler die Bearbeitung in Owlbear erlauben. Der Spieler fügt **Hellfly Host** hinzu. Beide Clients sollten nach dem Speichern **6″ Flying** und **FLYING** sehen. **Undead Fortitude** entfällt. Beim Entfernen sollte das Profil wieder **5″** und die ursprüngliche Fähigkeit zeigen. Bei einem verknüpften Modell auch den Rückweg über den Warband-Manager und den Erhalt der Marker prüfen.

### Vorhandene und manuelle Cards

Der GM kann manuelle Einheiten weiterhin mit **Assign unit** bzw. **Manual unit** anlegen und mit **Edit** bearbeiten. Berechtigte Spieler können dort den Gefechtszustand ändern. Für die Loadout-Auswahl ordnet der GM ausdrücklich eine Vorlage zu. **Assign from armoury** übernimmt Modellname, Warband und eingetragene Körpergröße. Beim Bestätigen werden bisherige manuelle Werte, Kosten und Ausrüstung durch die Vorschau ersetzt. Gefechtszustand und Elevation bleiben erhalten. Zum Ausprobieren zuerst eine Tokenkopie verwenden.

Ein neuer Katalogstand verändert platzierte Cards nicht. Nach jeder Veröffentlichung muss der GM vorhandene Loadouts über **Edit loadout → Save loadout** prüfen und bestätigen, bevor Spieler sie wieder ändern können. Ein gelöschter Gegenstand erscheint mit ID und kann entfernt werden. Bei fehlender Vorlage eine andere wählen. Auch ohne Katalog bleiben die zuletzt gespeicherte Card und ihre Marker nutzbar.

### Privater Katalog

Der separate Gesamtkatalog 0.3.6 umfasst sechs Fraktionen mit insgesamt 34 auswählbaren Listen. Söldner sind den jeweiligen Listen zugeordnet. Profile mit unterschiedlichen festen Ausrüstungen können mehrere Einträge haben. Die alten IDs bleiben erhalten. Eigene Ergänzungen aus einem GM-Export werden beim Import nicht automatisch zusammengeführt.

Im Katalog stehen Grundwerte, Preise, Auswahlhinweise und teils kurze Verweise auf die Compendien. Die Kürzel NA, IS, BG, CO und ME stehen für New Antioch, Iron Sultanate, Black Grail, Court und Mercenaries. Bei bedingten Werten, Preisnachlässen, Ersatzausrüstung und gemeinsamen Limits die Originalquellen heranziehen und gegebenenfalls Werte als GM korrigieren. Die Effekte im Gefecht löst die Gruppe am Tisch auf.

- **Show all items** zeigt auch feste oder ausgeblendete Einträge mit Gründen und Listen-ID. Die Suche akzeptiert Armor und Armour sowie unterschiedliche Bindestriche. Für **Unpriced** setzt der GM bei einer Ausnahme einen **Unit price** oder bestätigt ausdrücklich **Confirm free**. Für Spieler entstehen dadurch keine neuen Kaufrechte.
- Die Einzelkataloge sind Alternativen für Szenen mit nur einer Fraktion. Der Import ersetzt den Entwurf. In einer laufenden Partie mit mehreren Fraktionen den gemeinsamen Katalog verwenden.
- Das Upgrade zum Heretic Legionnaire ist eine Wahl zwischen Melee und Ranged. Reguläre Waffen mit Glory-Preis stehen weiter in der jeweiligen Waffenkategorie. Der GM aktiviert zusätzliche Kampagnenoptionen pro Einheit über **Allow campaign items**.
- Beim direkten Wechsel von Trench Pilgrim zu Martyr Penitent im selben Listenfeld bleiben vorhandene Käufe und Zealot Strength in der Vorschau. Die Wiederbelebung kostet separat 45 D. Als vorläufiger Listenwert bleiben 30 D vor Ausrüstung angesetzt. Der GM prüft und korrigiert diesen Ansatz bei Bedarf.
- Importe verwenden JSON-Version 1 mit `name`, `units`, `items` und `glossary`. Jede Einheit und jedes Angebot braucht eine eindeutige stabile `id` und eine Listen-ID `list`. Listen-IDs trennen Fraktionen und Varianten. `fixed`, `units`, `requires`, `anyOf` und `conflicts` enthalten durch Kommas getrennte IDs. `carryFrom` bezeichnet eine einzelne Ausgangsvorlage für den Wechsel mit Ausrüstung. `fixed` bedeutet inklusive, `INNATE` ist ein unabhängiges Keyword. Die Felddefinitionen stehen in [src/armoury.ts](src/armoury.ts). Am einfachsten eigene Daten aus einem Export entwickeln.

## Tokenanzeige

| Anzeige am Token | Bedeutung |
| --- | --- |
| Tropfen, Sonne, Biohazard | Blood, Blessing, Infection. Alle drei entfallen am Token bei null. Infection erscheint ab 1 bei aktivem Tracking. Der Zähler bleibt in der Card auch bei null bedienbar. |
| ST, DN, OOA | Standing, Down, Out of Action |
| ○, ✓ | Ausstehend, aktiviert |
| △ | Höhe in Zoll, z. B. `−1.5″`, `0″` oder `+2″` |

Die Statusleiste kombiniert lokale Owlbear-Textlabels mit den drei Symbolen der Card. Die Extension zeichnet diese als lokale Vektorpfade. Falls der Browser oder Owlbear die Pfade ablehnt, erscheinen ersatzweise Textsymbole. Die Extension rechnet ihre Abstände anhand der Zoomstufe in Szenenkoordinaten um. Das SDK meldet Zoomänderungen nicht direkt. Bei schnellen Zoombewegungen können die Labels kurz nachziehen. Wenn die Zoomstufe fehlt, erscheinen alle Werte gemeinsam in einem Label. Die Extension speichert nur die zugrunde liegenden Werte am Token.

Bei fehlenden Anzeigen die Browser-Konsole nach `[Skirmish 0.6.3]` filtern. Die Meldungen benennen den fehlgeschlagenen Vorgang und geben den Fehlertext aus, sofern Owlbear ihn liefert.

## Unit Card

**Abilities und Goetic Powers** Den Eintrag **Details** aufklappen. Katalog 0.3.6 trennt kombinierte Fähigkeiten und ergänzt englische Kurzbeschreibungen zu Auslösern, Reichweite und Wirkung. Bei Goetic Powers bleiben Typ und Markerkosten auch zugeklappt sichtbar. Die Quelle dient zum Nachschlagen weiterer Bedingungen. Eigene Fähigkeiten im Katalog als einzelne Zeilen mit `Name | Explanation` pflegen. Bei eigenen Zaubern die Erklärung in der Beschreibung des Angebots hinterlegen.

- **Weapons → Armor → Equipment** ist die Reihenfolge auf der Karte und im manuellen Editor. Unter **Armor** lassen sich mehrere Rüstungsteile mit Name, Injury-Modifikator, Keywords, Beschreibung und Werten oder Kosten eintragen. Im manuellen Editor übernimmt **Move to Armor** einen vorhandenen Equipment-Eintrag. Erst **Save profile** speichert die Änderung. **Cancel** verwirft den Entwurf.
- **Armour** zeigt in Card und Loadout die Summe aus Basiswert, Rüstung, Schild und konstanten Ausrüstungsmodifikatoren. **Armour breakdown** schlüsselt sie auf. Bei einer manuellen Card schaltet der GM die Berechnung über **Add gear to base armour and check weapon limits** ein. Erst den bisherigen Gesamtwert auf den Grundwert korrigieren. Ohne Aktivierung bleibt der alte manuelle Wert erhalten.
- Der GM pflegt bei Armor den numerischen Wert **Injury**, bei Equipment **Armour modifier**. **Armour already in profile** vermeidet doppelte Anrechnung. Kostenlose oder feste Stücke können trotzdem Schutz gewähren. Würfel, bedingte Effekte und Waffenmodifikatoren fließen nicht in die Schutzsumme ein. Der Schutz darf rechnerisch über 3 liegen. Bei −4 oder niedriger weist die Card auf die Grenze von −3 für den endgültigen Injury-Modifikator hin.
- **Waffenlimits** werden pro Kategorie geprüft. Je eine zweihändige oder bis zu zwei einhändige Waffen in Nah- und Fernkampf. Die Kaufkategorie bestimmt den Platz einer Pistole. Bajonette belegen keinen Nahkampfplatz. **Ignore weapon count** setzt diese Ausnahme bei eigenen Waffen. Schilde, Shield Combo, Strong, Cumbersome, Held, Heavy und verschiedene Granatentypen lösen situationsabhängige Hinweise aus. Der Editor bleibt speicherbar. Für eigene Waffen **Type / hands** als `1-Handed` oder `2-Handed` eintragen. Für Schilde `Shield` verwenden. **Shield Combo** gehört in **Limit / note** beider Teile.
- Grundlage sind Trench Crusade Digital Rulebook v1.1, S. 10, 22–23, 25–27, 33, 36, 39 und 43. Die Hinweise decken keine vollständige Prüfung individueller Sonderregeln oder ganzer Warbands ab.
- **Down effects** erscheint im Statblock bei **Down** direkt über den Basiswerten. **Other situations** zeigt zusätzliche Hinweise zu Abstürzen, Bloodbath, Reichweite, Initiative und Moral. Die Hinweise sind eine eigene Kurzfassung nach dem [Trench Crusade Digital Rulebook v1.1](https://www.trenchcrusade.com/app/uploads/2026/12/Trench-Crusade-Digital-Rulebook.pdf#page=23), Comprehensive Rules, S. 16 und 22–23. Für Sonderregeln gilt eure gespielte Fassung. Die Extension ändert weder Profilwerte noch Aktivierungen oder Würfe.

## Technik und Prüfungen

TypeScript und das offizielle SDK 3.1.0 binden die Extension an Owlbear an. Preact hält Editor und Live-Daten getrennt. Vite baut Oberfläche und Hintergrundseite als statische Dateien mit relativen Pfaden nach `dist/`. Fonts und Icons liegen lokal vor. Lizenzhinweise stehen in [THIRD-PARTY-NOTICES.txt](public/THIRD-PARTY-NOTICES.txt).

```sh
npm test
npm run build
npx playwright install chromium
npm run test:ui
```

Mit gesetztem `ARMOURY_FILE` prüft `node tests/armoury-audit.mjs` ergänzend den privaten Katalog 0.3.6 über alle Listen und deren Voraussetzungen.

Die Browserprüfung nutzt den letzten Build. Bei vorhandenem System-Chromium unter `/usr/bin/chromium` oder gesetztem Pfad in `CHROMIUM` entfällt der Installationsschritt. Sie prüft Demo und SDK mit einem simulierten Host, einschließlich vier getrennter Browserprofile für Aktivierungen, Rückfragen und Log. Die Live-Abnahme steht aus. Wenn die Umgebungsvariable `ARMOURY_FILE` den Pfad zur privaten Importdatei enthält, prüfen beide Testbefehle zusätzlich die Testfraktionen. Mit dem Gesamtkatalog 0.3.6 prüfen sie auch die Starter-Warbands, die Anlage einer privaten Kopie und die Listennamen. In PowerShell z. B. vorher `$env:ARMOURY_FILE = "C:\Tests\Armoury-All-0.3.6.json"` setzen.

## Manueller Raumtest mit GM und zwei Spielern

Für einen ersten Durchgang genügen GM und ein Spieler in getrennten Sitzungen. Für die Rechteprüfung den zweiten Spieler ergänzen.

1. Der GM veröffentlicht den Import. Einen Spieler erst danach beitreten lassen. Beide Spieler müssen den Katalog lesen können. Nur der GM sieht die Verwaltung. Als GM Character-Tokens A und B anlegen, Vorlagen zuordnen und die nativen Freigaben so setzen, dass Spieler 1 nur A und Spieler 2 nur B bearbeiten darf. Auf dem eigenen Token **Edit loadout** und Marker prüfen. Preise, Identität, Profilwerte und feste Ausrüstung bleiben gesperrt. Auf dem fremden Token **View Statblock** und die Kurztexte prüfen. Bearbeitungsfreigabe bei geöffneter Card entziehen und erneutes Schreiben prüfen.
2. Als Spieler die Stigmatic Nun mit Pistol und Warcross ausstatten (71 D). Währenddessen als GM Blood ändern. Beide Werte nach dem Speichern und Neuladen vergleichen. Death Commando mit Tormentor Chain und Gas Grenades kostet 100 D und 3 G. Weitere Fälle stehen in [PROJECT.md](PROJECT.md#beispiele-für-die-abnahme). Während der Bearbeitung einen Katalogpreis neu veröffentlichen. Die Card behält den alten Preis bis zur GM-Bestätigung.
3. Infection bei null aktivieren. Am Token darf erst ab 1 ein grüner Marker erscheinen. Tracking aus- und einschalten, wieder auf null zählen. Höhe des Modells im Profil speichern und unabhängig von Elevation prüfen. Zwischen allen Conditions wechseln, Activated separat schalten und negative Dezimalhöhe eingeben. Panel schließen, Raum neu laden, Werte vergleichen.
4. A kopieren. Alle Werte müssen anfangs gleich sein. Profil und Marker der Kopie ändern, Original kontrollieren. Beide verschieben, drehen, skalieren und zoomen. Mit runder und ovaler Base prüfen, ob alle Tokens auswählbar bleiben. Bei sichtbarem Token-Namen alle drei Marker und Down einstellen. Höhe zwischen 0, −1,5 und +2 Zoll wechseln. Bei normalem Zoom, Nahansicht und Übersicht prüfen, ob der Name frei bleibt, die drei Symbole wie auf der Card aussehen, neben ihren Zahlen bleiben und die sechs Felder getrennt lesbar sind.
5. A bei geöffneter Spielerkarte verbergen. Spieler dürfen weder Karte noch Overlay sehen. Auch unter Fog of War und am Nebelrand prüfen. A wieder einblenden, die Kopie löschen, Szene wechseln und zurückkehren. Auf Duplikate achten.
6. Auf einem Client **Down** auswählen und auf einem anderen die geöffnete Karte prüfen. Bei **Standing** und **Out of Action** muss die Liste verschwinden. Auf einer manuellen Card als GM vorhandenes Equipment testweise nach **Armor** verschieben, abbrechen und dann erneut verschieben und speichern. Keywords und unveränderte Profilwerte nach dem Neuladen prüfen.
7. Langes Profil mit mehreren Waffen und Sonderregeln speichern, erneut öffnen und vergleichen. Während der Bearbeitung das Layout wechseln. Scrollen, Touch-Bedienung, Schließen und Bedienbarkeit der Karte auf den Zielgeräten prüfen.

8. Standard Armour und Trench Shield zusammen prüfen. Bei Grundwert 0 muss −2 erscheinen, bei Anointed Heavy Infantry mit enthaltenem Schutz und zusätzlichem Schild −3. Eine zweite Pistol neben dem Schild sollte eine Warnung auslösen, das Entfernen der Pistole die Warnung aufheben. Im Lesefenster die Aufschlüsselung kontrollieren.

9. Über **Warbands** als Spieler 1 eine Warband mit zwei gleichen Modellen erstellen. Warband und Vorlage exportieren und in einem frischen Profil mit derselben Armoury importieren. Ausrüstung einer Kopie ändern, Kosten beider Modelle und des Rosters prüfen. Ein zu niedriges Budget muss warnen und Speichern zulassen.
10. Die Warband teilen. Als Spieler 2 erst später beitreten und Lesezugriff einschließlich Reserven prüfen. Als GM beide Zuweisungswege mit einer vorhandenen Card und einem leeren Token testen. Den GM und Spieler 1 dieselbe Szenenkopie öffnen lassen. Nach dem ersten Speichern muss der andere Client den veralteten Stand melden. Freigabe aufheben und auf beiden Tokens Profil, Marker, Elevation und Zugriffsrechte kontrollieren.

11. In der Szene eine Waffe im Warband-Editor ändern. Kosten und Waffen an der offenen Card überprüfen. Am Token einen zweiten Gegenstand hinzufügen und das geöffnete Roster prüfen. Gleichzeitig Marker oder Elevation ändern. Eine Kopie des Tokens, die Vorlage und die jeweils andere Warband-Version müssen unverändert bleiben. Einen Schreibversuch nach Rechteentzug prüfen.
12. Bei einem offenen Entwurf in Warbands, Statblock und Armoury jeweils den Titel mit Maus und Touch versetzen. Nach dem Loslassen Entwurf, Position und Scrollstand kontrollieren. Auf schmalen Geräten und nach einem Layoutwechsel prüfen, ob der Schließen-Button erreichbar bleibt.

## Grenzen von 0.6.3

- Szenenfreigaben benötigen passende Schreibrechte in Owlbear. Falls der Host das Teilen ablehnt, kann der GM eine exportierte Datei privat importieren und zuweisen. Eigentümer- und Revisionsprüfungen erfolgen in der Extension. Gleichzeitige Schreibzugriffe sind auch hier nicht atomar. Entwürfe vor Szenen- oder Rollenwechsel speichern.

- Der GM konfiguriert die nativen Tokenrechte. Owlbear filtert die beiden Bearbeitungsoptionen mit `UPDATE`. Das SDK bietet keine separate Abfrage der Berechtigung pro Token im geöffneten Popover. Die Extension prüft den zurückgelesenen Wert nach jedem Speichern und schließt die Karte bei Rollen- oder Raumrechteänderungen. Bei geänderter Einzelfreigabe im laufenden Spiel ist die Durchsetzung durch Owlbear entscheidend. Automatische Rechtevergabe für ganze Warbands ist offen.
- Die Trennung der Felder nach Rolle gilt in der Extension. Owlbear kontrolliert den Tokenzugriff. Es gibt keinen eigenen Server für Zugriffsrechte auf einzelne Felder.
- Der freigegebene Katalog liegt unter `io.github.masternoiza.skirmish/armoury` in den Szenenmetadaten, mit einer neuen Revision pro Veröffentlichung und im aktuellen Browser gzip-komprimiert. Die Extension begrenzt Importe auf 2.000.000 UTF-8-Bytes und 3.000 Einheiten und Angebote zusammen. Die tatsächlichen Grenzen für Szenenmetadaten im Raum prüfen.
- Schema 1 speichert Profil und Zustand je Item unter `io.github.masternoiza.skirmish/unit`. Unbekannte oder beschädigte Daten lösen einen Fehler aus. Die SDK-Typen nennen keine verbindliche Größenobergrenze für Item-Metadaten. Große Profile im Raum testen.
- Schreibvorgänge desselben Fensters laufen nacheinander. Veraltete Profilentwürfe werden zurückgewiesen. Das SDK sendet das Metadatenfeld als Ganzes. Gleichzeitige Schreibvorgänge verschiedener Clients sind nicht transaktional und können sich überschreiben.
- Bei unsichtbaren Tokens unterdrückt die Extension die lokale Statusleiste. Für Nebel ist die Darstellung der Attachment-Ebene durch Owlbear entscheidend. Bis zur Prüfung keine vertraulichen Angaben in Profilen speichern.
- Die Demo und die simulierten SDK-Prüfungen belegen weder echte Multiplayer-Synchronisation noch die Live-Berechtigungen oder das Verhalten physischer Touchgeräte.
