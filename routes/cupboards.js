const express = require('express');
const router = express.Router();
const fs = require('fs');
const multer = require('multer');

const upload = multer({ dest: 'uploads/' });

const cupboards = [
  { id: 'A', label: 'Cupboard A', items: [{ id: 'A1', no: '1', model: 'Peripherals Kit', hostname: 'PER-KIT-01', serialNumber: 'SN-PER-001', assetTag: 'PER-001', entity: 'IT', type: 'Peripherals', name: 'Peripherals' }] },
  { id: 'B', label: 'Cupboard B', items: [] },
  { id: 'C', label: 'Cupboard C', items: [] },
  { id: 'D', label: 'Cupboard D', items: [] },
  { id: 'E', label: 'Cupboard E', items: [] },
  { id: 'F', label: 'Cupboard F', items: [] },
];

// Middleware
function requireLogin(req, res, next) {
  if (!req.session.user) return res.redirect('/login');
  next();
}

function requireAdmin(req, res, next) {
  if (!req.session.user) return res.redirect('/login');
  if (!['admin', 'superadmin'].includes(req.session.user.role)) {
    return res.status(403).render('error', { title: 'Admin Required', message: 'Admin access required.' });
  }
  next();
}

router.use(requireLogin);

// --- ROUTES ---

router.get('/', (req, res) => {
  res.render('cupboards/index', { cupboards });
});

router.get('/new', requireAdmin, (req, res) => {
  res.render('cupboards/new', { cupboards });
});

// Manual Add
router.post('/', requireAdmin, (req, res) => {
  const { cupboardId, itemModel, itemHostname, itemType, assetTag, serialNumber, itemEntity, itemName } = req.body;
  const cupboard = cupboards.find((c) => c.id === cupboardId);
  
  if (cupboard) {
    const nextNo = cupboard.items.length + 1;
    cupboard.items.push({
      id: Date.now().toString(),
      no: nextNo.toString(),
      model: itemModel || itemName || '',
      hostname: itemHostname || '',
      type: itemType || 'Other',
      assetTag: assetTag || '',
      serialNumber: serialNumber || '',
      entity: itemEntity || '',
      name: itemName || itemModel || '',
    });
  }
  res.redirect('/cupboards');
});

// CSV Upload
router.get('/upload', requireAdmin, (req, res) => {
  res.render('cupboards/upload', { cupboards });
});

router.post('/upload', requireAdmin, upload.single('csvFile'), (req, res) => {
  const { cupboardId } = req.body;
  if (!req.file) return res.status(400).render('error', { title: 'No File', message: 'Select a CSV file.' });

  const cupboard = cupboards.find((c) => c.id === cupboardId);
  if (!cupboard) {
    fs.unlinkSync(req.file.path);
    return res.status(404).render('error', { title: 'Not Found', message: 'Cupboard not found.' });
  }

  const fileContent = fs.readFileSync(req.file.path, 'utf8');
  const lines = fileContent.split(/\r?\n/).filter(line => line.trim());

  if (lines.length < 2) {
    fs.unlinkSync(req.file.path);
    return res.status(400).render('error', { title: 'Invalid CSV', message: 'CSV is empty or missing headers.' });
  }

  const headers = lines[0].split(',').map(h => h.trim().replace(/"/g, '').toLowerCase());
  const dataLines = lines.slice(1);

  const idx = (name) => headers.indexOf(name.toLowerCase());

  dataLines.forEach((line) => {
    const values = line.split(',').map(v => v.trim().replace(/"/g, ''));
    const model = idx('model') >= 0 ? values[idx('model')] : '';
    const name = idx('item name') >= 0 ? values[idx('item name')] : model;

    if (model || name) {
      cupboard.items.push({
        id: Date.now().toString() + Math.random().toString(36).substr(2, 5),
        no: (cupboard.items.length + 1).toString(), // Auto-numbering
        model: model || name || '',
        hostname: idx('hostname') >= 0 ? values[idx('hostname')] : '',
        type: idx('type') >= 0 ? values[idx('type')] : 'Other',
        assetTag: idx('asset tag') >= 0 ? values[idx('asset tag')] : '',
        serialNumber: idx('serial number') >= 0 ? values[idx('serial number')] : '',
        entity: idx('entity') >= 0 ? values[idx('entity')] : '',
        name: name || model || '',
      });
    }
  });

  fs.unlinkSync(req.file.path);
  res.redirect('/cupboards');
});

// ADDED: The Missing Report Page Route
router.get('/reports', requireAdmin, (req, res) => {
  const cupboardId = req.query.cupboardId;
  let reportCupboards = cupboards;
  if (cupboardId) {
    const cupboard = cupboards.find((c) => c.id === cupboardId);
    reportCupboards = cupboard ? [cupboard] : [];
  }
  res.render('cupboards/report', {
    cupboards,
    reportCupboards,
    totalItems: reportCupboards.reduce((sum, c) => sum + c.items.length, 0),
    totalCupboards: reportCupboards.length,
    selectedCupboard: cupboardId || '',
  });
});

// CSV Export
router.get('/reports/csv', requireAdmin, (req, res) => {
  const cupboardId = req.query.cupboardId;
  let reportCupboards = cupboardId ? [cupboards.find(c => c.id === cupboardId)] : cupboards;

  const rows = [['Cupboard', 'No', 'Model', 'Hostname', 'Type', 'Asset Tag', 'Serial Number', 'Entity']];

  reportCupboards.forEach((cupboard) => {
    if (!cupboard) return;
    cupboard.items.forEach((item) => {
      rows.push([cupboard.label, item.no, item.model || item.name, item.hostname, item.type, item.assetTag, item.serialNumber, item.entity]);
    });
  });

  const csv = rows.map(r => r.map(v => `"${String(v || '').replace(/"/g, '""')}"`).join(',')).join('\r\n');
  res.setHeader('Content-Disposition', 'attachment; filename="inventory_report.csv"');
  res.setHeader('Content-Type', 'text/csv');
  res.send(csv);
});

// Delete Logic with Re-indexing
router.post('/:id/items/delete', requireAdmin, (req, res) => {
  const cupboard = cupboards.find((c) => c.id === req.params.id);
  if (!cupboard) return res.status(404).send('Cupboard not found');

  const { deleteItemId, selectedItemIds } = req.body;
  let idsToDelete = Array.isArray(selectedItemIds) ? selectedItemIds : (selectedItemIds ? [selectedItemIds] : []);
  if (deleteItemId) idsToDelete.push(deleteItemId);

  cupboard.items = cupboard.items.filter(item => !idsToDelete.includes(item.id));
  
  // Re-index No from 1 to N
  cupboard.items.forEach((item, index) => {
    item.no = (index + 1).toString();
  });

  res.redirect(`/cupboards/${cupboard.id}`);
});

// View Cupboard
router.get('/:id', (req, res) => {
  const cupboard = cupboards.find((c) => c.id === req.params.id);
  if (!cupboard) return res.status(404).send('Cupboard not found');
  res.render('cupboards/show', { cupboard });
});

module.exports = router;