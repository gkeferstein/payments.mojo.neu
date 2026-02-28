# Feature: Steuerrechner

> **Status:** 📋 Geplant  
> **Priorität:** Hoch  
> **Zielgruppe:** Gesundheitsprofis auf dem Weg in die Selbstständigkeit

---

## 🎯 Vision

Der Steuerrechner hilft Gesundheitsprofis, ihre Steuerlast zu verstehen und proaktiv Rücklagen zu bilden. Viele Selbstständige im Gesundheitsbereich sind erstmals mit Unternehmensführung konfrontiert und unterschätzen die Steuerlast – der Steuerrechner verhindert böse Überraschungen.

---

## 👥 Zielgruppe & Problemstellung

### Wer sind die Nutzer?
- **Heilpraktiker, Physiotherapeuten, Coaches** auf dem Weg in die Selbstständigkeit
- Oft erstmals selbstständig, kommen aus Angestelltenverhältnissen
- Keine kaufmännische Ausbildung
- Fokus auf Gesundheit, nicht auf Buchhaltung

### Das Problem
1. **Steuerschock:** Viele Selbstständige sind überrascht von der Höhe der Steuernachzahlung
2. **Keine Rücklagen:** Geld wird ausgegeben statt zurückgelegt
3. **Komplexität:** Einkommensteuer, Gewerbesteuer, Umsatzsteuer – was gilt für wen?
4. **Vorauszahlungen:** Unerwartete Vorauszahlungsbescheide führen zu Liquiditätsproblemen

---

## 💡 Lösung: Der MOJO Steuerrechner

### Kernfunktionen

#### 1. Unternehmensform-Auswahl
```
┌─────────────────────────────────────────────────────┐
│  Welche Unternehmensform hast du?                   │
│                                                     │
│  ○ Freiberufler (Heilberuf)                        │
│    → Keine Gewerbesteuer, EÜR möglich              │
│                                                     │
│  ○ Einzelunternehmer (Gewerbe)                     │
│    → Gewerbesteuer ab Freibetrag                   │
│                                                     │
│  ○ GbR / Partnerschaft                             │
│    → Anteilige Besteuerung                         │
│                                                     │
│  ○ UG / GmbH                                       │
│    → Körperschaftsteuer                            │
│                                                     │
│  ℹ️ Nicht sicher? [Hilfe zur Unternehmensform]      │
└─────────────────────────────────────────────────────┘
```

**Hinweis für Heilberufe:**
> Als Heilpraktiker, Physiotherapeut oder Arzt übst du einen **freien Beruf** aus (§ 18 EStG). Das bedeutet: Du zahlst **keine Gewerbesteuer** und kannst unabhängig vom Umsatz die einfache Einnahmen-Überschuss-Rechnung (EÜR) nutzen.

#### 2. Einnahmen & Ausgaben Eingabe
```
┌─────────────────────────────────────────────────────┐
│  Deine Zahlen (monatlich oder jährlich)             │
│                                                     │
│  💰 Einnahmen                                       │
│  ┌─────────────────────────────────────┐            │
│  │ Monatliche Einnahmen (brutto)       │            │
│  │ € 5.000                        ▼    │            │
│  └─────────────────────────────────────┘            │
│                                                     │
│  📊 Ausgaben (Betriebsausgaben)                     │
│  ┌─────────────────────────────────────┐            │
│  │ Miete Praxisräume          € 800    │            │
│  │ Versicherungen             € 400    │            │
│  │ Fortbildungen              € 200    │            │
│  │ Material & Verbrauch       € 300    │            │
│  │ Marketing                  € 150    │            │
│  │ Software & Tools           € 100    │            │
│  │ Sonstiges                  € 200    │            │
│  │ ────────────────────────────────    │            │
│  │ Gesamt:                    € 2.150  │            │
│  └─────────────────────────────────────┘            │
│                                                     │
│  [+ Weitere Ausgabe hinzufügen]                     │
└─────────────────────────────────────────────────────┘
```

#### 3. Ergebnis-Dashboard
```
┌─────────────────────────────────────────────────────────────────┐
│                                                                 │
│  📊 Deine Steuer-Übersicht (Jahresprognose)                     │
│                                                                 │
│  ┌──────────────────────────────────────────────────────────┐   │
│  │                                                          │   │
│  │  Einnahmen (brutto)                        € 60.000      │   │
│  │  - Betriebsausgaben                       - € 25.800     │   │
│  │  ──────────────────────────────────────────────────      │   │
│  │  = Gewinn vor Steuern                      € 34.200      │   │
│  │                                                          │   │
│  └──────────────────────────────────────────────────────────┘   │
│                                                                 │
│  ┌────────────────────┐ ┌────────────────────┐                  │
│  │ 🏛️ Einkommensteuer │ │ 🏥 Krankenversich. │                  │
│  │     € 5.847        │ │     € 6.840        │                  │
│  │  (inkl. Soli)      │ │  (gesetzlich)      │                  │
│  └────────────────────┘ └────────────────────┘                  │
│                                                                 │
│  ┌────────────────────┐ ┌────────────────────┐                  │
│  │ 👴 Rentenversich.  │ │ 💼 Gewerbesteuer   │                  │
│  │     € 0 *          │ │     € 0            │                  │
│  │  * freiwillig      │ │  (Freiberufler)    │                  │
│  └────────────────────┘ └────────────────────┘                  │
│                                                                 │
└─────────────────────────────────────────────────────────────────┘
```

#### 4. 🚨 Rücklagen-Empfehlung (Prominente Anzeige!)

```
┌─────────────────────────────────────────────────────────────────┐
│  ⚠️  WICHTIG: Das solltest du jeden Monat zurücklegen           │
│                                                                 │
│  ┌──────────────────────────────────────────────────────────┐   │
│  │                                                          │   │
│  │      💰 € 1.057 / Monat                                  │   │
│  │                                                          │   │
│  │      Das sind 21% deiner Einnahmen                       │   │
│  │                                                          │   │
│  └──────────────────────────────────────────────────────────┘   │
│                                                                 │
│  Aufschlüsselung:                                               │
│  ├─ Einkommensteuer + Soli       € 487 / Monat                  │
│  ├─ Krankenversicherung          € 570 / Monat                  │
│  └─ Puffer für Vorauszahlungen   € 100 / Monat                  │
│                                                                 │
│  ────────────────────────────────────────────────────────────   │
│                                                                 │
│  💡 Tipp: Richte einen Dauerauftrag auf ein separates           │
│     Steuerkonto ein. So ist das Geld "weg" und du kommst        │
│     nicht in Versuchung, es auszugeben.                         │
│                                                                 │
│  [📥 Rücklagen-Plan als PDF herunterladen]                      │
│                                                                 │
└─────────────────────────────────────────────────────────────────┘
```

#### 5. Erklärungs-Bereich für Zielgruppe

```
┌─────────────────────────────────────────────────────────────────┐
│  📚 Das solltest du wissen                                      │
│                                                                 │
│  ▼ Warum muss ich Steuern zurücklegen?                         │
│  ──────────────────────────────────────────────────────────     │
│  Als Selbstständiger zahlst du deine Steuern nicht monatlich   │
│  wie ein Angestellter, sondern nachträglich für das ganze      │
│  Jahr. Das Finanzamt schickt dir nach deiner ersten            │
│  Steuererklärung einen Bescheid – und dann wird die gesamte    │
│  Summe auf einmal fällig.                                       │
│                                                                 │
│  Viele Selbstständige sind überrascht, weil sie das Geld       │
│  bereits ausgegeben haben. Mit dem Rücklagen-Plan passiert     │
│  dir das nicht.                                                 │
│                                                                 │
│  ▼ Was sind Steuervorauszahlungen?                             │
│  ──────────────────────────────────────────────────────────     │
│  Nach deiner ersten Steuererklärung schätzt das Finanzamt      │
│  deine künftigen Einnahmen und fordert vierteljährliche        │
│  Vorauszahlungen (15. März, Juni, September, Dezember).        │
│                                                                 │
│  Das ist eigentlich gut: Du zahlst über das Jahr verteilt      │
│  statt alles auf einmal. Aber die erste Vorauszahlung kann     │
│  überraschend kommen!                                           │
│                                                                 │
│  ▼ Bin ich Freiberufler oder Gewerbetreibender?                │
│  ──────────────────────────────────────────────────────────     │
│  Als Heilpraktiker, Physiotherapeut, Arzt, Psychotherapeut,    │
│  oder Coach mit heilberuflicher Tätigkeit bist du in der       │
│  Regel Freiberufler. Das hat Vorteile:                         │
│                                                                 │
│  ✅ Keine Gewerbesteuer                                        │
│  ✅ Keine Pflichtmitgliedschaft in der IHK                     │
│  ✅ Einfache Buchführung (EÜR) unabhängig vom Umsatz           │
│                                                                 │
│  Achtung: Wenn du Produkte verkaufst (z.B. Nahrungsergänzung), │
│  kann das gewerblich sein. Im Zweifel: Frag einen Steuerberater.│
│                                                                 │
│  ▼ Muss ich Umsatzsteuer zahlen?                               │
│  ──────────────────────────────────────────────────────────     │
│  Heilbehandlungen sind umsatzsteuerfrei (§ 4 Nr. 14 UStG).     │
│  Das gilt für Ärzte, Heilpraktiker, Physiotherapeuten etc.     │
│                                                                 │
│  Aber: Coaching, Seminare, Kurse OHNE Heilzweck sind           │
│  umsatzsteuerpflichtig (19% MwSt), es sei denn, du nutzt       │
│  die Kleinunternehmerregelung (unter 22.000€ Umsatz/Jahr).     │
│                                                                 │
└─────────────────────────────────────────────────────────────────┘
```

---

## 📐 Berechnungslogik

### Einkommensteuer (Grundtarif 2024)

```typescript
function berechneEinkommensteuer(zvE: number): number {
  // zvE = zu versteuerndes Einkommen (Gewinn - Sonderausgaben - Freibeträge)
  
  if (zvE <= 11604) {
    // Grundfreibetrag
    return 0;
  } else if (zvE <= 17005) {
    // Progressionszone 1
    const y = (zvE - 11604) / 10000;
    return Math.floor((922.98 * y + 1400) * y);
  } else if (zvE <= 66760) {
    // Progressionszone 2
    const z = (zvE - 17005) / 10000;
    return Math.floor((181.19 * z + 2397) * z + 1025.38);
  } else if (zvE <= 277825) {
    // Proportionalzone 1 (42%)
    return Math.floor(0.42 * zvE - 10602.13);
  } else {
    // Proportionalzone 2 (45% - Reichensteuer)
    return Math.floor(0.45 * zvE - 18936.88);
  }
}
```

### Solidaritätszuschlag

```typescript
function berechneSoli(einkommensteuer: number): number {
  const freigrenze = 18130; // für 2024 (Einzelveranlagung)
  
  if (einkommensteuer <= freigrenze) {
    return 0;
  }
  
  // Milderungszone bis 33.761€
  const vollerSoli = einkommensteuer * 0.055;
  const ueberFreigrenze = einkommensteuer - freigrenze;
  const gedeckelterSoli = ueberFreigrenze * 0.119; // 11,9% der Differenz
  
  return Math.min(vollerSoli, gedeckelterSoli);
}
```

### Gewerbesteuer (nur für Gewerbetreibende)

```typescript
function berechneGewerbesteuer(gewinn: number, hebesatz: number = 400): number {
  const freibetrag = 24500;
  
  if (gewinn <= freibetrag) {
    return 0;
  }
  
  const gewerbeertrag = gewinn - freibetrag;
  const steuermessbetrag = gewerbeertrag * 0.035; // 3,5% Steuermesszahl
  const gewerbesteuer = steuermessbetrag * (hebesatz / 100);
  
  // Anrechnung auf Einkommensteuer (max. 4-faches des Messbetrag)
  const anrechnung = Math.min(steuermessbetrag * 4, gewerbesteuer);
  
  return { gewerbesteuer, anrechnung };
}
```

### Krankenversicherung (GKV, freiwillig versichert)

```typescript
function berechneKrankenversicherung(gewinn: number): number {
  const mindestbemessung = 1178.33; // 2024 monatlich
  const hoechstbemessung = 5175.00; // 2024 monatlich (BBG)
  
  const monatlichesEinkommen = gewinn / 12;
  const bemessungsgrundlage = Math.max(mindestbemessung, Math.min(monatlichesEinkommen, hoechstbemessung));
  
  const beitragssatz = 0.146; // 14,6% + durchschnittl. Zusatzbeitrag
  const zusatzbeitrag = 0.017; // ca. 1,7% Durchschnitt
  
  // Selbstständige zahlen den vollen Beitrag (kein Arbeitgeberanteil)
  const monatlich = bemessungsgrundlage * (beitragssatz + zusatzbeitrag);
  
  return monatlich * 12;
}
```

---

## 🎨 UI/UX Anforderungen

### Design-Prinzipien (MOJO Voice & Tone)

1. **Keine Angst machen** – Steuern sind kein Schreckgespenst
2. **Empowernd** – "Du schaffst das!"
3. **Einfache Sprache** – Keine Steuerberater-Fachsprache
4. **Visuell** – Grafiken statt Tabellen wo möglich
5. **Handlungsorientiert** – Konkrete nächste Schritte

### Farbschema für Rücklagen-Anzeige

```css
/* Rücklagen-Banner - Auffällig aber nicht alarmierend */
.ruecklagen-banner {
  background: linear-gradient(135deg, #f59e0b10, #f59e0b05);
  border: 1px solid #f59e0b30;
  border-left: 4px solid #f59e0b;
}

/* Betrag - Prominent */
.ruecklagen-betrag {
  font-size: 2.5rem;
  font-weight: 700;
  color: #f59e0b;
}
```

### Mobile-First

- Eingabefelder groß genug für Touch
- Ergebnisse als Cards, vertikal scrollbar
- Erklärungs-Accordions standardmäßig zugeklappt

---

## 📊 Datenmodell

```typescript
interface SteuerBerechnung {
  id: string;
  tenant_id: string;
  user_id?: string;
  
  // Eingaben
  unternehmensform: 'freiberufler' | 'einzelunternehmer' | 'gbr' | 'ug' | 'gmbh';
  ist_heilberuf: boolean;
  bundesland: string;
  
  einnahmen_brutto_jahr: number;
  ausgaben: {
    kategorie: string;
    betrag: number;
  }[];
  
  // Optionen
  kleinunternehmer: boolean;
  privat_versichert: boolean;
  kinder_anzahl: number;
  kirchensteuer: boolean;
  
  // Berechnete Werte
  ergebnis: {
    gewinn: number;
    einkommensteuer: number;
    solidaritaetszuschlag: number;
    kirchensteuer: number;
    gewerbesteuer: number;
    gewerbesteuer_anrechnung: number;
    krankenversicherung: number;
    
    gesamt_abgaben: number;
    netto_nach_abgaben: number;
    
    empfohlene_ruecklage_monatlich: number;
    ruecklage_prozent: number;
  };
  
  created_at: Date;
  updated_at: Date;
}
```

---

## 🔗 Integration

### Mit bestehenden Features

1. **Dashboard** – Widget "Empfohlene Rücklage diesen Monat"
2. **Einnahmen/Buchungen** – Automatische Berechnung basierend auf echten Daten
3. **Rechnungen** – Umsatzsteuer-Hinweis wenn relevant
4. **Export** – PDF mit Steuerübersicht für Steuerberater

### API Endpoints

```
POST   /api/v1/tax-calculator/calculate     - Berechnung durchführen
GET    /api/v1/tax-calculator/saved         - Gespeicherte Berechnungen
PUT    /api/v1/tax-calculator/:id           - Berechnung aktualisieren
DELETE /api/v1/tax-calculator/:id           - Berechnung löschen
GET    /api/v1/tax-calculator/export/:id    - PDF Export
```

---

## ⚠️ Disclaimer (Rechtlich erforderlich)

```
┌─────────────────────────────────────────────────────────────────┐
│  ℹ️ Wichtiger Hinweis                                           │
│                                                                 │
│  Diese Berechnung dient nur zur Orientierung und ersetzt        │
│  keine steuerliche Beratung. Die tatsächliche Steuerlast        │
│  kann abweichen und hängt von vielen individuellen Faktoren     │
│  ab (Sonderausgaben, außergewöhnliche Belastungen, etc.).       │
│                                                                 │
│  Für verbindliche Auskünfte wende dich bitte an einen           │
│  Steuerberater oder das Finanzamt.                              │
│                                                                 │
└─────────────────────────────────────────────────────────────────┘
```

---

## 📋 Umsetzungs-Checkliste

### Phase 1: MVP
- [ ] Basis-UI mit Unternehmensform-Auswahl
- [ ] Einnahmen/Ausgaben-Eingabe
- [ ] Einkommensteuer-Berechnung
- [ ] Rücklagen-Empfehlung (prominente Anzeige)
- [ ] Erklärungs-Texte für Zielgruppe

### Phase 2: Erweiterungen
- [ ] Gewerbesteuer-Berechnung
- [ ] Krankenversicherungs-Berechnung
- [ ] Kirchensteuer
- [ ] PDF-Export
- [ ] Speichern von Berechnungen

### Phase 3: Integration
- [ ] Dashboard-Widget
- [ ] Automatische Berechnung aus echten Buchungsdaten
- [ ] Vorauszahlungs-Kalender
- [ ] Push-Benachrichtigungen vor Vorauszahlungs-Terminen

---

## 📚 Referenzen

- [BMF Steuerrechner](https://www.bmf-steuerrechner.de/)
- [§ 32a EStG - Einkommensteuertarif](https://www.gesetze-im-internet.de/estg/__32a.html)
- [§ 18 EStG - Freiberufliche Tätigkeit](https://www.gesetze-im-internet.de/estg/__18.html)
- [§ 4 Nr. 14 UStG - Steuerbefreiung Heilbehandlungen](https://www.gesetze-im-internet.de/ustg_1980/__4.html)

---

*Erstellt: Januar 2026*  
*MOJO Institut – System für chronische Gesundheit*

