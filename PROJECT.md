# Owlbear Skirmish Companion — Projektkonzept v0.1

Stand: 20.12.2026 · Arbeitstitel, noch kein veröffentlichter Produktname.

## 1. Ziel und Prinzipien

Eine kleine, auf den konkreten Bedarf zugeschnittene Owlbear-Rodeo-Extension zur Verwaltung von Trench-Crusade-Gefechten. Owlbear bleibt das VTT: Karte, Tokens, Bewegung, Messwerkzeuge, Raum und Multiplayer werden nicht neu implementiert.

Die Extension ersetzt die bisher zweckentfremdete TTRPG-Statblock-/Initiative-Extension Forge. Sie vereint Tokenzustände, Statblocks, einen Battle Manager, einen manuellen Dice Roller und eine Warband Library. Entscheidungen über Regeln, gültige Aktionen und Auswirkungen von Würfen bleiben vollständig bei den Spielern.

**Nicht im Umfang:** Regelwerkimplementierung, automatische Schadens-/Trefferauflösung, automatische Zugzwänge, KI, Armeelisten-Legalitätsprüfung, automatische Deckungs-/LoS-/Reichweitenprüfung, Bewegungs- oder Geländesimulation, Kampagnenverwaltung, integrierte offizielle Einheiten-/Waffendatenbank, eigener VTT-Client. Keine klassischen HP, keine per Modell ausgewürfelte Initiative.

Die Oberfläche soll schlank, schnell bedienbar und in englischer Spielterminologie gehalten sein. Das Konzept enthält neben den fest besprochenen Funktionen auch ausdrücklich als Vorschlag gekennzeichnete Umsetzungsdetails; diese dürfen bei Bedarf angepasst werden.

## 2. Token Manager

### Direkt am Token sichtbar (Ort: Spielbrett)

| Anzeige | Verhalten |
|---|---|
| Blood Markers | Aktueller Zähler |
| Blessing Markers | Aktueller Zähler |
| Infection Markers | Nur sichtbar, wenn für dieses Modell Tracking aktiviert ist |
| Condition | Standing, Down oder Out of Action |
| Activated | True/False sichtbar unterscheidbar, z. B. Häkchen/ausstehender Zustand |

Vorschlag für eine platzsparende Darstellung: rote, goldene und grüne Marker mit Zahlen; zusätzlich kurze, auch ohne Farben erkennbare Statuszeichen. Anzahl null darf bei Blood/Blessing kompakt entfallen, sofern das im Kontextmenü eindeutig erkennbar bleibt. Bei aktivierten Infection Markers auch null anzeigen. Down und Out of Action klar unterscheiden. Die eigentliche Miniatur und Base sollen nicht dauernd verdeckt, verschoben, rotiert oder verändert werden.

Elevation wird mit einem manuellen numerischen Wert (in Zoll, relativ zum Szenenbezug) gespeichert. Eine dezente Höhenanzeige am Token ist ein optionaler UX-Vorschlag, nicht Teil der zwingend vereinbarten fünf Anzeigegruppen.

### Im Token-Kontextmenü

- Blood Markers +/−
- Blessing Markers +/−
- Infection Tracking aktivieren/deaktivieren; Zähler +/− bei Aktivierung
- Condition setzen: Standing / Down / Out of Action
- Activated umschalten
- Elevation ändern
- Statblock öffnen

Praktische SDK-Einschränkung: native Kontextmenüeinträge sind Buttons, kein beliebiges HTML-Menü. Daher darf eine kompakte, über einen nativen Kontextmenüeintrag geöffnete Token-Controls-Popover die Zähler, Toggles und Höhensteuerung zusammenfassen. Statblock soll direkt über einen klar beschrifteten nativen Eintrag erreichbar sein. Nicht für jede Einstellung ein großes separates Fenster öffnen.

**Zustände:** Alle Änderungen ausdrücklich manuell. Down und Out of Action sind alternative Werte desselben Zustandsfelds; Standing stellt den Normalzustand wieder her. Kein automatischer Wechsel zu Out of Action bei irgendeiner Markerzahl. Out of Action entfernt das Token nicht aus der Szene; eine Rücknahme bleibt möglich. Activated unabhängig von Condition und Markern. Zähler sind nichtnegative ganze Zahlen; kein spielregelbedingtes Maximum erzwingen. Vorschlag: beim Abschalten des Infection Trackings den Wert behalten, beim Wiedereinschalten wieder sichtbar machen. Kein verstecktes Löschen von Markern.

Nur zugeordnete Charakter-/Einheiten-Tokens verwalten, nicht Kartenbilder, Gelände, Notizen oder eigene Overlay-Objekte. Eine neue Einheit kann über das Kontextmenü einem bestehenden Token zugeordnet oder aus einer Vorlage befüllt werden. Multi-Selection darf übersichtlich als nicht unterstützt behandelt werden, statt versehentlich Werte auf mehrere Modelle zu schreiben.

### Abnahme

- Zwei Tokeninstanzen mit derselben Vorlage haben unabhängig voneinander veränderliche Marker, Zustände und Elevation.
- Jeder Kontextmenübefehl wirkt auf das richtige Token; Status lässt sich wieder zurücknehmen.
- Marker/Status erscheinen ohne manuelles Neuladen und bleiben nach Schließen des Panels oder Neuladen erhalten.
- Anzeige folgt einem bewegten Token, bleibt bei Rotation/Skalierung sinnvoll lesbar, stört weder Auswahl noch Ziehen und wird nach Löschen/Szenenwechsel bereinigt. Bei Kopien keine doppelten Overlays oder falsche Verknüpfungen.
- Verborgene Tokens dürfen durch Overlays oder Listen nicht unbeabsichtigt verraten werden. Beide Spieler sehen die für sie zugänglichen Zustände konsistent; Rechte und Mehrspieler-Synchronisation praktisch prüfen.

## 3. Unit Cards (Statblock)

Öffnen per Token-Kontextmenü, explizit per X schließen. Eine kompakte, gut lesbare und ggf. vertikal scrollbare Card für genau die ausgewählte Einheit; die aktuelle Karte/Spielbrettansicht bleibt nutzbar. Änderungen am Tokenzustand sollen unmittelbar angezeigt werden.

### Inhalt

- Einheitenname, optional individueller Modellname, Fraktion/Warband-Zuordnung.
- **Movement, Ranged, Melee, Armour, Base** gemeinsam in einer kleinen Profilzeile.
- Waffen mit Profilwerten: Name, Typ, Reichweite, Würfel-/Injury-Modifikatoren, Keywords und optionale Sonderregeln. Mehrere Waffen möglich.
- Ausrüstung: Name und Beschreibung, optional weitere Werte/Kosten.
- Keywords: Name und optionale Kurzbeschreibung.
- Sonderfähigkeiten: Name und Beschreibung; auch Sonderaktionen, sofern vom Nutzer eingetragen.
- Aktuelle Marker und Zustände einschließlich Activated und Elevation.
- Ducat Cost, Glory Cost: getrennte Beträge; keine Umrechnung.

Die Profilwerte müssen Ausnahmefälle unterstützen: Movement kann z. B. einen Bewegungstyp enthalten, Base kann rund oder oval sein, Ranged/Melee können sowohl einen vorzeichenbehafteten Würfelwert als auch nicht verfügbar oder eine Sonderregel enthalten. Armour ist ein Profil-/Anzeigewert, keine automatisch angewandte Rüstungslogik. In der ersten Version sind flexible Textwerte mit klarer Darstellung vertretbar; keine Annahme, dass alle Werte einfache positive Zahlen sind.

Die Card verwendet die tatsächliche Ausrüstung der Tokeninstanz, nicht automatisch jede für den Einheitentyp theoretisch erlaubte Ausrüstung. Profildaten und Ausrüstung sollen im manuellen Editor bearbeitbar sein; eine Vorlage darf in eine Instanz kopiert werden. Vorschlag: gesonderter Edit-Modus statt versehentlicher Bearbeitung beim Lesen. Statuswerte stammen aus denselben Tokenmetadaten wie das Kontextmenü.

Abnahme: Statblock zeigt alle geforderten Felder, unterstützt beliebig viele Einträge in den Listen, kann geschlossen und wieder geöffnet werden; Markeränderungen bleiben konsistent. Vorschau-/Dummyprofile sind eindeutig fiktive Testdaten.

## 4. Battle Manager

Zentrales Extension-Panel mit kompakter Übersicht über die teilnehmenden Warbands und ihre Modelle.

- Turn counter, manuell kontrollierbarer Phasenwechsel (Initiative, Activation, Morale).
- Manuell wählbare aktive Warband/Initiativezuordnung; keine feste modellbasierte Initiative.
- Gruppierung der zugeordneten Modelle nach Warband; beide Warbands gleichzeitig einsehbar.
- Pro Modell: Name (optional kleine Tokenminiatur), Blood/Blessing/Infection, Condition und Activated; Schnellzugriff auf Statblock und Tokenzustände.
- Aktivierungsfortschritt pro Warband als einfache Anzeige der gespeicherten Zustände, keine Erzwingung einer Reihenfolge.
- Manuell verwaltbarer Warband-Moralzustand (z. B. ein Shaken-Toggle); keine Berechnung von Moralchecks.
- Vorschlag: explizite Aktion „Next Turn“ erhöht die Turnnummer und setzt nach transparenter Bestätigung Activated für die teilnehmenden Modelle zurück. Andere Zustände, Marker und Elevation werden nicht automatisch verändert. Alternativ separater Reset-Button. Kein Reset alleine durch den Wechsel der Phase.
- Markieren/Abwählen einer aktiven Einheit optional; sichtbare Zuordnung der Warbands, keine Gleichsetzung einer Warband mit einem bestimmten Owlbear-Account.

Abnahme: Die Liste aktualisiert sich bei Änderungen direkt am Token und umgekehrt. Der Fortschritt basiert auf Aktionen des Nutzers, nicht auf einer zweiten Zustandskopie. Man kann Aktionen korrigieren, eine andere Seite wählen und den Fortschritt ohne Regelzwang ändern. Wechsel der Szene mischt keine Gefechtszustände.

## 5. Dice Roller

Ein eigener schlanker Würfelbereich für manuell konfigurierte D6-Pools. Kein mechanischer Link zwischen Statblock und Würfelprobe erforderlich.

- Auswahl eines Grundpools: zwei oder drei behaltene D6 (benannte Presets Success, Injury, Bloodbath als Bedienhilfen).
- +/- DICE per Buttons bzw. numerischer Eingabe: zusätzliche D6, bei positivem Wert höchste, bei negativem Wert niedrigste Würfel behalten. Ohne Modifikator werden alle Grundwürfel behalten.
- Optionaler frei eingegebener numerischer Summenmodifikator für Injury und andere manuell gewählte Zwecke; keine Werte aus Einheiten oder Ausrüstung übernehmen.
- Wurf zeigt einzelne Würfel, welche gewertet bzw. verworfen wurden, und Summe samt Modifikator. Keine automatische Deutung als Erfolg, Down, Out of Action oder kritischer Treffer.
- Empfehlung: kleine gemeinsame Wurfhistorie mit Spielername, Würfelformel und Ergebnis; zunächst nur so weit, wie eine einfache rein clientseitige Lösung zuverlässig ist. Mehrspieler-Wurfmeldungen können über die SDK-Broadcast-API gesendet werden; keine persistente globale Historie versprechen.

Abnahme: feste Testwürfel bestätigen Keep Highest / Lowest und Summenmodifikator für zwei und drei behaltene Würfel; echte Würfe liefern Werte 1–6. Ergebnis hat keinerlei Seiteneffekt auf Tokenzustände.

## 6. Warband Library

- Wiederverwendbare Einheitenvorlagen erstellen, bearbeiten, duplizieren und löschen.
- Varianten mit unterschiedlichen Waffen/Ausrüstung bilden und benennen.
- Warband zusammenstellen und speichern; mehrere unabhängige Modelle desselben Einheitentyps erlauben.
- Ducat- und Glory-Kosten pro Modell und als bloße Summe pro Warband anzeigen; keine Budget-/Legalitätsprüfung.
- Vorhandenem Owlbear-Token eine Einheiten-/Varianten-Vorlage sowie eine Warband zuweisen.
- Optionaler Import/Export kompletter Warbands und einzelner Vorlagen als versioniertes JSON; für das fertige Library-Modul obligatorisch. Format und Prüfergebnis dokumentieren. Ungültige Daten ablehnen, bestehende Daten nicht ohne Bestätigung überschreiben.
- Manuelle Tokenbild-Zuordnung bzw. Nutzung vorhandener Bildtokens; keine automatische Massenplatzierung und keine Einbettung großer Bilddateien in die Metadaten.
- Private, vom Nutzer importierte Daten; keine vorinstallierte vollständige offizielle Einheiten- oder Ausrüstungsdatenbank und keine Übernahme fremder Regeltexte/Artwork in die verteilte Anwendung.
- Vorschlag: Bibliothek zunächst lokal im Browser speichern, JSON als portables Backup. Ein fremder Browser muss die Bibliothek nicht installiert haben, um freigegebene, in der Szene platzierte Statblocks zu sehen. Keine Zusage einer browserübergreifend synchronisierten Bibliothek ohne separate technische Prüfung.

Abnahme: Vorlage/Warband kann erstellt, exportiert, in einer sauberen Instanz importiert, geändert und erneut verwendet werden. Mehrere platzierte Modelle bleiben unabhängig. Template-Änderungen verändern platzierte Modelle nicht ungefragt. Kosten addieren sich korrekt, alte und neue Daten werden nicht still überschrieben.

## 7. Technische Leitplanken (Empfehlungen, keine starre Architektur)

### Datenverantwortlichkeiten

| Ebene | Inhalt |
|---|---|
| UnitTemplate/Variant | Stabile ID, Name, Fraktion, Profil, Waffen, Ausrüstung, Keywords, Fähigkeiten, Kosten |
| WarbandDefinition | ID, Name, Roster mit individuellen Mitglieds-IDs, Referenzen oder Snapshots ihrer Loadouts |
| PlacedUnit | Zuordnung zu Template/Variante und Warband, individueller Name, vollständig lesbarer Profil-/Loadout-Snapshot, Token-ID aus Owlbear |
| TokenState | Blood/Blessing/Infection + Tracking-Schalter, Condition, Activated, Elevation |
| BattleState | Turn, Phase, aktive/initiativberechtigte Warband, manuelle Moralzustände; ggf. explizite Teilnehmer-IDs |
| UI State | Offene Fenster, Auswahl, Filter; lokal, nicht Teil des geteilten Spielzustands |

Eine konkrete Datenstruktur soll Codex aus diesen Anforderungen ableiten. Kein Zwang zu exakten Interface-Namen. Einzelne Kostenfelder dürfen nicht mit anderen Beträgen doppelt addiert werden; Vorschlag: pro Modell gespeicherte Gesamtwerte, optional Einzelkosten in Ausrüstung.

- Gemeinsamer Spielzustand persistent in namespaced Owlbear-Item-/Scene-Metadaten. Kleine, getrennte Datenfelder bzw. gezielte Teil-Updates verwenden; keine vollständige veraltete Szene zurückschreiben. Keine Metadatenschlüssel anderer Extensions anfassen. Schema versionieren. SDK-Größenlimits prüfen; ganze Bibliothek niemals einfach als ein Room-Metadata-Blob ablegen (Room-Metadaten sind laut Dokumentation begrenzt).
- Aus den gespeicherten Werten abgeleitete lokale Token-Overlays prüfen; alternativ eine zuverlässige, gemeinsam synchronisierte Attachment-Lösung. Nicht gleichzeitig beides als Zustandsquelle einsetzen. Attachments sollen Auswahl/Treffererkennung nicht blockieren. Sichtbarkeit, Zoom, Skalierung, Rotation, Verschieben, Löschen, Kopieren, Scene Ready/Wechsel und Listener-Cleanup testen. Bei über die Base hinausragender Waffenabbildung Positionierung visuell prüfen; Base-Bezug und Zoomverhalten dürfen nicht still als korrekt angenommen werden.
- Verlässliche Rechte: Spielleiter/Spieler gemäß tatsächlichen Owlbear-Rollen, Tokenrechten und Raumfreigaben. Kein selbst erfundener Eigentümerbegriff aus dem Ersteller eines Tokens. Einfache Bedienung für kooperierende Spieler, keine schwere zusätzliche Auth-Infrastruktur. Keine versteckten Tokeninformationen preisgeben.
- Bei parallelen Updates keine fremden Marker oder Statblocks durch alte Zustandskopien überschreiben; schnelle Klickfolgen testen. SDK bietet nicht automatisch eine garantierte transaktionale Mehrspieler-Logik. Falls eine Konfliktfreiheit nicht nachweisbar ist, Grenze dokumentieren und UI sauber synchronisieren.
- Static frontend, offizielles @owlbear-rodeo/sdk, TypeScript als Empfehlung. Codex darf geeignetes leichtgewichtiges Build-Setup und Testwerkzeuge wählen. Manifest, relative Assetpfade (auch bei Hosting im Unterpfad), lokale Entwicklungsanleitung und Produktionsbuild bereitstellen. Keine externe Datenbank für v0.1.
- Standalone-Test-/Vorschaumodus mit Fixtures ist nützlich, um UI und Zustandsoperationen ohne echte Owlbear-Room-Verbindung zu testen. Echter SDK-Betrieb bleibt davon getrennt. Keine Mock-Ergebnisse als reale Integration ausgeben.
- Deployment erst nach explizitem Auftrag; für Tests zunächst lokaler Server/Manifest-URL nach offizieller Anleitung.

## 8. Roadmap

| Meilenstein | Umfang und Ergebnis |
|---|---|
| 0.1 | Technische Basis + Token Manager + Unit Cards. In Owlbear installierbarer, lokal startbarer Prototyp; manuelle Eingabe von Profil/Loadout, kein Library-Zwang. |
| 0.2 | Battle Manager. Gruppierte Einheiten, manuelle Phasen/Turns/Aktivierungen, Fortschritt, Moralzustand. |
| 0.3 | Warband Library. Vorlagen/Varianten/Roster speichern, zuordnen, JSON-Import/-Export. |
| 0.4 | Dice Roller. Manuelle Würfelpools und Modifikatoren; Ergebnis ohne Regelauswertung. |
| 1.0 | Konsolidierte UX, reale Multiplayer-Verifikation, Stabilität, Dokumentation und optionales Hosting. |

Keine Zeitvorgaben. Die Nummern und Reihenfolge sind vorgeschlagen; nach jedem Meilenstein in Owlbear praktisch erproben und bei Bedarf anpassen. Kein Feature aus späteren Meilensteinen vorwegnehmen, nur weil es sich technisch anbieten würde.

## 9. Offene UX-Entscheidungen

Nicht als Blocker behandeln, wenn eine kleine reversible Standardlösung möglich ist. In einer ersten Vorschau zur Diskussion stellen:

- Konkrete Position und Größe der Marker/Statuszeichen relativ zur Base; besonders bei unterschiedlichen Basegrößen, Ausschnitten und überstehenden Waffen.
- Einzelne native Kontextmenüpunkte versus ein kompakter gemeinsamer Controls-Popover; Statblock direkt erreichbar halten.
- Card-Größe, Andocken und Edit-Modus.
- Optional sichtbare Höhenangabe; wenn eine andere Extension bereits Elevation anzeigt, später Interoperabilität prüfen (nicht voraussetzen).
- Bibliotheksspeicherung je Browser, gemeinsame Warband-Dateien; ob später zusätzliche synchronisierte Bibliothek benötigt wird.
- Form und Dauer einer Wurfhistorie.

## 10. Offizielle technische Referenzen

Diese Quellen sind Wegweiser; Codex soll vor Verwendung die aktuelle SDK-Version und Typen prüfen.

- Owlbear SDK Einstieg: https://docs.owlbear.rodeo/extensions/getting-started/
- Lokale Installation: https://docs.owlbear.rodeo/extensions/tutorial-hello-world/install-your-extension/
- Manifest: https://docs.owlbear.rodeo/extensions/reference/manifest/
- Context Menu: https://docs.owlbear.rodeo/extensions/apis/context-menu/
- Popover: https://docs.owlbear.rodeo/extensions/apis/popover/
- Metadata: https://docs.owlbear.rodeo/extensions/reference/metadata/
- Scene: https://docs.owlbear.rodeo/extensions/apis/scene/
- Items: https://docs.owlbear.rodeo/extensions/apis/scene/items/
- Item/Attachment: https://docs.owlbear.rodeo/extensions/reference/items/item/
- Room und Permissions: https://docs.owlbear.rodeo/extensions/apis/room/
- Broadcast: https://docs.owlbear.rodeo/extensions/apis/broadcast/

## 11. Übergabe an Codex

AGENTS.md enthält die dauerhaften Arbeitsanweisungen; START.md enthält den einmaligen Startauftrag. Dieses Konzept ist die fachliche Quelle für die Features, nicht eine Beschreibung bereits implementierter Funktionen. Nach einer Änderung des Produktumfangs das Konzept aktualisieren. Die Volltexte der Spielregel-PDFs und die bisherigen Miniaturen werden für das Scaffold nicht benötigt. Daten und eigene Assets können bei späterem Bedarf getrennt bereitgestellt werden.

Zur Struktur des Handoffs konsultiert:
- https://learn.chatgpt.com/docs/agent-configuration/agents-md
- https://learn.chatgpt.com/docs/prompting
- https://developers.openai.com/blog/rethinking-skills-and-prompts-for-gpt-6-astra
- https://developers.openai.com/cookbook/examples/codex/iterating-development-workflows-with-codex
