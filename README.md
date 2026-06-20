# CyberPresenter - PowerPoint Karaoke

Ein interaktives, erstklassiges PowerPoint-Karaoke-Stegreifspiel. Generiere spontan absurde Foliensätze mit lustigen Diagrammen, Zitaten, Stichpunkten und Herausforderungen. Perfekt für Teambuildings und Partys!

---

## 🚀 Wie kann ich das Spiel starten?

### 1. Lokal über den Node.js Server (Empfohlen für Zuhause)
Wenn du dich an deinem Rechner befindest, kannst du den integrierten Server starten:
1. Öffne das Terminal in diesem Verzeichnis.
2. Starte den Server mit:
   ```bash
   npm start
   ```
3. Öffne **[http://localhost:3000](http://localhost:3000)** in deinem Browser.

### 2. Direktes Öffnen (Ohne Installation)
Da dieses Spiel ein reines Frontend-Projekt ist (nur HTML, CSS und JavaScript), benötigt es zum Laufen keinen Server!
- Doppelklicke einfach auf die Datei **`index.html`** in diesem Ordner. Das Spiel öffnet sich direkt im Browser deiner Wahl und funktioniert tadellos.

---

## 📱 Wie kann ich unterwegs spielen? (Mobil & Offline)

Du hast drei Möglichkeiten, das Spiel unterwegs auf deinem Smartphone oder Tablet zu nutzen:

### Methode A: Komplett Offline (Ohne Internet)
Da alle Skripte, Designs, Soundeffekte (Web Audio API) und Grafiken (im `assets/`-Ordner) vollständig lokal sind, kannst du das Spiel überall offline ausführen:
1. Packe diesen gesamten Projektordner in eine **ZIP-Datei**.
2. Übertrage die ZIP-Datei auf dein Smartphone oder Tablet (per Kabel, AirDrop, Cloud oder Messenger).
3. Entpacke die Datei auf deinem Mobilgerät.
4. Tippe im Datei-Manager deines Smartphones einfach auf die **`index.html`**. Der mobile Browser öffnet das Spiel – komplett ohne Netzempfang im Zug oder am Strand!

### Methode B: Lokales Netzwerk (Laptop zu Smartphone)
Wenn du deinen Laptop dabei hast und dein Smartphone auf denselben WLAN-Hotspot (oder mobilen Hotspot deines Handys) zugreift:
1. Starte den Server auf deinem Laptop mit `npm start`.
2. Ermittle die lokale IP-Adresse deines Laptops (z. B. `192.168.1.50` unter Windows per `ipconfig` im Terminal).
3. Tippe auf deinem Smartphone in die Browser-Adressleiste: **`http://<IP-DEINES-LAPTOPS>:3000`** (z. B. `http://192.168.1.50:3000`).
4. Du kannst nun direkt auf dem Smartphone abstimmen oder die Folien steuern!

### Methode C: Kostenloses Online-Hosting (1-Klick)
Du kannst das Spiel dauerhaft kostenlos im Internet bereitstellen, sodass du und deine Freunde nur einen Link aufrufen müssen:
- **GitHub Pages**: Lade den Ordner in ein kostenloses GitHub-Repository hoch und aktiviere in den Einstellungen *GitHub Pages*. Deine App ist fortan unter `https://<dein-nutzername>.github.io/<repo-name>/` weltweit erreichbar.
- **Vercel / Netlify**: Ziehe den Ordner einfach per Drag-and-Drop auf die Weboberfläche von Vercel oder Netlify, um innerhalb von Sekunden einen kostenlosen öffentlichen Link zu erhalten.

---

## 🎮 Features
- **6 verschiedene Themenkategorien**: Corporate-Synergie, Quantenchaos, Verschwörungen, Alltagskämpfe, KI-Hype und Absurde Lifehacks.
- **Bilder-Slides & SVG-Diagramme**: Dynamische Diagramme und lustige Bilder (lokale Premium-KI-Assets oder wechselnde Online-Bilder).
- **Keine Wiederholungen im Turnier**: Das Spiel merkt sich innerhalb eines Turniers die bereits verwendeten Folienthemen, Stichpunkte, Bilder und Challenges, sodass kein Spieler dieselben Witze sieht.
- **Blitz-Direktiven**: Spontane Interrupts mitten im Vortrag zwingen den Referenten zu schlagfertigen Aktionen.
- **Web Audio Synth**: Generiert Soundeffekte in Echtzeit über den Browser-Audiokanal (keine Ladeverzögerungen von Tönen).
