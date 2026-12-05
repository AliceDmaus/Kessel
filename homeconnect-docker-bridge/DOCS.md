# HomeConnect Docker Bridge

Inoffizielle lokale Steuerung für Home-Connect-Geräte (Bosch, Siemens, Neff, Gaggenau) über MQTT.
Nicht mit BSH verbunden. Fork von [ediiiz/Kessel](https://github.com/ediiiz/Kessel).

Home Connect ist eine Marke der BSH Hausgeräte GmbH.

## Einrichtung

1. Mosquitto-Broker-Add-on installieren und die MQTT-Integration in Home Assistant einrichten.
2. Add-on starten und die Oberfläche über die Seitenleiste öffnen.
3. Pro Gerät das Profil (Zip aus dem Home Connect Profile Downloader) hochladen.

Die Geräte erscheinen über MQTT-Discovery in Home Assistant. Schlüssel und Zugangsdaten werden
nie protokolliert.
