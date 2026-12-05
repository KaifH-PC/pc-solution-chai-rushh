# K-Ledger

**Offline-first Windows desktop & LAN inventory, multi-godown stock ledger, per-unit serial/IMEI tracker, supplier payables ledger, and customer repair job-sheet system.**

Built for retail, wholesale, electronics, and service counters that need Tally-speed keyboard workflows, classic Indian A4 Portrait Tax Invoices, dual-printer routing (thermal + A4), and zero cloud dependency.

> **Preview:** Add your desktop dashboard screenshot to `docs/screenshots/dashboard.png` to display it here:
> `![K-Ledger Desktop Dashboard](docs/screenshots/dashboard.png)`

---

## Why K-Ledger?

Small and mid-sized retail shops face two persistent problems with existing tools: legacy accounting suites are jargon-heavy for counter staff, while cloud SaaS tools fail during internet outages and require ongoing subscriptions.

K-Ledger is engineered around real shop-floor constraints:

- **100% Offline, Multi-PC over Local Wi-Fi/LAN:** A single Main Shop PC hosts the embedded SQLite database and local API; Godown PCs, secondary billing counters, and phones connect over the local router with zero internet required.
- **Zero Native C++ Dependencies (`sql.js` WebAssembly):** Replaced native C++ bindings (`better-sqlite3`) with pure WebAssembly SQLite and atomic temp-file flushes (`write → fsync → rename`) for crash-free startup across any Windows 10/11 PC and power-cut-safe persistence.
- **Zero-Friction Dual-Printer Routing:** Uses Electron IPC (`getPrintersAsync` / targeted `deviceName`) to bind a **Default Thermal Printer (58mm/80mm)** and a **Default A4 Printer** independently per PC—eliminating manual Windows default-printer switching.
- **Strict Inventory vs. Repair Isolation:** Customer devices dropped off for service live in a dedicated job-sheet ledger so repair hardware never inflates saleable stock counts or valuation.

---

## Core Capabilities

| Domain | Capabilities |
| :--- | :--- |
| **Multi-Location Stock** | Optional single-shop or multi-godown mode (`Shop Floor \| Godown \| Total`), atomic `Move Stock (Alt+F7)` transfers, compound/alternate units (`1 Box = 12 Pcs`), `Count Stock (Ctrl+F7)` variance audits, and safe location rename/close controls. |
| **Indian Billing & Purchases** | Classic bordered **A4 Portrait Tax Invoice** (`210mm × 297mm`) with optional Shop Logo, Tagline, State/Code, Buyer GSTIN, Bank Details, Indian-numbering Amount in Words, Terms of Sale, and per-bill **Apply GST** toggle (`TAX INVOICE` vs. `CASH MEMO` / `SERVICE RECEIPT`). `+ Add Stock (F9)` mirrors Indian wholesaler bills (Bill Date, Received Date, Basic Rate, `0/5/12/18/28%` GST slabs, Road/Transport Cost). |
| **Owner-Only `Suppliers & Payables`** | Party-wise purchase vs. paid vs. left-to-pay bar chart, opening supplier dues, chronological Party Statement (Khata) with CSV/A4 export, exclusive Owner-only `+ Record Payment`, and 1-click WhatsApp/Email low-stock reorder messages. |
| **Per-Unit Serial / IMEI Tracking** | Optional per-item serialization storing individual **Purchase Cost, MRP, Selling Rate, Warranty, Condition, and Lifecycle History** per physical unit—with a fast searchable Serial Picker and **Auto-Pick N (Oldest First)** for bulk moves. |
| **1D & 2D Barcode / QR Engine** | Universal instant type-to-search `<ItemSearchPicker />` (Name, Code, Barcode, Serial/IMEI), USB 1D/2D scanner support, offline camera fallback, and printable adhesive barcode/QR stickers. |
| **Customer Repair & Service Desk** | Job-sheet intake with customizable **Accessories Submitted** checklist, 15/30-day **Unclaimed Device** alerts, advance/balance billing, work-done & parts-from-shop-stock deduction, and scannable 1D/2D claim slips with 2-copy mode. |
| **3-Tier Role Security & Onboarding** | Server-enforced **`Owner` / `Manager` / `Staff`** RBAC, 3-path First-Run Onboarding (*New Shop*, *Restore Backup*, *LAN Client*) with right-side Field Guide, Spotlight Guided Tour, and **"Coming from Tally?"** offline `F1` help. |

---

## System Architecture

```text
┌─────────────────────────────────────────────────────────────┐
│                    MAIN SHOP PC (Host)                      │
│  ┌──────────────────────┐      ┌─────────────────────────┐  │
│  │ Electron Desktop App │ ───► │ Local Express API       │  │
│  │ (React + TypeScript) │      │ (0.0.0.0:<PORT>)        │  │
│  │  • Dual-Printer IPC  │      │  • 3-Tier Server RBAC   │  │
│  │  • Keyboard Hotkeys  │      │  • UDP LAN Discovery    │  │
│  └──────────────────────┘      └───────────┬─────────────┘  │
│                                            │                │
│                                            ▼                │
│                                ┌─────────────────────────┐  │
│                                │ SQLite (sql.js WASM)    │  │
│                                │ Atomic Flush + Backups  │  │
│                                └─────────────────────────┘  │
└──────────────────┬─────────────────────────┬────────────────┘
                   │ Local Wi-Fi / Ethernet  │
        ┌──────────▼──────────┐   ┌──────────▼──────────┐
        │   Godown / Billing  │   │  Owner / Staff LAN  │
        │   PC (LAN Client)   │   │  Browser (QR Link)  │
        └─────────────────────┘   └─────────────────────┘
```

### Key Architectural Decisions

1. **Pure-WASM SQLite (`sql.js`) over Native C++ Addons:** Eliminates Electron ABI mismatches, Visual C++ runtime failures, and `node-gyp` build overhead while preserving standard `.sqlite` files, `SAVEPOINT` nested transactions, and power-cut-safe atomic disk flushes (`tmp → fsync → rename`).
2. **Server-Enforced 3-Tier RBAC:** Financial fields (purchase cost, profit margin, total stock valuation, and `Suppliers & Payables` endpoints) are gated on the Express API layer for `Manager` and `Staff` sessions rather than merely hidden in the UI.
3. **Gated First-Run Onboarding & Restore:** Fresh installs present three paths (*New Shop Setup*, *Restore from Backup*, *Connect to Main PC*). Pre-login backup restoration is automatically locked once any user account exists.
4. **Desktop-First Layout Lock:** Inside the Electron shell, desktop navigation and dense multi-column counter grids are locked regardless of window resize, keeping billing predictable on 768p–1080p shop monitors.

---

## Tech Stack

- **Frontend:** React 19, TypeScript, Vite, Tailwind CSS
- **Desktop Runtime:** Electron, `electron-builder` (NSIS Setup `.exe` & Portable `.exe`)
- **Backend & Networking:** Node.js, Express (self-contained CJS bundle via `esbuild`), UDP LAN Broadcast Discovery, Offline QR/Barcode Generation (`jsbarcode`, `qrcode`)
- **Database:** Embedded SQLite via `sql.js` (pure WebAssembly, zero native C++ addons)
- **CI/CD:** GitHub Actions (`windows-2022` automated Windows installer & tag-push release pipeline)

---

## Project Structure

```text
k-ledger/
├── .github/workflows/   # Automated Windows NSIS & Portable .exe CI/CD builds
├── build/               # Custom multi-resolution Windows icon.ico & icon.png
├── electron/            # Electron main process, preload bridge, dual-printer IPC
├── server/              # Express API, sql.js adapter, RBAC, payables, backup & LAN services
├── src/                 # React + TypeScript desktop UI, onboarding wizard, A4/thermal print templates
├── public/              # Static assets & PWA icons for LAN browser clients
├── electron-builder.yml # Windows installer & publisher packaging configuration
└── server.ts            # Local server entry point
```

---

## Local Development

### Prerequisites

- **Node.js** `22.x` (LTS) and **npm** *(no Python or C++ build tools required)*

### Setup & Run

```bash
# 1. Install dependencies
npm install

# 2. Configure local environment defaults (optional)
cp .env.example .env

# 3. Start the local API server and frontend in development mode
npm run dev
```

Default local environment variables:

| Variable | Default | Purpose |
| :--- | :--- | :--- |
| `DATA_DIR` | `./data` | Directory for `k-ledger.sqlite` (uses `%APPDATA%\K-Ledger\data` in packaged Windows builds) |
| `BACKUP_DIR` | `./backups` | Target folder for automated daily & manual backups |
| `LAN_DISCOVERY_PORT` | `41234` | UDP broadcast port for automatic LAN client discovery |

### Building Windows Installers

Pushing a version tag (e.g., `v1.1.0`) triggers GitHub Actions on `windows-2022` to build and automatically attach:

- `K-Ledger Setup.exe` (NSIS installer with Private-network Windows Firewall rule)
- `K-Ledger Portable.exe` (Zero-install portable binary)

---

## Author & Contact

**Kaif Hussain**  
Support & Licensing: `kaif5.kh@gmail.com`

*All rights reserved. Proprietary commercial software.*