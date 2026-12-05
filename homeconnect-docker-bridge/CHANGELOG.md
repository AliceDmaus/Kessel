# 0.4.1-beta.18

Pre-release built from `70454e2`. Changes since the first commit:

- fix(server): ein live gemeldetes NONE sperrt die Option im aktuellen Programm
- fix(server): Ul-Stufen nicht zwischen den Drehzahlen anbieten, wenn das Programm einen Bereich meldet
- fix(server): Oberfläche folgt dem aktuellen Zugriff und Wertebereich pro Programm
- feat(web): bei laufendem Programm alles gesperrt außer Stopp und Pause/Fortsetzen
- fix(web): Vorlage startet nicht ins Leere – gesperrt bei Fernstart aus oder offener Tür, mit Hinweis
- fix(web): Auswahlmenüs auf den verfügbaren Platz begrenzt und scrollbar
- fix(web): Verbrauchs-Einstellungen unter statt über dem Formular, gleiche Optik
- feat: Verbrauchs-Einstellungen mit Auswahl, fester Preis, Umgebungsvariablen HCDB_*
- feat: Verbrauch pro Lauf – Energiezähler aus Home Assistant, Kosten, Verlauf
- feat: eigene Vorlagen – Programm mit Optionen speichern, mit einem Tipp starten, als Knopf in Home Assistant
- feat(web): Start-/Endzeit als Uhrzeit wählen; Gerätebedienung in Karten aufgeteilt
- fix: Kurzname HomeConnect Bridge in Seitenleiste und Kopfzeile
- fix(web): App-Name statt 'kessel' in der Versionszeile, keine Dauer ohne Programm
- fix(mapping): Programmauswahl überall in Gerätereihenfolge
- feat: Programme in Gerätereihenfolge und nach Programmgruppen, keine doppelte Liste
- fix(mapping): Optionen, die jedes Programm nur lesbar deklariert, sind nicht beschreibbar
- feat(web): Gerätestatus auf der Startseite, ausgeschaltete Geräte nur mit Einschalten
- fix(web): Kindersicherung unter Einstellungen, Sofort, Programmauswahl bündig, kein 'none'
- feat(web): Beleuchtung getrennt von den Modi, Geräte am Handy untereinander
- fix(server): Drehzahl bedienbar, wenn das Programm sie erlaubt
- fix(web): doppelte Schalter weg, i-DOS-Inhalt umschaltbar, Kühlschrank ohne Ausschalter
- fix(labels): Bügeltrocken, Drehzahl, Temperatur, i-DOS-Namen wie in der App
- feat(web): Erweitert-Optionen wie in der App (Schalter + Auswahl), Namen aus der App
- fix: nur Optionen anbieten, die das Programm gerade nutzt; Kühlschrank-Modi
- fix(web): letzte englische Texte übersetzt (Einstellungen, Protokoll, Abbrechen, Anhalten)
- feat(web): Trockenziel und Drehzahl folgen dem Programm, i-DOS-Karte, Dauer
- feat(web): Bedienung wie die Home-Connect-App
- feat(web): Deutsch/Englisch-Sprachsystem, Gerätename statt Typ, Quick actions nur für prominente Einstellungen
- feat: Home Connect statt Kessel (Add-on, MQTT-Basis, Geräte-IDs), vollständig deutsche Kataloge; fix: Ablesewerte nie unter Konfiguration
- fix: Katalogtests für Marcos Geräte (deklarierte Schlüssel), Ediz' Kuratierung respektieren, Release-Workflow im Fork aus
- feat: select, start and stop programmes everywhere; fix the dishwasher start and the stop button (#8)
- fix(web): clean up the device page on phones
- feat(labels): name appliance languages in their own language
- fix(server): stop promptly while the web UI is open
- fix(mqtt): keep entity states when the appliance only revises a description
- fix(web): page links 404 under Home Assistant ingress; add ZIP how-to (#1)
