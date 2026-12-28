# Owlbear Skirmish Companion — Projektkonzept – Stand 0.6.3

Arbeitstitel, noch kein veröffentlichter Produktname. Der aktuelle Funktionsstand ist in der README beschrieben.

## 1. Ziel und Prinzipien

Eine kleine, auf den konkreten Bedarf zugeschnittene Owlbear-Rodeo-Extension zur Verwaltung von Trench-Crusade-Gefechten. Owlbear bleibt das VTT: Karte, Tokens, Bewegung, Messwerkzeuge, Raum und Multiplayer werden nicht neu implementiert.

Die Extension ersetzt die bisher zweckentfremdete TTRPG-Statblock-/Initiative-Extension Forge. Sie vereint Tokenzustände, Statblocks, einen Battle Manager, einen manuellen Dice Roller und eine Warband Library. Entscheidungen über Regeln, gültige Aktionen und Auswirkungen von Würfen bleiben vollständig bei den Spielern.

**Nicht im Umfang:** Regelwerkimplementierung, automatische Schadens-/Trefferauflösung, automatische Zugzwänge, KI, Armeelisten-Legalitätsprüfung, automatische Deckungs-/LoS-/Reichweitenprüfung, Bewegungs- oder Geländesimulation, Kampagnenverwaltung, integrierte offizielle Einheiten-/Waffendatenbank, eigener VTT-Client. Keine klassischen HP, keine per Modell ausgewürfelte Initiative.

Die Oberfläche soll schlank, schnell bedienbar und in englischer Spielterminologie gehalten sein. Das Konzept enthält neben den fest besprochenen Funktionen auch ausdrücklich als Vorschlag gekennzeichnete Umsetzungsdetails; diese dürfen bei Bedarf angepasst werden.

### Verbindliche Ergänzungen für 0.1

Diese Entscheidungen konkretisieren die ursprünglichen Vorschläge und haben bei Abweichungen Vorrang.

- Zielbesetzung ist ein GM mit zwei Spielern. Der GM vergibt die Bearbeitung über Owlbears native Tokenrechte. Alle Spieler dürfen sichtbare, anklickbare Einheiten lesen. Nur die jeweils Berechtigten und der GM dürfen Zustände und Profile ändern. Eine automatische Rechtevergabe für ganze Warbands bleibt eine spätere Prüfoption.
- Als Bilder dienen einheitlich große transparente PNGs in Draufsicht. Die Mitte der runden oder ovalen Base liegt in der Bildmitte. Körperteile und Waffen können überstehen.
- Eine Kopie übernimmt alle Werte einschließlich Gefechtszustand und Höhe. Anschließend lassen sich Original und Kopie unabhängig bearbeiten. Elevation erlaubt negative und dezimale Zollwerte.
- Pro Spieler ist höchstens eine Unit Card gleichzeitig geöffnet. Warband und Fraktion sind zunächst getrennte Freitextfelder.
- Desktop, Tablet und Smartphone werden unterstützt. Ein direkt erreichbarer Desktop/Mobile-Schalter im Panel und auf der Karte wechselt zwischen kompakter Mausbedienung und größeren Touch-Bedienelementen. Die Vorauswahl orientiert sich am Eingabegerät. Die manuelle Wahl gilt lokal pro Browser und der Wechsel erhält laufende Eingaben.
- Für 0.1 erfolgt die Zuordnung zu einem bestehenden Character-Token manuell. Die Vorlagenzuordnung folgt mit der Library.

## 2. Token Manager

### Direkt am Token sichtbar (Ort: Spielbrett)

| Anzeige | Verhalten |
|---|---|
| Blood Markers | Aktueller Zähler |
| Blessing Markers | Aktueller Zähler |
| Infection Markers | Nur bei aktiviertem Tracking und positivem Zähler am Token sichtbar |
| Condition | Standing, Down oder Out of Action |
| Activated | True/False sichtbar unterscheidbar, z. B. Häkchen/ausstehender Zustand |
| Elevation | Manuelle Höhe in Zoll relativ zum Szenenbezug, auch bei null sowie bei negativen und dezimalen Werten sichtbar |

Am Token erscheinen die Symbole der Card mit ihren Zählerständen. Ein roter Tropfen steht für Blood, eine goldene Sonne für Blessing und ein grünes Biohazard-Symbol für Infection. Die Statuszeichen bleiben auch ohne Farben erkennbar. Blood, Blessing und Infection bei null am Token ausblenden. Bei aktivem Tracking zeigt die Unit Card den Infection-Zähler auch bei null. Down und Out of Action klar unterscheiden. Die eigentliche Miniatur und Base sollen nicht dauernd verdeckt, verschoben, rotiert oder verändert werden.

Die sechs Anzeigen bilden eine gemeinsame Statusleiste. Ihre Felder dürfen beim Zoomen nicht ineinanderrutschen. Die Höhenanzeige verwendet ein Bergsymbol und die Zollangabe.

### Im Token-Kontextmenü

Über **Statblock** öffnen der GM und berechtigte Spieler direkt die vollständige Unit Card mit Blood, Blessing, Infection-Tracking und Zähler, Condition, Activated und Elevation. Die eigenständige Kurzübersicht entfällt ab 0.5.1. **View Statblock** ermöglicht Spielern das Lesen aller sichtbaren Einheiten. Der Eintrag bleibt auch für Besitzer sichtbar, da das SDK den nativen UPDATE-Filter nur positiv abfragt.

**Zustände:** Alle Änderungen ausdrücklich manuell. Down und Out of Action sind alternative Werte desselben Zustandsfelds; Standing stellt den Normalzustand wieder her. Kein automatischer Wechsel zu Out of Action bei irgendeiner Markerzahl. Out of Action entfernt das Token nicht aus der Szene; eine Rücknahme bleibt möglich. Activated unabhängig von Condition und Markern. Zähler sind nichtnegative ganze Zahlen; kein spielregelbedingtes Maximum erzwingen. Vorschlag: beim Abschalten des Infection Trackings den Wert behalten, beim Wiedereinschalten wieder sichtbar machen. Kein verstecktes Löschen von Markern.

Nur zugeordnete Charakter-/Einheiten-Tokens verwalten, nicht Kartenbilder, Gelände, Notizen oder eigene Overlay-Objekte. Eine neue Einheit kann über das Kontextmenü einem bestehenden Token zugeordnet oder aus einer Vorlage befüllt werden. Multi-Selection darf übersichtlich als nicht unterstützt behandelt werden, statt versehentlich Werte auf mehrere Modelle zu schreiben.

### Abnahme

- Zwei Tokeninstanzen mit derselben Vorlage haben unabhängig voneinander veränderliche Marker, Zustände und Elevation.
- Jeder Kontextmenübefehl wirkt auf das richtige Token; Status lässt sich wieder zurücknehmen.
- Marker/Status erscheinen ohne manuelles Neuladen und bleiben nach Schließen des Panels oder Neuladen erhalten.
- Anzeige folgt einem bewegten Token, bleibt bei Rotation/Skalierung sinnvoll lesbar, stört weder Auswahl noch Ziehen und wird nach Löschen/Szenenwechsel bereinigt. Bei Kopien keine doppelten Overlays oder falsche Verknüpfungen.
- Verborgene Tokens dürfen durch Overlays oder Listen nicht unbeabsichtigt verraten werden. Beide Spieler sehen die für sie zugänglichen Zustände konsistent; Rechte und Mehrspieler-Synchronisation praktisch prüfen.

### Extension-Menü und Vorlagen ab 0.5.1

- **Tools** enthält die drei Fenster Battle Manager, Warbands und Armoury mit einer kurzen Beschreibung. **Tutorial** führt durch Aufbau, Kartenbedienung und Gefecht.
- Listenfilter zeigen Fraktions- und Variantennamen aus dem veröffentlichten Katalog. Die IDs für gespeicherte Zuordnungen bleiben stabil.
- **Warbands → Templates → Starter warbands** erzeugt pro Auswahl eine private Kopie mit eigenen Mitglieds-IDs. Eine Vorlage je Grundfraktion mit 700 Dukaten und 0 Glory verwendet Verweise auf den Katalog 0.3.6. Fehlende Einträge blenden nur die betroffenen Vorlagen aus.

## 3. Unit Cards (Statblock)

Öffnen per Token-Kontextmenü, explizit per X schließen. Eine kompakte, gut lesbare und ggf. vertikal scrollbare Card für genau die ausgewählte Einheit; die aktuelle Karte/Spielbrettansicht bleibt nutzbar. Änderungen am Tokenzustand sollen unmittelbar angezeigt werden.

**0.4.0** Fähigkeiten und Zauber erhalten einzeln aufklappbare Erläuterungen. Der separate Katalog 0.3.5 ergänzt englische Spielhilfen zu Fähigkeiten und Upgrades. Bei festen und gekauften Goetic Powers bleiben Typ und Kosten zugeklappt sichtbar. Die Snapshot-Regel für bestehende Cards gilt weiter.

### Inhalt

- Einheitenname, optional individueller Modellname, Fraktion/Warband-Zuordnung.
- **Movement, Ranged, Melee, Armour, Base, Height** gemeinsam in einer kompakten Profilübersicht. Model height ist die Körpergröße der Miniatur einschließlich frei eingegebener Maßeinheit. Sie dient als Referenz für Sichtlinie und Deckung und ist unabhängig von Elevation. Ältere Profile dürfen diesen Wert auslassen.
- Waffen mit Profilwerten: Name, Typ, Reichweite, Würfel-/Injury-Modifikatoren, Keywords und optionale Sonderregeln. Mehrere Waffen möglich.
- **Armor** direkt unter **Weapons** und vor **Equipment**. Mehrere manuell eingetragene Rüstungsteile mit Name, Injury-Modifikator, Keywords, Beschreibung und Werten/Kosten. Ältere Equipment-Einträge nur auf ausdrückliche Auswahl im Editor verschieben. Die Basiswerte bleiben unabhängig von den einzelnen Gegenständen.
- Ausrüstung: Name und Beschreibung, optional weitere Werte/Kosten.
- Keywords: Name und optionale Kurzbeschreibung. In den Listen und bei Waffen sowie Rüstung ein Tag-Symbol vor den Keywords anzeigen.
- Bei **Down** zwischen den aktuellen Zuständen und den Basiswerten eine kurze Liste der Effekte einblenden. Bei Standing und Out of Action ausblenden. Zusätzliche Situationen aufklappbar halten. Die Liste dient allein als Gedächtnisstütze.
- Sonderfähigkeiten: Name und Beschreibung; auch Sonderaktionen, sofern vom Nutzer eingetragen.
- Aktuelle Marker und Zustände einschließlich Activated und Elevation.
- Ducat Cost, Glory Cost: getrennte Beträge; keine Umrechnung.

Die Profilwerte müssen Ausnahmefälle unterstützen: Movement kann z. B. einen Bewegungstyp enthalten, Base kann rund oder oval sein, Ranged/Melee können sowohl einen vorzeichenbehafteten Würfelwert als auch nicht verfügbar oder eine Sonderregel enthalten. Armour ist ein Profil-/Anzeigewert, keine automatisch angewandte Rüstungslogik. In der ersten Version sind flexible Textwerte mit klarer Darstellung vertretbar; keine Annahme, dass alle Werte einfache positive Zahlen sind.

Die Card verwendet die tatsächliche Ausrüstung der Tokeninstanz, nicht automatisch jede für den Einheitentyp theoretisch erlaubte Ausrüstung. Profildaten und Ausrüstung sollen im manuellen Editor bearbeitbar sein; eine Vorlage darf in eine Instanz kopiert werden. Vorschlag: gesonderter Edit-Modus statt versehentlicher Bearbeitung beim Lesen. Statuswerte stammen aus denselben Tokenmetadaten wie das Kontextmenü.

Abnahme: Statblock zeigt alle geforderten Felder, unterstützt beliebig viele Einträge in den Listen, kann geschlossen und wieder geöffnet werden; Markeränderungen bleiben konsistent. Vorschau-/Dummyprofile sind eindeutig fiktive Testdaten.

## 3a. Armoury und Einheitenprofile für 0.2

Die folgenden Festlegungen gelten ab 0.2 und ersetzen für diesen Stand die freien Spielerrechte im Profileditor aus 0.1. Abschnitt 3 beschreibt den bisherigen Stand 0.1.6.

**Umsetzung 0.2.0** Der GM veröffentlicht eine Revision pro Szene über das Extension-Panel. Die beiden Grundlisten werden separat als privates JSON importiert. Ausgewählte Angebote, Preisänderungen, Profilkopie und Kurztexte liegen am Token. Nach erneuter Veröffentlichung bestätigt der GM die Vorschau pro bestehendem Modell. Bis dahin bleiben die gespeicherten Werte und der Gefechtszustand nutzbar. Spieler können ihre Auswahl danach erneut bearbeiten. Das Warband-Budget bleibt einem späteren Meilenstein vorbehalten.

**Ergänzung 0.2.1** Die Anzeige von Armour ergibt sich aus dem gespeicherten Profil und konstanten Schutzwerten des Loadouts. Bereits eingerechnete Rüstung bleibt markiert. Die Card zeigt die vollständige Summe samt aufklappbarer Aufschlüsselung. Der Grenzwert −3 gilt nach Verrechnung aller Modifikatoren auf den Injury Roll. Bei höherem Schutz erscheint ein Hinweis. Waffenanzahl je Kategorie, belegte Hände, Schilde, Rüstungen, Granatentypen und einschlägige Keywords werden ohne Speichersperre geprüft. Bestehende manuelle Cards wechseln nur auf Wunsch des GM zur Berechnung. Die erweiterte Suche zeigt auf Wunsch auch feste Gegenstände und Referenzeinträge aus gesonderten Listen. Ohne Listenpreis ist für eine GM-Ausnahme ein ausdrücklich gesetzter Preis nötig.

**Ergänzung 0.3.4** Warband und Token verwenden dieselbe Berechnung aus Vorlage, fester Ausrüstung und Käufen. Optionale Katalogfelder setzen und verändern Movement, Ranged und Melee, berücksichtigen Mindestdurchmesser runder Bases, ergänzen oder entfernen Modell-Keywords und entfernen benannte Profilfähigkeiten. Bei Konflikten und unklaren Formaten erscheint ein Hinweis. Individuelle GM-Vorgaben am Token bleiben getrennt von der Warband. Die Card speichert die Aufschlüsselung mit dem Profil. Situative Effekte, Waffenwerte und Entscheidungen im Gefecht werden nicht in die Modellwerte eingerechnet.

**Offene Abnahme** Im echten Raum die Größe des Katalogs, späteren Beitritt, Rollenwechsel, Entzug einzelner Freigaben und gleichzeitiges Speichern mit zwei Spielern prüfen. Beim Martyr Penitent ist der Listenwert vorläufig mit 30 Dukaten angesetzt. Die Wiederbelebung für 45 Dukaten wird getrennt behandelt.

### Inhalt und Auswahl

- Mit den vollständigen Grundlisten von **Trench Pilgrims** und **Heretic Legions** beginnen. Alle 7 bzw. 8 regulären Einträge erfassen. Martyr Penitent als Kampagnenprofil und Heretic Legionnaire als Upgrade mit genau einer Profilwahl behandeln. Varianten und eigene Supplement-Listen getrennt zuordnen. Deren Einschränkungen dürfen nicht in die Grundlisten gelangen.
- Acht Bereiche in der englischen Oberfläche anbieten. **Ranged Weapons**, **Melee Weapons**, **Grenades**, **Armor** (einschließlich Shields), **Equipment**, **Glory Items**, **Unit Upgrades** und **Faction Abilities & Spells**. Die Zahlungsart Glory allein macht einen Gegenstand noch nicht zu einem Glory Item. Feste Fähigkeiten sind Teil des Profils. Nur ausdrücklich wählbare Optionen im Loadout anbieten.
- Der GM stellt über einen eigenen Editor eine gemeinsame, versionierte Armoury bereit. Eigene Daten separat als JSON importieren, prüfen, exportieren und vor Änderungen vergleichen. Den aktuellen Stand für weitere und später beitretende Clients zugänglich machen. Keine fremden Regeltexte oder kompletten Regelbücher in das ausgelieferte Paket aufnehmen.
- Fraktion, Liste bzw. Variante und Einheitentyp über stabile IDs auswählen. Der GM ordnet die Einheit einem Token zu. Das übernimmt Grundwerte, Basiskosten, Keywords, Fähigkeiten, feste Ausstattung und Auswahlfilter. Abmessungen von Base und Miniatur getrennt halten. Fehlende Körpergrößen bleiben offen.
- **Edit loadout** direkt in der Card öffnen. Nach Kategorie, Name und Keyword suchen, mehrere Gegenstände auswählen, entfernen und vor dem Speichern die Kosten prüfen. Die Card zeigt nur die gewählte und fest enthaltene Ausstattung. Kurze, selbst formulierte englische Hinweise zu Waffen, Ausrüstung, Keywords und Fähigkeiten lassen sich auch per Touch und in der Leseansicht aufklappen. Kein Flavourtext.

### Rechte am Token

| Aktion | GM | Spieler mit nativer Bearbeitungsfreigabe | Andere Spieler |
|---|---|---|---|
| Sichtbare Card und Erklärungen ansehen | Ja | Ja | Ja |
| Blood, Blessing, Infection inkl. Tracking, Condition, Activated und Elevation ändern | Ja | Ja | Nein |
| Vorgegebene Loadout-Optionen wählen oder entfernen | Ja | Ja | Nein |
| Einheit zuweisen, Identität, Profil, feste Ausstattung, Kosten, Sonderwerte oder Katalog ändern | Ja | Nein | Nein |
| Manuelle Ausnahmen und eigene Einträge festlegen | Ja | Nein | Nein |

Die native Tokenfreigabe und die GM-Rolle getrennt behandeln. Beim Speichern in der Extension den Aktionstyp und die aktuelle Rolle prüfen. Spieleränderungen am Loadout dürfen nur eine Auswahl vorhandener Optionen transportieren. Parameter, Preise und feste Einträge aus dem aktuellen Profil und dem freigegebenen Katalog beziehen. Keine vollständigen Spieler-Profile als Ersatz für das GM-Profil übernehmen. Bei veralteten Entwürfen die Änderungen zur erneuten Prüfung anzeigen. Markeränderungen dürfen beim Speichern des Loadouts nicht verloren gehen. Die Grenzen der nativen Owlbear-Rechte im Raum testen.

### Beschränkungen, Kosten und Bestandsschutz

- Unpassende Fraktion, Einheit, Variante oder fehlende Voraussetzungen standardmäßig ausblenden. **Show all items** darf ausgeblendete Einträge mit Begründung zeigen. Manuelle Ausnahmen setzt der GM. Inkompatibilitäten als Hinweise anzeigen. Keine erzwungene Regelentscheidung. Warnungen über die ganze Warband oder das Budget setzen eine vollständige Liste voraus.
- Preis und Limit gehören zum jeweiligen Listenangebot. Die Machine Gun kostet in den Grundlisten der Pilgrims 2 Glory und bei den Legions 40 Ducats. Feste und bereits bezahlte Gegenstände nicht erneut berechnen. INNATE und im Preis enthalten getrennt erfassen.
- Basiskosten, bezahlte Gegenstände, Mengen, Aufpreise, Rabatte und GM-Korrekturen pro Währung separat summieren. Ein Override ersetzt den Einzelpreis. Die Card zeigt die Summe, der Editor die Einzelposten. Keine Umrechnung. Profiländerungen durch explizite Upgrade-Optionen als Auswahl darstellen, keine freie Bearbeitung der Profilwerte und keine automatische Addition von Waffenwerten.
- Bisherige Cards samt manuellen Gesamtpreisen und Gefechtszustand erhalten. Übernahme in die neue Berechnung erst nach expliziter Zuordnung und Vorschau durch den GM. Eine Änderung am Katalog verändert keine bereits platzierten Modelle ohne Bestätigung. Lesbare Kopien am Token auch bei fehlender Katalogverbindung beibehalten.

### Beispiele für die Abnahme

1. Stigmatic Nun kann als Fernkampfwaffen nur Pistol und Automatic Pistol und als Granate nur Warcross wählen. Auf einem fremden Token kann ein Spieler diese Auswahl ansehen, aber nicht ändern.
2. Ecclesiastic Prisoner kostet mit Martyrdom Device und Minenhelm 55 Ducats. Ohne das Gerät wird das Upgrade ausgeblendet. Beim Entfernen des Geräts das abhängige Upgrade zur Prüfung vorlegen.
3. Anointed Heavy Infantry behält Reinforced Armour und Infernal Brand im Grundpreis von 95 Ducats. Zusätzliche Rüstung entfällt. Ein Spieler kann feste Ausrüstung weder löschen noch neu bepreisen.
4. Heretic Trooper kostet als Legionnaire 40 Ducats vor weiteren Käufen. Die Auswahl verbessert entweder Melee oder Ranged. Ein Spieler darf keinen freien numerischen Bonus eintragen.
5. Als GM und zwei Spieler gleichzeitig Änderungen an Profil, Loadout und Markern prüfen. Rollenwechsel, Entzug einer Freigabe und beschädigte oder veraltete Katalogdaten einbeziehen. Ein Versuch, über eine Spieleraktion feste Felder zu verändern, muss in der Extension fehlschlagen.

## 4. Battle Manager

**Umgesetzt in 0.4.0 – Pick Faction → Select Units.** Zuerst die Fraktion und bei mehreren passenden Warbands die konkrete Warband wählen. Danach die teilnehmenden Modelle aus dem gesamten Roster auswählen. Die Auswahl gilt nur für diese Partie. Force-Kosten, Schwellenwert, Field Strength und das optionale Glory-Limit für die Partie beziehen sich auf diese Auswahl.

Mit diesem Wechsel entfällt der Schalter **Force / Reserve** im Warband-Manager. Dort bleiben das vollständige Roster, seine Kosten und Listenlimits. Bestehende JSONs mit `fielded` bleiben lesbar. Das alte Feld darf keine Modelle aus der Auswahl oder der GM-Tokenzuweisung ausschließen. Warband, Vorlagen und bestehende Tokenverknüpfungen bleiben bei einer Änderung der Aufstellung erhalten.

**Erste nutzbare Fassung 0.4.0** Der GM wählt aus freigegebenen Szenen-Warbands. Das verschiebbare Fenster zeigt mehrere Seiten und die Live-Werte ihrer sichtbaren, eindeutig verknüpften Tokens. Änderungen am geteilten Roster bleiben anhand der Mitglieds-IDs zugeordnet. Fehlende Einträge und getrennte Fireteams werden angezeigt. Der GM ändert Phase, Runde, Initiative, aktive Warband und Shaken. Die Spieler öffnen im Battle Manager die Leseansicht, Bearbeitung läuft über das native Tokenmenü. Die private Demo simuliert keine gemeinsame Schlacht.

**0.4.1** Die Spieler können einzelne Modelle und verknüpfte Fireteam-Paare starten, abschließen und korrigieren. Das SDK prüft die Bearbeitungsrechte am Token. Die Extension liest beide Ergebnisse eines gemeinsamen Schreibvorgangs zurück. Einzelbefehle lassen Activated unverändert. Beide Richtungen eines Rundenwechsels machen laufende Aktionen ungültig. Eine bestehende 0.4.0-Partie erhält ihre Kennungen beim Aktivieren der Funktionen durch den GM.

Die [Fraktionsplanung](FRAKTIONEN.md) liefert die Prüffälle. Fireteams werden im Roster gebildet. Im Gefecht ist die gemeinsame Aktivierung optional. Beginn, laufende Aktivierung, Abschluss und einzelne Befehle unterscheiden. Für Initiative, Field Strength und Moral können unterschiedliche Modelle mitzählen.

- Turn counter, manuell kontrollierbarer Phasenwechsel (Initiative, Activation, Morale).
- Manuell wählbare aktive Warband/Initiativezuordnung; keine feste modellbasierte Initiative.
- Gruppierung der zugeordneten Modelle nach Warband; beide Warbands gleichzeitig einsehbar.
- Pro Modell: Name (optional kleine Tokenminiatur), Blood/Blessing/Infection, Condition und Activated; Schnellzugriff auf Statblock und Tokenzustände.
- Aktivierungsfortschritt pro Warband als einfache Anzeige der gespeicherten Zustände, keine Erzwingung einer Reihenfolge.
- Manuell verwaltbarer Warband-Moralzustand (z. B. ein Shaken-Toggle); keine Berechnung von Moralchecks.
- „Next turn“ erhöht die Runde und beginnt die Initiativephase. „Reset activated“ setzt nach Bestätigung separat Activated für die verknüpften Teilnehmer zurück. Alle anderen Tokenwerte bleiben erhalten. Kein Reset alleine durch den Wechsel der Phase.
- Markieren/Abwählen einer aktiven Einheit optional; sichtbare Zuordnung der Warbands, keine Gleichsetzung einer Warband mit einem bestimmten Owlbear-Account.

Abnahme: Die Liste aktualisiert sich bei Änderungen direkt am Token und umgekehrt. Der Fortschritt basiert auf Aktionen des Nutzers, nicht auf einer zweiten Zustandskopie. Man kann Aktionen korrigieren, eine andere Seite wählen und den Fortschritt ohne Regelzwang ändern. Wechsel der Szene mischt keine Gefechtszustände.

### 4.1 Asynchrone Rückfragen und Battle Log (0.4)

- Offene **Reaction Requests** im Battle Manager oben mit persönlichem Zähler anzeigen. **Your response**, **Waiting for reply** und **Answered** unterscheiden. Keine Push-Benachrichtigungen.
- Absender wählt einen oder mehrere Empfänger ausdrücklich aus. Freitext, Autor, Zeitpunkt, Runde und optionale Verweise auf Angreifer und Ziel festhalten. Rückfragen dürfen während einer gegnerischen Aktivierung beantwortet werden. Keine automatische Markerausgabe oder Zugsperre.
- Für Sichtlinie und Deckung **Agree**, **Disagree** und **Reply** anbieten. Bei mehreren Empfängern Antworten einzeln anzeigen. Der Absender oder GM kann die Anfrage mit **Resolve** abschließen.
- Nur Absender, ausgewählte Empfänger und GM dürfen Anfrage, Antworten und zugehörige Logeinträge lesen. Auch Zähler und Vorschauen folgen dieser Auswahl. Teamzugehörigkeit allein gibt keinen Zugriff.
- Das chronologische **Battle Log** bleibt einschließlich erledigter Anfragen über Sitzungswechsel erhalten. Beim bestätigten **End Battle** alle offenen und erledigten Anfragen, Antworten und das Log dieser Schlacht löschen. Ein Rundenwechsel oder Verlassen des Raums löscht nichts.

**Stand 0.4.1** Das SDK bietet bei Broadcasts keine individuelle Offline-Zustellung. Die Extension bindet Schlüssel an persönliche Spielerinformationen aus [PlayerApi](https://github.com/owlbear-rodeo/sdk/blob/main/src/api/PlayerApi.ts) und [PartyApi](https://github.com/owlbear-rodeo/sdk/blob/main/src/api/PartyApi.ts). Der erste Austausch pro Partie erfordert die gleichzeitige Anwesenheit von GM und Beteiligten. Danach bleiben signierte und verschlüsselte Einzelereignisse über die [Szenenmetadaten](https://github.com/owlbear-rodeo/sdk/blob/main/src/api/SceneApi.ts) im selben Browserprofil abrufbar. Die Extension zählt nur lesbare Anfragen. Anzahl und Größe der verschlüsselten Daten sind in der Szene erkennbar. Details und Raumtest in der [README](README.md#private-rückfragen-ab-041).

**Prüfstand** Installiertes SDK 3.1.0 und veröffentlichter SDK-Quellcode geprüft. Chromium-Test mit simuliertem GM, drei Spielern, Offline-Rückkehr, parallelen Antworten, Rohdatenkontrolle und Löschung. Die Abnahme mit echten Owlbear-Freigaben, eingebettetem Browserspeicher und mehreren Geräten steht aus.

### 4.2 Gefechtsverwaltung und Fraktionen

Ab 0.4.2 greifen Marker, Condition und der GM-Reset für Teilnehmer auf den verknüpften Token zu. Sin ist optional. Der GM kann die hergeleiteten Werte für Initiative und Moral korrigieren. Ab 0.4.3 stehen Phasenhinweise, eine manuelle Infektionshilfe und ein Vermerk zur Zaubernutzung pro Aktivierung zur Verfügung. Die Warband speichert Homunculus-Zuordnungen getrennt von Fireteams im optionalen Feld `bonds`. Siehe [README](README.md#battle-manager-ab-040).

## 5. Dice Roller

Ein eigener schlanker Würfelbereich für manuell konfigurierte D6-Pools. Kein mechanischer Link zwischen Statblock und Würfelprobe erforderlich.

- Auswahl eines Grundpools: zwei oder drei behaltene D6 (benannte Presets Success, Injury, Bloodbath als Bedienhilfen).
- +/- DICE per Buttons bzw. numerischer Eingabe: zusätzliche D6, bei positivem Wert höchste, bei negativem Wert niedrigste Würfel behalten. Ohne Modifikator werden alle Grundwürfel behalten.
- Optionaler frei eingegebener numerischer Summenmodifikator für Injury und andere manuell gewählte Zwecke; keine Werte aus Einheiten oder Ausrüstung übernehmen.
- Wurf zeigt einzelne Würfel, welche gewertet bzw. verworfen wurden, und Summe samt Modifikator. Keine automatische Deutung als Erfolg, Down, Out of Action oder kritischer Treffer.
- 0.5.0 führt im Battle Manager eine öffentliche Wurfhistorie je Partie in der Szene. Pro Wurf ein eigener Eintrag unter `/roll-` mit UUID. Die Löschung erfolgt zusammen mit den Anfragen bei End battle. Lokale Probewürfe außerhalb der Partie bleiben im Fenster.

Abnahme: feste Testwürfel bestätigen Keep Highest / Lowest und Summenmodifikator für zwei und drei behaltene Würfel; echte Würfe liefern Werte 1–6. Ergebnis hat keinerlei Seiteneffekt auf Tokenzustände.

## 6. Warband Library

**Umsetzung 0.3.0** Private Pläne und Vorlagen werden im Browser pro Owlbear-Nutzer gespeichert. JSON-Version 1 speichert die Auswahl mit stabilen IDs. Die Berechnung verwendet die aktuelle Armoury. Freigegebene Warbands liegen als eigenständige Kopie je Szenenschlüssel vor. Die Gruppe darf sie einschließlich Reserven lesen, Herausgeber und GM dürfen sie ändern. Nur der GM weist gespeicherte Roster-Mitglieder per Token-Card oder aus der Warband dem ausgewählten Character-Token zu. Die Zuordnung setzt keine Zugriffsrechte.

**Änderung 0.3.2** Unter **Templates** importierte Warband-JSONs werden als vollständige Warband-Vorlagen gespeichert. **Create warband** erzeugt eine unabhängige private Warband mit neuen IDs. Einzelne Modelle sind über **From template** für dieselbe Liste verfügbar. Vorlagen haben keine Token-Verknüpfung oder Szenenfreigabe. Unter **Private** bleibt der unmittelbare Warband-Import erhalten. Das portable Dateiformat bleibt bei Version 1.

**Änderung 0.3.1** Die gekauften Loadout-Optionen eines verknüpften Mitglieds werden in beide Richtungen abgeglichen. Die Verknüpfung unterscheidet Token-ID, Warband-ID, Mitglieds-ID und private oder geteilte Quelle. Vorlagen, Kopien, GM-Werte und Gefechtszustände bleiben getrennt. Für ältere Abweichungen stehen dem GM beide Übernahmerichtungen offen. Ein ungespeicherter Entwurf wird bei externen Änderungen geschützt. Für Szenen- und Token-Schreibvorgänge gibt es keine gemeinsame Transaktion.

**Fenster und Leistung** Popover beim Loslassen der Titelleiste an der Zielposition wieder öffnen. Die Übergabe bleibt auf den Tab beschränkt. Weiterhin nur eine Card pro Spieler. Parallele Lesezugriffe bündeln, Kataloge je Revision wiederverwenden, unveränderte Vorschauen erhalten und bei reinen Budget- oder Reserveänderungen keine Token aktualisieren.

**Kosten und Grenzen bis einschließlich 0.3.3** Separates Roster-Budget, Force-Schwellenwert, Field Strength und optionales Glory-Limit im Einzelspiel. Im Kampagnenmodus ist Glory ein manuell verwalteter Vorrat. Hinweise beziehen sich auf Kataloglimits, ELITE-Anzahl, Legionnaire-Verhältnis, den Schwellenwert für die zweite Artillery Witch und Loadouts. Keine vollständige Regelprüfung. Technisch ungültige oder nicht auflösbare Referenzen werden gemeldet.

**Auswahlhinweise 0.3.5** Die Warband Library prüft auch die Untergrenzen aus Roster-Spannen und zählt Profilvarianten bei gemeinsamen Limits zusammen. Die optionale Katalogliste `limits` erlaubt Mindestzahlen, alternative Anführer, Grenzwerte nach Threshold, Verhältnisse, kombinierte Angebote und Hinweise je Modell. Loadout-Vorschau und Warband verwenden dieselben Angaben. Der GM kann numerische Grenzen bearbeiten und zusätzliche Hinweise entfernen. Die Entscheidung über Ausnahmen bleibt bei der Gruppe. Kosten und Auswahl bleiben durch Hinweise unverändert. Das optionale Vorlagenfeld `ignoreFieldStrength` steuert ausschließlich die Zählung für Field Strength. Die Datenstruktur der gespeicherten Warbands und Token bleibt unverändert.

**Fireteams 0.3.6** Die Warband Library speichert manuell gebildete Paare über Mitglieds-IDs und Regelquelle im optionalen Feld `fireteams`. Die Zuordnung gilt unabhängig von der Aufstellung. Sie übersteht Umbenennen, Änderungen der Ausrüstung und vollständige Kopien. Beim Entfernen oder Typwechsel eines Partners wird das Paar aufgelöst. Die Library weist auf Grenzen und Bedingungen hin und rechnet den Aufpreis für Loyal Hound je Partner. Der Trench Companion bleibt Teil des Loadouts, zählt für Field Strength mit und erscheint bei Loyal Beast als fester Partner. Gemeinsame Aktivierungen und Gefechtseffekte bleiben Aufgabe des Battle Managers.

**Goetic Powers 0.3.7** Warband- und Token-Editor verwenden dieselben Angebots-IDs und Kaufgrenzen. Im Warband-Editor sind auch Belegungen aus der Reserve sichtbar. Die Unit Card gruppiert markierte Einträge der bestehenden Fähigkeitenliste separat. Sie speichert Typ und Markerkosten im optionalen Textfeld `Goetic` am Eintrag. Bestehende Warband-Dateien bleiben im Format 1. Der separate Katalog 0.3.3 enthält die Zuordnung fester Zauber und Ausnahmen. Kampagnengebühren, Aktivierungen und das Ausgeben von Markern bleiben manuell.

**Warband-Limits und besondere Rekrutierungskosten 0.3.8** Das Roster zeigt aktuelle Belegung und Grenzen einschließlich Reserven. Preise und Hinweise unterscheiden Erstausstattung, Ersatz und weitere Rekruten. Die Auswahl bleibt bei der Gruppe. Für die Papal States passt das optionale Warband-Feld `specialistForce` die angezeigten Grenzen an. Gespeichert werden die eingegebenen Ausgangswerte. Der private Katalog 0.3.4 ergänzt die betroffenen Varianten.

**Verbrauch und einmalige Fähigkeiten 0.3.9** Verbrauch ist ein manuell korrigierbarer Tokenzustand. Sichtbarkeit und native Änderungsrechte gelten wie bei Markern. Die Card zeigt verfügbare und verbrauchte Einträge mit einem lokalen Zähler je Modell. Katalog-IDs und Nummern der Exemplare erhalten den Status bei Änderungen anderer Ausrüstung. Bei manuellen Einträgen zählen Kategorie, Name und laufende Nummer. Der Reset wirkt nur auf diesen Token. Ausrüstung und Kosten der Warband bleiben unverändert.

**Prüfstand** Logik- und Chromium-Tests mit simuliertem SDK-Host für Verbrauch, Reset, Budgetoptionen, Rekrutierung, Goetic Powers, Fireteams, JSON-Rundlauf, Varianten, Reserven, Revisionen, Rollen, beide Zuweisungswege, Fensterübergabe und beidseitige Loadout-Änderungen. Die reale Abnahme mit GM und zwei Spielern steht aus. Anleitung, Format und Prüfschritte in [README.md](README.md#warband-library).

- Wiederverwendbare Einheitenvorlagen erstellen, bearbeiten, duplizieren und löschen.
- Varianten mit unterschiedlichen Waffen/Ausrüstung bilden und benennen.
- Warband zusammenstellen und speichern; mehrere unabhängige Modelle desselben Einheitentyps erlauben.
- Ducats und Glory getrennt pro Modell und Warband anzeigen. Die Aufstellung wird ab 0.4 im Battle Manager ausgewertet. Überschrittene Modell-, Ausrüstungs- und Budgetgrenzen als Hinweise ausgeben. Kampagnen-Glory als Ressource von einem optionalen Glory-Limit für Einzelspiele unterscheiden. Keine Speichersperre.
- Vorhandenem Owlbear-Token eine Einheiten-/Varianten-Vorlage sowie eine Warband zuweisen.
- Optionaler Import/Export kompletter Warbands und einzelner Vorlagen als versioniertes JSON; für das fertige Library-Modul obligatorisch. Format und Prüfergebnis dokumentieren. Ungültige Daten ablehnen, bestehende Daten nicht ohne Bestätigung überschreiben.
- Manuelle Tokenbild-Zuordnung bzw. Nutzung vorhandener Bildtokens; keine automatische Massenplatzierung und keine Einbettung großer Bilddateien in die Metadaten.
- Private, vom Nutzer importierte Daten; keine vorinstallierte vollständige offizielle Einheiten- oder Ausrüstungsdatenbank und keine Übernahme fremder Regeltexte/Artwork in die verteilte Anwendung.
- Bibliothek lokal im Browser speichern, JSON als portables Backup. Ein fremder Browser muss die Bibliothek nicht installiert haben, um freigegebene, in der Szene platzierte Statblocks zu sehen. Keine Zusage einer browserübergreifend synchronisierten Bibliothek ohne separate technische Prüfung.

Abnahme: Vorlage/Warband kann erstellt, exportiert, in einer sauberen Instanz importiert, geändert und erneut verwendet werden. Mehrere platzierte Modelle bleiben unabhängig. Template-Änderungen verändern platzierte Modelle nicht ungefragt. Kosten addieren sich korrekt, alte und neue Daten werden nicht still überschrieben.

## 7. Technische Leitplanken (Empfehlungen, keine starre Architektur)

### Datenverantwortlichkeiten

| Ebene | Inhalt |
|---|---|
| Armoury | Vom GM je Szene freigegebener Katalog mit Version, Gegenständen, englischen Kurzbeschreibungen, Angeboten je Liste, Preisen und Voraussetzungen |
| UnitTemplate/Variant | Stabile ID, Name, Fraktion, Profil, Waffen, Ausrüstung, Keywords, Fähigkeiten, Kosten |
| WarbandDefinition | ID, Name, Roster mit individuellen Mitglieds-IDs, Referenzen oder Snapshots ihrer Loadouts |
| PlacedUnit | Zuordnung zu Template/Variante und Warband, individueller Name, vollständig lesbarer Profil-/Loadout-Snapshot, Token-ID aus Owlbear |
| TokenState | Sin und Blood/Blessing/Infection + Tracking-Schalter, Condition, Activated, Elevation, optional verbrauchte Einträge in `used` |
| BattleState | Partiekennung, Rundenkennung, Revision, Turn, Phase, aktive und initiativberechtigte Warband, Warband- und Mitglieds-IDs, Grenzen und Shaken je Seite |
| Aktivierung | Laufende Aktion pro Token mit Rundenkennung, Modell- und ggf. Partnerbindung |
| Battle Log | Signierte und verschlüsselte Szeneneinträge je Ereignis. Lokale Schlüssel je Raum, Spieler und Partie |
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
| 0.2 | Armoury, GM-Editor und Einheitenprofile für beide Testfraktionen, Loadout-Auswahl, getrennte Modellkosten und Spielerrechte. |
| 0.3 | Warband Library. Vorlagen, Varianten, Roster und Force speichern und zuordnen, Kosten und Limits anzeigen, JSON-Import und -Export. |
| 0.3.3 | [Fraktionskatalog](FRAKTIONEN.md). Sechs Grundfraktionen, Varianten, Supplements und Söldner per privater JSON. Einheitliches Größenlimit von 2 MB bei Import, Veröffentlichung und Dekompression. |
| 0.3.4 | Dauerhafte Profiländerungen durch Ausrüstung und Upgrades in Warband, Loadout und Card. GM-Korrekturen am Token, Quellenanzeige und kompatible Katalogerweiterung. |
| 0.3.5 | Listenabhängige Auswahlhinweise, gemeinsame Grenzen und Pflichtausrüstung. Zusätzliche Grenzwerte im GM-Katalog bearbeiten. |
| 0.3.6 | Fireteams im Warband-Manager zusammenstellen, bearbeiten, auflösen und mit Vorlagen und Warbands speichern. |
| 0.3.7 | Goetic Powers im Loadout filtern, Kaufgrenzen anzeigen und Zauber sowie Fähigkeiten auf der Card und im Roster getrennt von der Ausrüstung aufführen. |
| 0.3.8 | Warband-Limits einschließlich Reserve, besondere Rekrutierungskosten und optionale Budgetanpassung der Papal States. |
| 0.3.9 | Verbrauchsstatus und einmalige Fähigkeiten auf der Card, Rücknahme und Reset pro Token. |
| 0.4.0 | Erste Fassung des Battle Managers. Pick Faction → Select Units ersetzt Force / Reserve im Warband-Manager. Gruppierte Einheiten, manuelle Phasen/Turns/Aktivierungen, Fortschritt, Moralzustand. |
| 0.4.1 | Solo- und Fireteam-Aktivierungen, Einzelbefehle, private Reaction Requests, Quick Responses und Battle Log. |
| 0.4.2 | Marker und Sin, Condition, Zählkorrekturen, Ausfälle, bestätigter Reset der Teilnehmer. |
| 0.4.3 | Fraktionshinweise, Infection, Zaubervermerke und Alchemistenbindungen. |
| 0.5.0 | Dice Roller mit manuellen Pools, Modifikatoren und gemeinsamer Historie bis zum Schlachtende. |
| 0.5.1 | Menü mit Tutorial, einheitliche Unit Card, ausgeschriebene Listen und sechs Starter-Warbands. |
| 0.5.2 | Broken on the Wheel als Gefechtszustand mit temporären Profilwerten und gemeinsamer Verletzungsbehandlung in Karte und Battle Manager. |
| 0.6.0–0.6.2 | Terrain Library, Prop-Zuordnung, Terrain Card, Viertelzollwerte, lokale Overlays und mm-Anzeige in Zoll. |
| 0.6.3 | Dezimaleingabe in Terrain-Profilen und Cards, verständliche Berechtigungsfehler und schrittweise Anzeige großer Armoury-Listen. |
| Danach | Vollständige Spieltests mit GM und Spielern. Rückmeldungen vor dem Feinschliff auswerten. |
| 1.0 | Konsolidierte UX, reale Multiplayer-Verifikation, Stabilität, Dokumentation und optionales Hosting. |

Keine Zeitvorgaben. Die Nummern und Reihenfolge sind vorgeschlagen; nach jedem Meilenstein in Owlbear praktisch erproben und bei Bedarf anpassen. Kein Feature aus späteren Meilensteinen vorwegnehmen, nur weil es sich technisch anbieten würde.

## 9. UX-Entscheidungen zur Erprobung

Offene kosmetische Verbesserungen stehen im [UI-Backlog](UI-BACKLOG.md).

Nicht als Blocker behandeln, wenn eine kleine reversible Standardlösung möglich ist. In einer ersten Vorschau zur Diskussion stellen:

- Konkrete Position und Größe der Marker/Statuszeichen relativ zur Base; besonders bei unterschiedlichen Basegrößen, Ausschnitten und überstehenden Waffen.
- Card-Größe, Andocken und separaten Edit-Modus in beiden Layouts erproben.
- Abstand der Statusleiste zum nativen Token-Namen bei mehreren Zoomstufen prüfen.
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

## Terrain Manager ab 0.6.2

Der GM pflegt je Szene unter `/terrain-library` Vorlagen. Die ID eines zugewiesenen Props und seine Messwerte liegen zusammen mit einer Profilkopie unter `/terrain` am Item. Die Maße gelten unabhängig von der PNG-Auflösung. Die optionale Kalibrierung entspricht einem Zoll pro Rasterfeld. Positionen von Buchstaben werden nicht gespeichert. Nutzer zeichnen sie vorab ins PNG. Alle Angaben stehen einzeln in 0,25″-Schritten. Optional begrenzen Minimum und Maximum die Werte. Die Marker am Bildrand entstehen lokal.

Für die Platzierung sind ein Teil je Zug, ausgewürfelte Reihenfolge mit Wiederholungswurf bei Gleichstand und Passen bis alle unmittelbar nacheinander passen vorgesehen. Eine erneute Teilnahme nach dem Pass ist möglich. Danach folgt bei Bedarf eine manuelle Abschlussphase für offene modulare Verbindungen. Spieler sollen nur freigegebene Maße verändern können. Die nativen Prop-Rechte und das Vertrauensprinzip bleiben maßgeblich. Eine automatische Sichtlinienprüfung ist nicht geplant.
