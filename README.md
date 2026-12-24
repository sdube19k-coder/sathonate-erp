<img src="brand/wordmark.png" width="220" alt="Sathonate">

# Sathonate ERP

Follow a deal from the first sales call to delivery and payment. Sathonate brings CRM, project tracking, attendance, payroll and invoicing into one local workspace built with Go, React and SQLite.

[Run the demo](#run-the-demo) · [Demo logins](#demo-logins) · [Screenshots](#screenshots) · [Module audit](docs/module-audit.md)

![Owner dashboard with open deals, upcoming work, collections and pending leave](docs/gallery/overview.png)

## Run the demo

On Windows, install Git, Go 1.26.12 and Node.js 24 with npm. In PowerShell, run the following from a folder on E drive.

```powershell
git clone https://github.com/sdube19k-coder/sathonate-erp.git
Set-Location sathonate-erp
.\demo.ps1
```

Once the terminal says **Demo ready**, open [localhost:8790](http://localhost:8790). Keep the terminal open while exploring. The first build downloads dependencies.

## Demo logins

| Role | Email | Password |
| --- | --- | --- |
| Owner | `owner@example.org` | `Preview-Owner-71` |
| Sales | `sales@example.org` | `Preview-Sales-72` |
| Delivery | `staff@example.org` | `Preview-Staff-73` |
| Finance | `finance@example.org` | `Preview-Finance-74` |
| Client | `client@example.org` | `Preview-Client-75` |

These public accounts work only in the local demo. All five share fictional data in memory. Use sample data only. Press **Ctrl+C** to discard changes and rerun `.\demo.ps1` for a fresh workspace.

**Try a client handoff.** Sign in as Owner, open **Money** and select **Northwind Studio**. Review the booking platform's progress. Then sign in as Client in a private window and open **View invoice** to see the signed invoice and download its archived PDF.

## Screenshots

Select an image for the full view.

| Sales pipeline | Forecast |
| --- | --- |
| ![Sales opportunities](docs/gallery/sales.png) | ![Weighted forecast](docs/gallery/forecast.png) |
| **Converted clients** | **Project work** |
| ![Money workspace](docs/gallery/money.png) | ![Tasks and milestones](docs/gallery/work.png) |
| **Invoices** | **Signed sample invoice** |
| ![Invoice register](docs/gallery/invoices.png) | ![Sample stamp and archived PDF download](docs/gallery/invoice.png) |

### Client portal and mobile dashboard

<img src="docs/gallery/portal.png" width="70%" alt="Client project progress, balance and support"> <img src="docs/gallery/mobile.png" width="22%" alt="Mobile dashboard">

To refresh the gallery, start a fresh demo and run `node screenshots.cjs` from a second terminal in the repository with Microsoft Edge installed. This signs in with each demo account and captures desktop and mobile layouts.

## Regular workspace

Run `.\build.ps1` and then `.\Launch.cmd`. Open [127.0.0.1:8787](http://127.0.0.1:8787) and create your own owner account on first use. The regular application stores data in `erp.db` and has no default login. Keep both servers local.

- [Setup, access and backups](RUN.md)
- [Module audit and feature coverage](docs/module-audit.md)
- [India configuration and limitations](docs/india.md)
- [Product and engineering roadmap](ROADMAP.md) includes planned capabilities.

