const express = require('express');
const router = express.Router();
const fs = require('fs');
const multer = require('multer');

// Configure multer for file uploads
const upload = multer({ dest: 'uploads/' });

const cupboards = [
  {
    id: 'A',
    label: 'Cupboard A',
    items: [
      {
        id: 'A1',
        no: '1',
        model: 'Peripherals Kit',
        hostname: 'PER-KIT-01',
        serialNumber: 'SN-PER-001',
        assetTag: 'PER-001',
        entity: 'IT',
        type: 'Peripherals',
        name: 'Peripherals',
      },
    ],
  },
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
    return res.status(403).render('error', {
      title: 'Admin Required',
      message: 'Admin access required.',
    });
  }
  next();
}

router.use(requireLogin);

// Routes
router.get('/', (req, res) => {
  res.render('cupboards/index', { cupboards });
});

router.get('/new', requireAdmin, (req, res) => {
  res.render('cupboards/new', { cupboards });
});

// Manual Add Item Route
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

// CSV Upload Route
router.get('/upload', requireAdmin, (req, res) => {
  res.render('cupboards/upload', { cupboards });
});

router.post('/upload', requireAdmin, upload.single('csvFile'), (req, res) => {
  const { cupboardId } = req.body;
  const file = req.file;

  if (!file) {
    return res.status(400).render('error', { title: 'No File', message: 'Select a CSV file.' });
  }

  const cupboard = cupboards.find((c) => c.id === cupboardId);
  if (!cupboard) {
    fs.unlinkSync(file.path);
    return res.status(404).render('error', { title: 'Not Found', message: 'Cupboard not found.' });
  }

  const fileContent = fs.readFileSync(file.path, 'utf8');
  const lines = fileContent.split('\n').filter(line => line.trim());

  if (lines.length < 2) {
    fs.unlinkSync(file.path);
    return res.status(400).render('error', { title: 'Invalid CSV', message: 'CSV is empty or missing headers.' });
  }

  const headers = lines[0].split(',').map(h => h.trim().replace(/"/g, '').toLowerCase());
  const dataLines = lines.slice(1);

  const indexFor = (name) => headers.indexOf(name.toLowerCase());
  const modelIndex = indexFor('model');
  const hostnameIndex = indexFor('hostname');
  const typeIndex = indexFor('type');
  const serialIndex = indexFor('serial number');
  const assetIndex = indexFor('asset tag');
  const entityIndex = indexFor('entity');
  const nameIndex = indexFor('item name');

  dataLines.forEach((line) => {
    const values = line.split(',').map(v => v.trim().replace(/"/g, ''));
    const itemModel = modelIndex >= 0 ? values[modelIndex] : '';
    const itemName = nameIndex >= 0 ? values[nameIndex] : itemModel;

    if (itemModel || itemName) {
      const nextNo = cupboard.items.length + 1;
      cupboard.items.push({
        id: Date.now().toString() + Math.random().toString(36).substr(2, 5),
        no: nextNo.toString(),
        model: itemModel || itemName || '',
        hostname: hostnameIndex >= 0 ? values[hostnameIndex] : '',
        type: typeIndex >= 0 ? values[typeIndex] : 'Other',
        assetTag: assetIndex >= 0 ? values[assetIndex] : '',
        serialNumber: serialIndex >= 0 ? values[serialIndex] : '',
        entity: entityIndex >= 0 ? values[entityIndex] : '',
        name: itemName || itemModel || '',
      });
    }
  });

  fs.unlinkSync(file.path);
  res.redirect('/cupboards');
});

// Reports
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

// Individual Cupboard and Item management
router.get('/:id', (req, res) => {
  const cupboard = cupboards.find((c) => c.id === req.params.id);
  if (!cupboard) return res.status(404).send('Cupboard not found');
  res.render('cupboards/show', { cupboard });
});

router.post('/:id/items/delete', requireAdmin, (req, res) => {
  const cupboard = cupboards.find((c) => c.id === req.params.id);
  if (!cupboard) return res.status(404).send('Cupboard not found');

  const { deleteItemId, selectedItemIds } = req.body;
  const idsToDelete = Array.isArray(selectedItemIds) ? selectedItemIds : (selectedItemIds ? [selectedItemIds] : []);
  if (deleteItemId) idsToDelete.push(deleteItemId);

  cupboard.items = cupboard.items.filter(item => !idsToDelete.includes(item.id));
  
  // Re-index the 'no' property after deletion
  cupboard.items.forEach((item, index) => {
    item.no = (index + 1).toString();
  });

  res.redirect(`/cupboards/${cupboard.id}`);
});

module.exports = router;