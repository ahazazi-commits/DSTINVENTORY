
# DSTINVENTORY

A simple MVC inventory app for six cupboards labeled A-F.

## Features
- Admin role: add items, view cupboards, edit cupboard names, delete cupboards, upload CSV files
- Guest role: view cupboards and add items only
- User registration: New users can create accounts (assigned guest role by default)
- Basic login using stored credentials
- CSV upload: Admins can upload CSV files to bulk add items to cupboards

## CSV Upload Format
Admins can upload CSV files to bulk add items to cupboards. The CSV should have the following columns:
- Item Name (required)
- Type (required) 
- Asset Tag (optional)
- Serial Number (optional)

Example CSV:
```
Item Name,Type,Asset Tag,Serial Number
Laptop 1,Laptop,LAP-001,SN-001
Mouse,Peripherals,PER-001,SN-PER-001
```

## Project structure
- `app.js`: application entry point
- `routes/cupboards.js`: MVC controller logic for cupboards
- `views/`: EJS templates for layout and pages
- `public/styles.css`: UI styles
- `package.json`: dependencies and startup scripts

# DSTINVENTORY
This project is a Cupboard Inventory System built using the Node.js Express MVC (Model-View-Controller) architecture. It is designed to track assets across six specific cupboards (labeled A-F) and features a role-based access control system.
