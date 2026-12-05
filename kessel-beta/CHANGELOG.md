# 0.4.1-beta.9

Pre-release built from `930387f`. Changes since the first commit:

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
