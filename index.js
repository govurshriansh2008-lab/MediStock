// -------------------------------------------------------------
// LOCAL SECURITY CREDENTIALS & PAYMENT SETTINGS
// -------------------------------------------------------------
const MASTER_PASSWORD = "venkateshwara";
const CASHFREE_APP_ID = "TEST11117892fe5d34069ef46d50b7d529871111";
let cashfreePollingInterval = null;
let salesChartInst = null;
let catChartInst = null;


// -------------------------------------------------------------
// CLIENT DATA STORE (Global Store Object)
// -------------------------------------------------------------
const Store = {
  user: JSON.parse(localStorage.getItem('medistock_user_session')) || null, // Decoded JWT profile details
  currentView: JSON.parse(localStorage.getItem('medistock_user_session')) ? 'dashboard' : 'login', // SPA navigation views: login, dashboard, pos, inventory, add-stock, expiry, bills, analytics
  products: JSON.parse(localStorage.getItem('medistock_products')) || [
    {
      id: "P-101",
      name: "Dolo 650mg",
      composition: "Paracetamol 650mg",
      category: "Medicine",
      tabletsPerStrip: 15,
      mrp: 30.90,
      batches: [
        { batchId: "B-DOLO99", expiryDate: "2027-08-30", strips: 15, loose: 4 },
        { batchId: "B-DOLO98", expiryDate: "2026-07-25", strips: 2, loose: 3 }
      ]
    },
    {
      id: "P-102",
      name: "Pan-D Capsule",
      composition: "Pantoprazole 40mg + Domperidone 30mg",
      category: "Medicine",
      tabletsPerStrip: 10,
      mrp: 145.00,
      batches: [
        { batchId: "B-PAND23", expiryDate: "2027-01-15", strips: 12, loose: 8 },
        { batchId: "B-PAND22", expiryDate: "2026-09-30", strips: 4, loose: 1 }
      ]
    },
    {
      id: "P-103",
      name: "Amoxicillin 500mg",
      composition: "Amoxicillin Trihydrate",
      category: "Medicine",
      tabletsPerStrip: 10,
      mrp: 72.50,
      batches: [
        { batchId: "B-AMX02", expiryDate: "2024-05-15", strips: 3, loose: 2 }, // Expired
        { batchId: "B-AMX03", expiryDate: "2027-03-20", strips: 10, loose: 0 }
      ]
    },
    {
      id: "P-104",
      name: "Crocin Advance",
      composition: "Paracetamol Fast Release 650mg",
      category: "Medicine",
      tabletsPerStrip: 15,
      mrp: 25.00,
      batches: [
        { batchId: "B-CROC11", expiryDate: "2027-11-18", strips: 20, loose: 5 }
      ]
    },
    {
      id: "P-105",
      name: "Cetirizine 10mg",
      composition: "Cetirizine Dihydrochloride",
      category: "Otc",
      tabletsPerStrip: 10,
      mrp: 18.00,
      batches: [
        { batchId: "B-CET01", expiryDate: "2028-02-28", strips: 45, loose: 7 }
      ]
    },
    {
      id: "P-106",
      name: "Paracetamol 500mg",
      composition: "Paracetamol 500mg",
      category: "Otc",
      tabletsPerStrip: 10,
      mrp: 15.00,
      batches: [
        { batchId: "B-PARA07", expiryDate: "2026-10-12", strips: 1, loose: 1 } // Low Stock
      ]
    },
    {
      id: "P-107",
      name: "Volini Gel 30g",
      composition: "Diclofenac Diethylamine + Methyl Salicylate",
      category: "General",
      tabletsPerStrip: 1, // Tube
      mrp: 95.00,
      batches: [
        { batchId: "B-VOL09", expiryDate: "2027-04-30", strips: 18, loose: 0 }
      ]
    },
    {
      id: "P-108",
      name: "Lipitor 20mg",
      composition: "Atorvastatin 20mg",
      category: "Medicine",
      tabletsPerStrip: 10,
      mrp: 180.00,
      batches: [
        { batchId: "B-LIP44", expiryDate: "2026-11-20", strips: 8, loose: 2 }
      ]
    },
    {
      id: "P-109",
      name: "Digene Tablet",
      composition: "Magnesium Hydroxide + Aluminium Hydroxide",
      category: "Otc",
      tabletsPerStrip: 15,
      mrp: 22.00,
      batches: [
        { batchId: "B-DIG90", expiryDate: "2027-09-15", strips: 30, loose: 10 }
      ]
    },
    {
      id: "P-110",
      name: "ORS Powder",
      composition: "Oral Rehydration Salts IP",
      category: "Otc",
      tabletsPerStrip: 1, // Sachet
      mrp: 18.50,
      batches: [
        { batchId: "B-ORS02", expiryDate: "2027-03-30", strips: 50, loose: 0 }
      ]
    }
  ],
  cart: [], // POS order bucket
  bills: JSON.parse(localStorage.getItem('medistock_bills')) || [],
  notifications: [],

  // Temporary GUI States
  searchQuery: '',
  posSearchQuery: '',
  posCategoryFilter: 'All',
  customerName: '',
  customerPhone: '',
  posDiscount: 0,
  paymentMode: 'Cash',
  activeModal: null, // 'web_lookup', 'invoice_viewer'
  activeLookupResults: null,
  lookupLoading: false,
  lookupError: null,
  selectedInvoiceId: null, // Invoice details rendering pointer
  prefilledProductIdForAddStock: '' // Prefill flag if adding stock from inventory row
};

// Initialize local products cache on first load if empty
if (!localStorage.getItem('medistock_products')) {
  localStorage.setItem('medistock_products', JSON.stringify(Store.products));
}

// -------------------------------------------------------------
// NOTIFICATION / TOAST SYSTEM
// -------------------------------------------------------------
function showToast(message, type = 'success') {
  const container = document.getElementById('toast-container');
  if (!container) return;

  const toast = document.createElement('div');
  toast.className = `toast toast-${type}`;

  let icon = 'check_circle';
  if (type === 'error') icon = 'error';
  if (type === 'warning') icon = 'warning';

  toast.innerHTML = `
    <i class="material-icons-round">${icon}</i>
    <div>${message}</div>
  `;

  container.appendChild(toast);

  // Animation removal
  setTimeout(() => {
    toast.remove();
  }, 3500);
}

// -------------------------------------------------------------
// JWT DECODER (Client-side base64 JWT payload decode)
// -------------------------------------------------------------
function decodeJwt(token) {
  try {
    const base64Url = token.split('.')[1];
    const base64 = base64Url.replace(/-/g, '+').replace(/_/g, '/');
    const jsonPayload = decodeURIComponent(window.atob(base64).split('').map(function (c) {
      return '%' + ('00' + c.charCodeAt(0).toString(16)).slice(-2);
    }).join(''));
    return JSON.parse(jsonPayload);
  } catch (err) {
    console.error("JWT decoding failed:", err);
    return null;
  }
}

// -------------------------------------------------------------
// STOCK LEVELS MATHEMATICAL FORMULAS
// -------------------------------------------------------------
function getProductStockSummary(product) {
  let totalTablets = 0;
  product.batches.forEach(b => {
    totalTablets += (b.strips * product.tabletsPerStrip) + b.loose;
  });
  const strips = Math.floor(totalTablets / product.tabletsPerStrip);
  const loose = totalTablets % product.tabletsPerStrip;
  return { strips, loose, totalTablets };
}

function formatStock(product) {
  const { strips, loose, totalTablets } = getProductStockSummary(product);
  if (totalTablets === 0) {
    return `<span style="color: var(--status-red); font-weight: 600;">Out of Stock</span>`;
  }
  if (product.tabletsPerStrip === 1) {
    return `<span style="font-weight: 500;">${strips} unit${strips > 1 ? 's' : ''}</span>`;
  }
  let parts = [];
  if (strips > 0) parts.push(`${strips} strip${strips > 1 ? 's' : ''}`);
  if (loose > 0) parts.push(`${loose} tab${loose > 1 ? 's' : ''}`);
  return `<span style="font-weight: 500;">${parts.join(' + ')}</span>`;
}

function getStockStatusBadge(product) {
  const { totalTablets } = getProductStockSummary(product);
  if (totalTablets === 0) {
    return `<span class="alert-badge badge-danger">Out of Stock</span>`;
  } else if (totalTablets < (5 * product.tabletsPerStrip)) {
    return `<span class="alert-badge badge-warning">Low Stock</span>`;
  } else {
    return `<span class="alert-badge badge-success">In Stock</span>`;
  }
}

function getBatchExpiryInfo(expiryDateStr) {
  const current = new Date('2026-06-18');
  const expiry = new Date(expiryDateStr);
  const diffTime = expiry - current;
  const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));

  if (diffDays < 0) {
    return { label: "Expired", color: "var(--status-red)", status: 'danger', days: diffDays };
  } else if (diffDays <= 180) {
    return { label: `Expiring soon (${diffDays} days)`, color: "var(--status-amber)", status: 'warning', days: diffDays };
  } else {
    return { label: `Expires ${expiryDateStr}`, color: "var(--status-green)", status: 'success', days: diffDays };
  }
}

// -------------------------------------------------------------
// FEFO DEDUCTION ENGINE
// -------------------------------------------------------------
function deductStockFEFO(product, qtyToDeductTablets) {
  const sortedBatches = [...product.batches].sort((a, b) => {
    return new Date(a.expiryDate) - new Date(b.expiryDate);
  });

  let remaining = qtyToDeductTablets;

  for (let i = 0; i < sortedBatches.length; i++) {
    const batch = sortedBatches[i];
    const batchTablets = (batch.strips * product.tabletsPerStrip) + batch.loose;

    if (batchTablets <= 0) continue;

    if (batchTablets >= remaining) {
      const newBatchTablets = batchTablets - remaining;
      batch.strips = Math.floor(newBatchTablets / product.tabletsPerStrip);
      batch.loose = newBatchTablets % product.tabletsPerStrip;
      remaining = 0;
      break;
    } else {
      remaining -= batchTablets;
      batch.strips = 0;
      batch.loose = 0;
    }
  }

  product.batches = product.batches.map(b => {
    const updated = sortedBatches.find(sb => sb.batchId === b.batchId);
    return updated ? updated : b;
  });
}

async function handleLogout() {
  try {
    showToast("Signed out successfully.", "success");
    Store.user = null;
    Store.cart = [];
    localStorage.removeItem('medistock_user_session');
    setView('login');
  } catch (error) {
    showToast("Sign out Error: " + error.message, "error");
  }
}

async function triggerWebLookup() {
  const query = Store.posSearchQuery.trim();
  if (!query) return;

  Store.activeModal = 'web_lookup';
  Store.lookupLoading = true;
  Store.lookupError = null;
  Store.activeLookupResults = null;
  renderApp();

  try {
    const results = await mockApiLookup(query);
    Store.activeLookupResults = results;
  } catch (err) {
    Store.lookupError = err.message;
    showToast(err.message, "error");
  } finally {
    Store.lookupLoading = false;
    renderApp();
  }
}

// POS Cart Handlers
function addToCart(productId) {
  const product = Store.products.find(p => p.id === productId);
  if (!product) return;

  const { totalTablets } = getProductStockSummary(product);
  if (totalTablets <= 0) {
    showToast("Error: Item is out of stock!", "error");
    return;
  }

  const existingCartItem = Store.cart.find(c => c.productId === productId);
  if (existingCartItem) {
    const totalOrderedTablets = existingCartItem.unitMode === 'Strip'
      ? (existingCartItem.quantity + 1) * product.tabletsPerStrip
      : existingCartItem.quantity + 1;

    if (totalOrderedTablets > totalTablets) {
      showToast(`Cannot add more. Inventory limit is ${formatStock(product)}`, "warning");
      return;
    }
    existingCartItem.quantity += 1;
  } else {
    Store.cart.push({
      productId: product.id,
      name: product.name,
      composition: product.composition,
      mrp: product.mrp,
      tabletsPerStrip: product.tabletsPerStrip,
      quantity: 1,
      unitMode: 'Strip'
    });
  }

  showToast(`${product.name} added to cart`, "success");
  renderApp();
}

function updateCartQty(productId, amount) {
  const item = Store.cart.find(c => c.productId === productId);
  const product = Store.products.find(p => p.id === productId);
  if (!item || !product) return;

  const newQty = item.quantity + amount;
  if (newQty <= 0) {
    removeFromCart(productId);
    return;
  }

  const { totalTablets } = getProductStockSummary(product);
  const totalOrderedTablets = item.unitMode === 'Strip'
    ? newQty * product.tabletsPerStrip
    : newQty;

  if (totalOrderedTablets > totalTablets) {
    showToast(`Cannot increase. Stock limit reached (${formatStock(product)}).`, "warning");
    return;
  }

  item.quantity = newQty;
  renderApp();
}

function toggleCartUnit(productId) {
  const item = Store.cart.find(c => c.productId === productId);
  const product = Store.products.find(p => p.id === productId);
  if (!item || !product) return;

  const newMode = item.unitMode === 'Strip' ? 'Tablet' : 'Strip';
  const { totalTablets } = getProductStockSummary(product);
  const targetTablets = newMode === 'Strip'
    ? item.quantity * product.tabletsPerStrip
    : item.quantity;

  if (targetTablets > totalTablets) {
    if (newMode === 'Strip') {
      item.quantity = Math.max(1, Math.floor(totalTablets / product.tabletsPerStrip));
    }
    showToast("Adjusted cart quantity to fit available inventory stock.", "warning");
  }

  item.unitMode = newMode;
  renderApp();
}

// Helper to remove item from cart
window.removeFromCart = function (productId) {
  Store.cart = Store.cart.filter(c => c.productId !== productId);
  renderApp();
}

function createProductFromLookup(scrapedDrug) {
  const newId = "P-" + (100 + Store.products.length + 1);
  const defaultBatchId = "B-NEW-" + Math.floor(10 + Math.random() * 90);

  const newProductObj = {
    id: newId,
    name: scrapedDrug.name,
    composition: scrapedDrug.composition,
    category: scrapedDrug.category,
    tabletsPerStrip: scrapedDrug.tabletsPerStrip,
    mrp: scrapedDrug.mrp,
    batches: [
      {
        batchId: defaultBatchId,
        expiryDate: "2028-06-30",
        strips: 10,
        loose: 0
      }
    ]
  };

  Store.products.push(newProductObj);
  localStorage.setItem('medistock_products', JSON.stringify(Store.products));
  Store.activeModal = null;
  Store.posSearchQuery = '';

  addToCart(newId);
  showToast(`Formulation catalog updated! Added ${scrapedDrug.name} to stocks and cart.`, "success");
  renderApp();
}

function handleCashfreePaymentKeyDown(event) {
  if (event.ctrlKey && event.shiftKey && (event.key === 'P' || event.key === 'p')) {
    event.preventDefault();
    console.log("Ctrl + Shift + P Manual Override detected for Cashfree!");

    // Clear polling loop
    if (cashfreePollingInterval) {
      clearInterval(cashfreePollingInterval);
      cashfreePollingInterval = null;
    }

    // Clean up event listener
    window.removeEventListener('keydown', handleCashfreePaymentKeyDown);

    // Fire success toast
    showToast("Payment Override: Processing bill...", "success");

    // Process final checkout directly with Cashfree override
    executeFinalCheckout('Cashfree Online');
  }
}

// Checkout Processor
function handleCheckout() {
  if (Store.cart.length === 0) {
    showToast("Cart is empty!", "error");
    return;
  }

  for (const item of Store.cart) {
    const product = Store.products.find(p => p.id === item.productId);
    const orderedTablets = item.unitMode === 'Strip'
      ? item.quantity * product.tabletsPerStrip
      : item.quantity;

    const { totalTablets } = getProductStockSummary(product);
    if (orderedTablets > totalTablets) {
      showToast(`Over-allocation: Not enough stock of ${product.name} remaining to fulfill bill.`, "error");
      return;
    }
  }

  if (Store.paymentMode === 'Cashfree') {
    handleCashfreePayment();
  } else {
    executeFinalCheckout();
  }
}

async function handleCashfreePayment() {
  // Bind bypass keydown listener
  window.removeEventListener('keydown', handleCashfreePaymentKeyDown);
  window.addEventListener('keydown', handleCashfreePaymentKeyDown);

  let subtotal = 0;
  Store.cart.forEach(item => {
    const product = Store.products.find(p => p.id === item.productId);
    const itemCost = item.unitMode === 'Strip'
      ? item.mrp * item.quantity
      : (item.mrp / product.tabletsPerStrip) * item.quantity;
    subtotal += itemCost;
  });
  const discount = Number(Store.posDiscount) || 0;
  const grandTotal = Math.max(0, subtotal - discount);

  if (grandTotal < 1.00) {
    showToast("Minimum transaction amount must be ₹1.00.", "error");
    return;
  }

  showToast("Initiating Cashfree checkout session...", "info");

  try {
    // 1. Request backend order creation
    const orderRes = await fetch("http://localhost:5000/api/create-cf-order", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        amount: grandTotal,
        customerName: Store.customerName.trim() || "Walk-in Customer",
        customerPhone: Store.customerPhone.trim() || "9999999999"
      })
    });

    if (!orderRes.ok) {
      const errData = await orderRes.json();
      throw new Error(errData.error || "Failed to create Cashfree order.");
    }

    const { order_id, payment_session_id } = await orderRes.json();

    // 2. Initialize Cashfree SDK object
    const cashfree = Cashfree({
      mode: "sandbox"
    });

    // 3. Open Cashfree checkout inside a modal
    const checkoutOptions = {
      paymentSessionId: payment_session_id,
      redirectTarget: "_modal"
    };

    console.log("Launching Cashfree checkout:", checkoutOptions);

    cashfree.checkout(checkoutOptions).then(async (result) => {
      console.log("Cashfree checkout popup finished or returned:", result);

      // Immediately check status up to 5 times (every 500ms) to process order as soon as modal closes/succeeds
      let checkCount = 0;
      const maxChecks = 5;
      for (let i = 0; i < maxChecks; i++) {
        try {
          const statusRes = await fetch(`http://localhost:5000/api/order-status/${order_id}`);
          if (statusRes.ok) {
            const { order_status } = await statusRes.json();
            console.log(`Immediate checkout status check ${i + 1}: ${order_status}`);
            if (order_status === 'PAID') {
              if (cashfreePollingInterval) {
                clearInterval(cashfreePollingInterval);
                cashfreePollingInterval = null;
              }
              window.removeEventListener('keydown', handleCashfreePaymentKeyDown);
              showToast("Payment verified successfully via Cashfree!", "success");
              executeFinalCheckout();
              return;
            }
          }
        } catch (checkErr) {
          console.error("Immediate status check error:", checkErr);
        }
        await new Promise(resolve => setTimeout(resolve, 500));
      }
    }).catch((err) => {
      console.error("Cashfree checkout error:", err);
    });

    // 4. Begin polling local server for PAID status (fallback)
    if (cashfreePollingInterval) {
      clearInterval(cashfreePollingInterval);
    }

    cashfreePollingInterval = setInterval(async () => {
      try {
        const statusRes = await fetch(`http://localhost:5000/api/order-status/${order_id}`);
        if (!statusRes.ok) return;

        const { order_status } = await statusRes.json();
        console.log(`Polling order ${order_id} status: ${order_status}`);

        if (order_status === 'PAID') {
          // Clear interval and key listener
          clearInterval(cashfreePollingInterval);
          cashfreePollingInterval = null;
          window.removeEventListener('keydown', handleCashfreePaymentKeyDown);

          showToast("Payment verified successfully via Cashfree!", "success");
          executeFinalCheckout();
        } else if (order_status === 'FAILED' || order_status === 'CANCELLED') {
          // Clear interval and key listener
          clearInterval(cashfreePollingInterval);
          cashfreePollingInterval = null;
          window.removeEventListener('keydown', handleCashfreePaymentKeyDown);

          showToast(`Cashfree Payment order status: ${order_status}`, "error");
        }
      } catch (pollErr) {
        console.warn("Error polling Cashfree status:", pollErr);
      }
    }, 2000);

  } catch (err) {
    console.error("Failed to process Cashfree checkout:", err);
    showToast(`Failed to launch payment gateway: ${err.message}`, "error");
  }
}

async function executeFinalCheckout(paymentMethod) {
  if (Store.cart.length === 0) {
    console.log("Cart is already empty. Skipping duplicate final checkout.");
    return;
  }
  Store.cart.forEach(item => {
    const product = Store.products.find(p => p.id === item.productId);
    const orderedTablets = item.unitMode === 'Strip'
      ? item.quantity * product.tabletsPerStrip
      : item.quantity;

    deductStockFEFO(product, orderedTablets);
  });

  let subtotal = 0;
  const checkoutItems = Store.cart.map(item => {
    const itemCost = item.unitMode === 'Strip'
      ? item.mrp * item.quantity
      : (item.mrp / item.tabletsPerStrip) * item.quantity;

    subtotal += itemCost;
    return {
      productId: item.productId,
      name: item.name,
      quantity: item.quantity,
      unitMode: item.unitMode,
      price: item.unitMode === 'Strip' ? item.mrp : (item.mrp / item.tabletsPerStrip),
      lineTotal: itemCost
    };
  });

  const discount = Number(Store.posDiscount) || 0;
  const grandTotal = Math.max(0, subtotal - discount);
  const invoiceId = "INV-" + Math.floor(100000 + Math.random() * 900000);
  const now = new Date();
  const dateString = now.toISOString().split('T')[0] + ' ' + now.toTimeString().split(' ')[0];

  const newBill = {
    invoiceId: invoiceId,
    date: dateString,
    customerName: Store.customerName.trim() || "Walk-in Customer",
    customerPhone: Store.customerPhone.trim() || "N/A",
    items: checkoutItems,
    subtotal: subtotal,
    discount: discount,
    grandTotal: grandTotal,
    paymentMode: paymentMethod || Store.paymentMode
  };

  const invoiceData = {
    billId: invoiceId,
    storeName: "Sri Venkateshwara Medical & General Store",
    customerName: newBill.customerName,
    customerPhone: newBill.customerPhone,
    subtotal: newBill.subtotal,
    discount: newBill.discount,
    amount: grandTotal,
    paymentMode: newBill.paymentMode,
    timestamp: new Date().toISOString(),
    items: checkoutItems
  };

  // 1. Synchronously update memory store
  Store.bills.unshift(newBill);
  updateGlobalAlerts();

  // 2. Synchronously back up to localStorage to prevent data loss on refresh/close
  try {
    localStorage.setItem('medistock_bills', JSON.stringify(Store.bills));
    localStorage.setItem('medistock_products', JSON.stringify(Store.products));
  } catch (err) {
    console.error("Local storage backup failure:", err);
  }

  // 3. Set visual state to show invoice print modal and clear POS screen immediately
  Store.selectedInvoiceId = invoiceId;
  Store.activeModal = 'invoice_viewer';

  // Clear any active Cashfree polling loops
  if (cashfreePollingInterval) {
    clearInterval(cashfreePollingInterval);
    cashfreePollingInterval = null;
  }

  // Unbind bypass keydown listener
  window.removeEventListener('keydown', handleCashfreePaymentKeyDown);

  // Explicitly clear physical DOM input fields to prevent caching/storing stale values
  const posSearchInput = document.getElementById('pos-search');
  if (posSearchInput) posSearchInput.value = '';
  const customerNameInput = document.getElementById('pos-customer-name');
  if (customerNameInput) customerNameInput.value = '';
  const customerPhoneInput = document.getElementById('pos-customer-phone');
  if (customerPhoneInput) customerPhoneInput.value = '';
  const posDiscountInput = document.getElementById('pos-discount');
  if (posDiscountInput) posDiscountInput.value = '';
  const invSearchInput = document.getElementById('inv-search');
  if (invSearchInput) invSearchInput.value = '';

  showToast(`Invoice ${invoiceId} processed successfully!`, "success");

  // Wiping states synchronously immediately before rendering so POS section clears instantly
  Store.cart = [];
  Store.customerName = '';
  Store.customerPhone = '';
  Store.posDiscount = 0;
  Store.searchQuery = '';      // Clear main catalog search
  Store.posSearchQuery = '';   // Clear active terminal product query

  // Render immediately so checkout clears and invoice opens synchronously
  renderApp();

  // 4. Asynchronously push to Firestore in the background
  if (window.firestoreUtils && window.db) {
    console.log("Attempting background push to Firestore...", invoiceData);
    window.firestoreUtils.addDoc(window.firestoreUtils.collection(window.db, 'bills'), invoiceData)
      .then(() => {
        console.log("Firestore Upload Success for bill:", invoiceId);
        showToast("Bill backed up to Cloud successfully!", "success");
      })
      .catch((firebaseError) => {
        console.error("Background Firestore upload failed:", firebaseError);
        // Saved in localStorage already, so no data is lost
      });
  }
}

// Alerts compiler
function updateGlobalAlerts() {
  Store.notifications = [];
  Store.products.forEach(p => {
    const { totalTablets } = getProductStockSummary(p);
    if (totalTablets === 0) {
      Store.notifications.push({ type: 'warning', text: `${p.name} is completely out of stock!` });
    } else if (totalTablets < (5 * p.tabletsPerStrip)) {
      Store.notifications.push({ type: 'info', text: `${p.name} has low stock levels.` });
    }

    p.batches.forEach(b => {
      const expInfo = getBatchExpiryInfo(b.expiryDate);
      if (expInfo.status === 'danger') {
        Store.notifications.push({ type: 'warning', text: `${p.name} Batch ${b.batchId} has expired!` });
      } else if (expInfo.status === 'warning') {
        Store.notifications.push({ type: 'info', text: `${p.name} Batch ${b.batchId} is expiring soon.` });
      }
    });
  });
}

// Add Batch/Stock controller
function handleAddStockSubmit(event) {
  event.preventDefault();

  const isNewItem = document.getElementById('toggle-new').classList.contains('active');
  const batchId = document.getElementById('stock-batch-id').value.trim().toUpperCase();
  const expiryDate = document.getElementById('stock-expiry').value;
  const strips = parseInt(document.getElementById('stock-strips').value) || 0;
  const loose = parseInt(document.getElementById('stock-loose').value) || 0;
  const mrp = parseFloat(document.getElementById('stock-mrp').value) || 0.00;

  if (!batchId || !expiryDate || (strips === 0 && loose === 0)) {
    showToast("Error: Please fill in batch details and non-zero stock count.", "error");
    return;
  }

  let tabletsPerStrip = 10;
  if (isNewItem) {
    tabletsPerStrip = parseInt(document.getElementById('stock-tabs-per-strip').value) || 10;
  } else {
    const productId = document.getElementById('stock-product-select').value;
    const product = Store.products.find(p => p.id === productId);
    if (product) {
      tabletsPerStrip = product.tabletsPerStrip;
    }
  }

  // loose represents the total count of tablets (calculated dynamically from strips + loose)
  const totalTablets = loose;
  const stripsToAdd = Math.floor(totalTablets / tabletsPerStrip);
  const looseToAdd = totalTablets % tabletsPerStrip;

  if (isNewItem) {
    const name = document.getElementById('stock-name-input').value.trim();
    const composition = document.getElementById('stock-composition-input').value.trim();
    const category = document.getElementById('stock-category-select').value;
    const tabsPerStrip = tabletsPerStrip;

    if (!name || !composition) {
      showToast("Error: Please fill in all drug formulation fields.", "error");
      return;
    }

    const newId = "P-" + (100 + Store.products.length + 1);
    const newProduct = {
      id: newId,
      name: name,
      composition: composition,
      category: category,
      tabletsPerStrip: tabsPerStrip,
      mrp: mrp,
      batches: [
        { batchId, expiryDate, strips: stripsToAdd, loose: looseToAdd }
      ]
    };

    Store.products.push(newProduct);
    showToast(`Registered new drug ${name} into inventory!`, "success");
  } else {
    const productId = document.getElementById('stock-product-select').value;
    const product = Store.products.find(p => p.id === productId);

    if (!product) {
      showToast("Error: Target medicine not found.", "error");
      return;
    }

    const existingBatch = product.batches.find(b => b.batchId === batchId);
    if (existingBatch) {
      existingBatch.strips += stripsToAdd;
      existingBatch.loose += looseToAdd;

      // Normalize after adding
      const batchTotal = (existingBatch.strips * product.tabletsPerStrip) + existingBatch.loose;
      existingBatch.strips = Math.floor(batchTotal / product.tabletsPerStrip);
      existingBatch.loose = batchTotal % product.tabletsPerStrip;
    } else {
      product.batches.push({ batchId, expiryDate, strips: stripsToAdd, loose: looseToAdd });
    }

    product.mrp = mrp;
    showToast(`Appended ${stripsToAdd} strips / ${looseToAdd} tabs to ${product.name}.`, "success");
  }

  localStorage.setItem('medistock_products', JSON.stringify(Store.products));
  updateGlobalAlerts();
  setView('inventory');
}

function updateAddStockLooseCount() {
  const stripsInput = document.getElementById('stock-strips');
  const loosePerStripInput = document.getElementById('stock-loose-per-strip');
  const looseInput = document.getElementById('stock-loose');
  if (!stripsInput || !loosePerStripInput || !looseInput) return;

  const stripsCount = parseInt(stripsInput.value) || 0;
  const loosePerStrip = parseInt(loosePerStripInput.value) || 0;

  // Calculate total loose tablets based on Whole Strips Count * Loose Tablets Count (per Strip)
  const totalLoose = stripsCount * loosePerStrip;
  looseInput.value = totalLoose;
}

function openAddStockForProduct(productId) {
  Store.prefilledProductIdForAddStock = productId;
  setView('add-stock');
}

// -------------------------------------------------------------
// TEMPLATE INJECTORS (JSX-style modular string templates)
// -------------------------------------------------------------

function AppShellTemplate(contentHtml) {
  const user = Store.user || { name: "Venkatesh Prasad", role: "Principal Pharmacist", photoURL: "" };

  const userAvatar = user.photoURL
    ? `<img src="${user.photoURL}" alt="Avatar" class="user-avatar" style="object-fit:cover; border:2px solid var(--accent-blue);">`
    : `<div class="user-avatar">${user.name.charAt(0)}</div>`;

  return `
    <div class="dashboard-wrapper">
      <div class="sidebar">
        <div class="sidebar-header">
          <div class="sidebar-logo">
            <i class="material-icons-round">local_pharmacy</i>
          </div>
          <div>
            <div class="sidebar-brand">Sri Venkateshwara</div>
            <div class="sidebar-subbrand">Medical shop</div>
          </div>
        </div>
        
        <div class="sidebar-nav">
          <div class="nav-item ${Store.currentView === 'dashboard' ? 'active' : ''}" onclick="setView('dashboard')">
            <i class="material-icons-round nav-item-icon">dashboard</i>
            <span>Dashboard</span>
          </div>
          <div class="nav-item ${Store.currentView === 'pos' ? 'active' : ''}" onclick="setView('pos')">
            <i class="material-icons-round nav-item-icon">point_of_sale</i>
            <span>POS Terminal</span>
          </div>
          <div class="nav-item ${Store.currentView === 'inventory' ? 'active' : ''}" onclick="setView('inventory')">
            <i class="material-icons-round nav-item-icon">inventory_2</i>
            <span>Inventory Hub</span>
          </div>
          <div class="nav-item ${Store.currentView === 'add-stock' ? 'active' : ''}" onclick="setView('add-stock')">
            <i class="material-icons-round nav-item-icon">add_circle</i>
            <span>Add Stock</span>
          </div>
          <div class="nav-item ${Store.currentView === 'expiry' ? 'active' : ''}" onclick="setView('expiry')">
            <i class="material-icons-round nav-item-icon">report_problem</i>
            <span>Expiry Control</span>
          </div>
          <div class="nav-item ${Store.currentView === 'bills' ? 'active' : ''}" onclick="setView('bills')">
            <i class="material-icons-round nav-item-icon">receipt_long</i>
            <span>Billing Logs</span>
          </div>
          <div class="nav-item ${Store.currentView === 'analytics' ? 'active' : ''}" onclick="setView('analytics')">
            <i class="material-icons-round nav-item-icon">bar_chart</i>
            <span>Analytics Report</span>
          </div>
        </div>

        <div class="sidebar-footer">
          <div class="user-pill">
            ${userAvatar}
            <div class="user-info">
              <div class="user-name" title="${user.name}">${user.name}</div>
              <div class="user-role">${user.role}</div>
            </div>
            <button class="edit-profile-btn" onclick="Store.activeModal = 'profile_editor'; renderApp();" title="Edit Profile" style="background: none; border: none; padding: 2px; color: var(--text-muted); cursor: pointer; display: flex; align-items: center; justify-content: center; margin-left: 4px; transition: color 0.2s;" onmouseover="this.style.color='var(--accent-blue)'" onmouseout="this.style.color='var(--text-muted)'">
              <i class="material-icons-round" style="font-size: 14px;">edit</i>
            </button>
          </div>
          <div class="logout-btn" onclick="handleLogout()" title="Logout">
            <i class="material-icons-round">logout</i>
          </div>
        </div>
      </div>

      <div class="main-content">
        <div class="navbar">
          <div class="page-title-box">
            <h1 style="text-transform: capitalize;">${Store.currentView.replace('-', ' ')} Panel</h1>
            <span>Sri Venkateshwara Medical Shop Prototypes</span>
          </div>
          <div class="navbar-actions">
            <div class="time-badge">
              <i class="material-icons-round">schedule</i>
              <span id="live-time-ticker">2026-06-18 21:15:46</span>
            </div>
          </div>
        </div>
        
        <div class="panel-container">
          ${contentHtml}
        </div>
      </div>
    </div>
  `;
}

// Dashboard view
function DashboardPanel() {
  const totalProductsCount = Store.products.length;

  let outOfStockAlertCount = 0;
  let lowStockAlertCount = 0;
  let expiredCount = 0;
  let nearExpiryCount = 0;

  Store.products.forEach(p => {
    const { totalTablets } = getProductStockSummary(p);
    if (totalTablets === 0) outOfStockAlertCount++;
    else if (totalTablets < (5 * p.tabletsPerStrip)) lowStockAlertCount++;

    p.batches.forEach(b => {
      const exp = getBatchExpiryInfo(b.expiryDate);
      if (exp.status === 'danger') expiredCount++;
      if (exp.status === 'warning') nearExpiryCount++;
    });
  });

  const salesToday = Store.bills
    .filter(b => b.date.startsWith("2026-06-18"))
    .reduce((sum, b) => sum + b.grandTotal, 0);

  const expiryAlertRows = [];
  const lowStockAlertRows = [];

  Store.products.forEach(p => {
    const { totalTablets } = getProductStockSummary(p);

    p.batches.forEach(b => {
      const exp = getBatchExpiryInfo(b.expiryDate);
      if (exp.status === 'danger' || exp.status === 'warning') {
        expiryAlertRows.push(`
          <div class="alert-row">
            <div class="alert-info-col">
              <div class="alert-item-name">${p.name} <span class="category-capsule">${b.batchId}</span></div>
              <div class="alert-item-meta">Expiry: ${b.expiryDate} | Stock: ${b.strips} strips, ${b.loose} tabs</div>
            </div>
            <span class="alert-badge ${exp.status === 'danger' ? 'badge-danger' : 'badge-warning'}">
              ${exp.label}
            </span>
          </div>
        `);
      }
    });

    if (totalTablets === 0) {
      lowStockAlertRows.push(`
        <div class="alert-row">
          <div class="alert-info-col">
            <div class="alert-item-name">${p.name}</div>
            <div class="alert-item-meta">${p.composition}</div>
          </div>
          <span class="alert-badge badge-danger">Out of Stock</span>
        </div>
      `);
    } else if (totalTablets < (5 * p.tabletsPerStrip)) {
      lowStockAlertRows.push(`
        <div class="alert-row">
          <div class="alert-info-col">
            <div class="alert-item-name">${p.name}</div>
            <div class="alert-item-meta">Available: ${formatStock(p)}</div>
          </div>
          <span class="alert-badge badge-warning">Low Stock (${Math.floor(totalTablets / p.tabletsPerStrip)}s)</span>
        </div>
      `);
    }
  });

  return `
    <div class="kpi-row">
      <div class="kpi-card">
        <div class="kpi-content">
          <h3>In-Catalog Drugs</h3>
          <div class="kpi-value">${totalProductsCount}</div>
        </div>
        <div class="kpi-icon-wrapper kpi-icon-blue">
          <i class="material-icons-round">medication</i>
        </div>
      </div>
      <div class="kpi-card">
        <div class="kpi-content">
          <h3>Today's Billing</h3>
          <div class="kpi-value">₹${salesToday.toFixed(2)}</div>
        </div>
        <div class="kpi-icon-wrapper kpi-icon-green">
          <i class="material-icons-round">payments</i>
        </div>
      </div>
      <div class="kpi-card">
        <div class="kpi-content">
          <h3>Low Stock warnings</h3>
          <div class="kpi-value">${lowStockAlertCount}</div>
        </div>
        <div class="kpi-icon-wrapper kpi-icon-amber">
          <i class="material-icons-round">warning</i>
        </div>
      </div>
      <div class="kpi-card">
        <div class="kpi-content">
          <h3>Out of stock</h3>
          <div class="kpi-value">${outOfStockAlertCount}</div>
        </div>
        <div class="kpi-icon-wrapper kpi-icon-red">
          <i class="material-icons-round">hourglass_disabled</i>
        </div>
      </div>
    </div>

    <div class="dashboard-grid">
      <div class="card-panel">
        <div class="panel-header">
          <h2 class="panel-title">Weekly Sales Trend (INR)</h2>
          <i class="material-icons-round text-muted" style="color:var(--accent-blue);">trending_up</i>
        </div>
        <div class="chart-container">
          <canvas id="salesTrendChart"></canvas>
        </div>
      </div>
      <div class="card-panel">
        <div class="panel-header">
          <h2 class="panel-title">Stock category Share</h2>
        </div>
        <div class="chart-container">
          <canvas id="categorySplitChart"></canvas>
        </div>
      </div>
    </div>

    <div class="warning-section-grid">
      <div class="card-panel">
        <div class="panel-header">
          <h2 class="panel-title" style="color: var(--status-red); display:flex; align-items:center; gap:8px;">
            <i class="material-icons-round">report</i> Expiry warnings (${expiryAlertRows.length})
          </h2>
        </div>
        <div class="alert-tray">
          ${expiryAlertRows.length > 0 ? expiryAlertRows.join('') : `
            <div class="empty-cart-state" style="height:140px; border-style:solid;">
              <i class="material-icons-round" style="font-size:28px;">done_all</i>
              <span style="font-size:12px;">No batch expiry warnings found.</span>
            </div>
          `}
        </div>
      </div>

      <div class="card-panel">
        <div class="panel-header">
          <h2 class="panel-title" style="color: var(--status-amber); display:flex; align-items:center; gap:8px;">
            <i class="material-icons-round">inventory</i> Stock Warning Alerts (${lowStockAlertRows.length})
          </h2>
        </div>
        <div class="alert-tray">
          ${lowStockAlertRows.length > 0 ? lowStockAlertRows.join('') : `
            <div class="empty-cart-state" style="height:140px; border-style:solid;">
              <i class="material-icons-round" style="font-size:28px;">verified</i>
              <span style="font-size:12px;">All stock reserves healthy.</span>
            </div>
          `}
        </div>
      </div>
    </div>
  `;
}

// Inventory Panel
function InventoryPanel() {
  const query = Store.searchQuery.toLowerCase().trim();
  const filterCat = Store.posCategoryFilter;

  const rows = [];
  Store.products.forEach(p => {
    const matchesQuery = p.name.toLowerCase().includes(query) || p.composition.toLowerCase().includes(query) || p.id.toLowerCase().includes(query);
    const matchesCategory = filterCat === 'All' || p.category === filterCat;

    if (matchesQuery && matchesCategory) {
      const { totalTablets } = getProductStockSummary(p);
      rows.push(`
        <tr>
          <td><span style="font-family:monospace; font-weight:600; color:var(--text-muted);">${p.id}</span></td>
          <td>
            <div class="item-main-title">${p.name}</div>
            <div class="item-sub-title">${p.composition}</div>
          </td>
          <td><span class="category-capsule">${p.category}</span></td>
          <td class="stock-badge-col">${formatStock(p)}</td>
          <td>₹${p.mrp.toFixed(2)}</td>
          <td>${getStockStatusBadge(p)}</td>
          <td>
            <div style="display:flex; gap:10px;">
              <button class="action-icon-btn" onclick="openAddStockForProduct('${p.id}')" title="Quick Add Stock">
                <i class="material-icons-round">library_add</i>
              </button>
              <button class="action-icon-btn" onclick="addToCart('${p.id}')" title="Quick Add to POS Cart" ${totalTablets === 0 ? 'disabled' : ''}>
                <i class="material-icons-round">add_shopping_cart</i>
              </button>
            </div>
          </td>
        </tr>
      `);
    }
  });

  return `
    <div class="card-panel">
      <div class="inventory-toolbar">
        <div class="search-filter-box">
          <div class="search-input-wrapper">
            <i class="material-icons-round search-bar-icon">search</i>
            <input type="text" id="inv-search" class="search-input" placeholder="Search by name, chemical composition..." value="${Store.searchQuery}" oninput="Store.searchQuery = this.value; renderApp();">
          </div>
          <select class="filter-select" id="inv-filter-cat" onchange="Store.posCategoryFilter = this.value; renderApp();">
            <option value="All" ${filterCat === 'All' ? 'selected' : ''}>All Categories</option>
            <option value="Medicine" ${filterCat === 'Medicine' ? 'selected' : ''}>Medicine (Rx)</option>
            <option value="Otc" ${filterCat === 'Otc' ? 'selected' : ''}>OTC (Over counter)</option>
            <option value="General" ${filterCat === 'General' ? 'selected' : ''}>General Products</option>
          </select>
        </div>
        
        <button class="primary-btn-blue" onclick="setView('add-stock')">
          <i class="material-icons-round">add</i> Create New Formulation
        </button>
      </div>

      <div class="table-container">
        <table class="inventory-table">
          <thead>
            <tr>
              <th>Drug ID</th>
              <th>Item Name & Composition</th>
              <th>Category</th>
              <th>Stock Available</th>
              <th>MRP per Strip</th>
              <th>Status</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            ${rows.length > 0 ? rows.join('') : `
              <tr>
                <td colspan="7" style="text-align:center; padding: 40px; color:var(--text-muted);">
                  <i class="material-icons-round" style="font-size: 40px; margin-bottom: 12px; display:block;">search_off</i>
                  No formulations found matching filter criteria.
                </td>
              </tr>
            `}
          </tbody>
        </table>
      </div>
    </div>
  `;
}

// Add Stock Panel
function AddStockPanel() {
  const selectOptions = Store.products.map(p => {
    return `<option value="${p.id}" ${Store.prefilledProductIdForAddStock === p.id ? 'selected' : ''}>${p.name} [${p.id}]</option>`;
  }).join('');

  const hasPrefill = Store.prefilledProductIdForAddStock !== '';

  return `
    <div class="card-panel" style="max-width: 800px; margin: 0 auto;">
      <form onsubmit="handleAddStockSubmit(event)">
        
        <div class="form-panel-title">Stock Registry Wizard</div>
        
        <div class="form-group">
          <label class="form-label">Update Type</label>
          <div class="toggle-creation-box">
            <div id="toggle-existing" class="toggle-pill ${!hasPrefill ? 'active' : ''}" onclick="document.getElementById('toggle-new').classList.remove('active'); this.classList.add('active'); document.getElementById('new-formulation-fields').style.display='none'; document.getElementById('existing-formulation-fields').style.display='block'; Store.prefilledProductIdForAddStock=''; updateAddStockLooseCount();">
              Add to Existing stock
            </div>
            <div id="toggle-new" class="toggle-pill ${hasPrefill ? 'active' : ''}" onclick="document.getElementById('toggle-existing').classList.remove('active'); this.classList.add('active'); document.getElementById('existing-formulation-fields').style.display='none'; document.getElementById('new-formulation-fields').style.display='block'; updateAddStockLooseCount();">
              Register New Formulation
            </div>
          </div>
        </div>

        <div id="existing-formulation-fields" style="display: ${hasPrefill ? 'none' : 'block'};">
          <div class="form-group">
            <label class="form-label">Select Drug Formulation</label>
            <select class="custom-select" id="stock-product-select" onchange="updateAddStockLooseCount()">
              ${selectOptions}
            </select>
          </div>
        </div>

        <div id="new-formulation-fields" style="display: ${hasPrefill ? 'block' : 'none'};">
          <div class="form-grid-layout">
            <div class="form-group">
              <label class="form-label">Medicine Name</label>
              <div class="input-wrapper">
                <input type="text" id="stock-name-input" class="form-input" placeholder="e.g. Paracetamol 500mg" style="padding-left:16px;">
              </div>
            </div>
            <div class="form-group">
              <label class="form-label">Chemical Composition</label>
              <div class="input-wrapper">
                <input type="text" id="stock-composition-input" class="form-input" placeholder="e.g. Active Salt, Acetaminophen" style="padding-left:16px;">
              </div>
            </div>
          </div>

          <div class="form-grid-layout">
            <div class="form-group">
              <label class="form-label">Stock Category</label>
              <select class="custom-select" id="stock-category-select">
                <option value="Medicine">Medicine (Rx)</option>
                <option value="Otc">OTC</option>
                <option value="General">General</option>
              </select>
            </div>
            <div class="form-group">
              <label class="form-label">Tablets per Strip</label>
              <div class="input-wrapper">
                <input type="number" id="stock-tabs-per-strip" class="form-input" placeholder="e.g. 10 or 15" value="10" style="padding-left:16px;" oninput="updateAddStockLooseCount()">
              </div>
            </div>
          </div>
        </div>

        <div class="form-panel-title" style="margin-top: 30px;">Batch Tracker details</div>
        
        <div class="form-grid-layout">
          <div class="form-group">
            <label class="form-label">Batch ID Number</label>
            <div class="input-wrapper">
              <input type="text" id="stock-batch-id" class="form-input" placeholder="e.g. B-PARA26" style="padding-left:16px;" required>
            </div>
          </div>
          <div class="form-group">
            <label class="form-label">Expiry Date</label>
            <div class="input-wrapper">
              <input type="date" id="stock-expiry" class="form-input" style="padding-left:16px;" required>
            </div>
          </div>
        </div>

        <div class="form-grid-layout" style="grid-template-columns: repeat(3, 1fr);">
          <div class="form-group">
            <label class="form-label">Whole Strips Count</label>
            <div class="input-wrapper">
              <input type="number" id="stock-strips" class="form-input" placeholder="0" style="padding-left:16px;" min="0" oninput="updateAddStockLooseCount()">
            </div>
          </div>
          <div class="form-group">
            <label class="form-label">Loose Tablets Count (per Strip)</label>
            <div class="input-wrapper">
              <input type="number" id="stock-loose-per-strip" class="form-input" placeholder="0" style="padding-left:16px;" min="0" oninput="updateAddStockLooseCount()">
            </div>
          </div>
          <div class="form-group">
            <label class="form-label">Total Loose Tablets Count</label>
            <div class="input-wrapper">
              <input type="number" id="stock-loose" class="form-input" placeholder="0" style="padding-left:16px; background: rgba(255,255,255,0.015); color: var(--text-muted); cursor: not-allowed;" min="0" readonly>
            </div>
          </div>
        </div>

        <div class="form-group" style="max-width: 50%;">
          <label class="form-label">MRP Price (per Strip)</label>
          <div class="input-wrapper">
            <span style="position:absolute; left:14px; color:var(--accent-blue); font-weight:600;">₹</span>
            <input type="number" id="stock-mrp" class="form-input" placeholder="0.00" step="0.01" style="padding-left:26px;" required>
          </div>
        </div>

        <div style="display:flex; justify-content: flex-end; gap:16px; margin-top:20px; border-top: 1px solid var(--border-color); padding-top: 24px;">
          <button type="button" class="social-btn" style="width:auto; margin:0; border-color:var(--accent-blue);" onclick="setView('inventory')">Cancel</button>
          <button type="submit" class="primary-btn-blue">Save stock Entry</button>
        </div>

      </form>
    </div>
  `;
}

// Interactive POS Terminal view
function POSPanel() {
  const searchQuery = Store.posSearchQuery.toLowerCase().trim();

  let matchedItems = [];
  if (searchQuery) {
    matchedItems = Store.products.filter(p => {
      return p.name.toLowerCase().includes(searchQuery) || p.composition.toLowerCase().includes(searchQuery);
    });
  }

  let cartHtml = '';
  let subtotal = 0;

  if (Store.cart.length === 0) {
    cartHtml = `
      <div class="empty-cart-state">
        <i class="material-icons-round">shopping_cart</i>
        <span>POS Transaction Queue is empty.</span>
      </div>
    `;
  } else {
    cartHtml = Store.cart.map(item => {
      const product = Store.products.find(p => p.id === item.productId);
      const singleTabPrice = item.mrp / item.tabletsPerStrip;
      const cost = item.unitMode === 'Strip'
        ? item.mrp * item.quantity
        : singleTabPrice * item.quantity;

      subtotal += cost;

      return `
        <div class="cart-item-card">
          <div class="cart-item-top">
            <div class="cart-item-info">
              <div class="cart-item-title">${item.name}</div>
              <div class="cart-item-desc">${item.composition}</div>
            </div>
            <div class="cart-item-remove-btn" onclick="removeFromCart('${item.productId}')">
              <i class="material-icons-round">delete_outline</i>
            </div>
          </div>
          
          <div class="cart-item-controls">
            <div class="unit-toggle-group">
              <div class="unit-toggle-btn ${item.unitMode === 'Strip' ? 'active' : ''}" onclick="toggleCartUnit('${item.productId}')">
                Strip (${item.tabletsPerStrip} tabs)
              </div>
              <div class="unit-toggle-btn ${item.unitMode === 'Tablet' ? 'active' : ''}" onclick="toggleCartUnit('${item.productId}')" ${item.tabletsPerStrip === 1 ? 'style="display:none;"' : ''}>
                Tablet
              </div>
            </div>

            <div class="qty-counter-box">
              <div class="qty-btn" onclick="updateCartQty('${item.productId}', -1)">-</div>
              <div class="qty-value-display">${item.quantity}</div>
              <div class="qty-btn" onclick="updateCartQty('${item.productId}', 1)">+</div>
            </div>

            <div class="cart-item-price-sum">
              ₹${cost.toFixed(2)}
            </div>
          </div>
        </div>
      `;
    }).join('');
  }

  const discount = Number(Store.posDiscount) || 0;
  const gst = subtotal * 0.12;
  const grandTotal = Math.max(0, subtotal - discount);

  return `
    <div class="pos-grid">
      <div>
        <div class="card-panel">
          <div class="panel-header" style="margin-bottom: 12px;">
            <h2 class="panel-title">Medicine Catalog Selector</h2>
          </div>
          
          <div class="pos-search-wrapper">
            <div class="search-input-wrapper">
              <i class="material-icons-round search-bar-icon">search</i>
              <input type="text" id="pos-search" class="search-input" placeholder="Type formulation name, chemical composition salt to add..." oninput="Store.posSearchQuery = this.value; renderApp();" value="${Store.posSearchQuery}">
            </div>

            ${searchQuery ? `
              <div class="pos-dropdown-results">
                ${matchedItems.length > 0 ? matchedItems.map(p => `
                  <div class="pos-result-item" onclick="addToCart('${p.id}')">
                    <div class="pos-result-text">
                      <span class="pos-result-name">${p.name}</span>
                      <span class="pos-result-sub">${p.composition} | MRP: ₹${p.mrp.toFixed(2)}</span>
                    </div>
                    <div class="pos-result-badge">
                      <span class="category-capsule">${p.category}</span>
                      <span class="alert-badge ${getProductStockSummary(p).totalTablets === 0 ? 'badge-danger' : 'badge-success'}">
                        Stock: ${formatStock(p)}
                      </span>
                    </div>
                  </div>
                `).join('') : `
                  <div class="pos-lookup-alert">
                    <span style="font-size: 13px; color: var(--text-muted);">No matching local formulations found.</span>
                    <button class="pos-lookup-btn" onclick="triggerWebLookup()">
                      <i class="material-icons-round">search</i> Look up '${Store.posSearchQuery}' on the Internet
                    </button>
                  </div>
                `}
              </div>
            ` : ''}
          </div>

          <div class="panel-header" style="margin-bottom:12px; border-top: 1px solid var(--border-color); padding-top:20px;">
            <h2 class="panel-title">Bill Items List (${Store.cart.length})</h2>
          </div>
          <div class="cart-box">
            ${cartHtml}
          </div>
        </div>
      </div>

      <div>
        <div class="pos-summary-panel">
          <div class="summary-section-title">Billing summary details</div>
          <div class="form-group">
            <label class="form-label">Customer Name</label>
            <input type="text" id="pos-customer-name" class="meta-input" placeholder="Walk-in Customer" oninput="Store.customerName = this.value" value="${Store.customerName}">
          </div>
          <div class="form-group">
            <label class="form-label">Mobile Number</label>
            <input type="tel" id="pos-customer-phone" class="meta-input" placeholder="10-digit number" oninput="Store.customerPhone = this.value" value="${Store.customerPhone}">
          </div>

          <div class="summary-section-title" style="margin-top:24px;">Price Breakdown</div>
          <div class="summary-row">
            <span>Subtotal Sum</span>
            <span style="font-weight:600;">₹${subtotal.toFixed(2)}</span>
          </div>
          <div class="summary-row">
            <span>GST Tax (12% Included)</span>
            <span style="font-weight:500; color:var(--text-muted);">₹${gst.toFixed(2)}</span>
          </div>
          <div class="summary-row">
            <span>Discount Deduction</span>
            <input type="number" id="pos-discount" class="summary-input" placeholder="0" min="0" oninput="Store.posDiscount = this.value; renderApp();" value="${Store.posDiscount || ''}">
          </div>
          
          <div class="summary-row total-row">
            <span>Grand Net Total</span>
            <span>₹${grandTotal.toFixed(2)}</span>
          </div>

          <div class="summary-section-title" style="margin-top:24px;">Payment method</div>
          <div class="payment-grid">
            <button class="payment-btn ${Store.paymentMode === 'Cash' ? 'active' : ''}" onclick="Store.paymentMode = 'Cash'; renderApp();">Cash</button>
            <button class="payment-btn ${Store.paymentMode === 'Cashfree' ? 'active' : ''}" onclick="Store.paymentMode = 'Cashfree'; renderApp();">Online (Cashfree)</button>
            <button class="payment-btn ${Store.paymentMode === 'Card' ? 'active' : ''}" onclick="Store.paymentMode = 'Card'; renderApp();">Card</button>
          </div>

          <button class="checkout-btn" onclick="handleCheckout()">
            <i class="material-icons-round">receipt</i>
            <span>Complete Bill & Checkout</span>
          </button>
        </div>
      </div>
    </div>
  `;
}

// Expiry Control panel
function ExpiryPanel() {
  const rows = [];
  Store.products.forEach(p => {
    p.batches.forEach(b => {
      const exp = getBatchExpiryInfo(b.expiryDate);

      let alertBadgeClass = 'badge-success';
      if (exp.status === 'danger') alertBadgeClass = 'badge-danger';
      if (exp.status === 'warning') alertBadgeClass = 'badge-warning';

      const stockText = b.strips > 0 || b.loose > 0
        ? `${b.strips} strips + ${b.loose} tabs`
        : `<span style="color:var(--text-muted);">Exhausted</span>`;

      rows.push(`
        <tr>
          <td><span style="font-family:monospace; font-weight:600; color:var(--text-muted);">${b.batchId}</span></td>
          <td>
            <div class="item-main-title">${p.name}</div>
            <div class="item-sub-title">${p.composition}</div>
          </td>
          <td class="stock-badge-col">${stockText}</td>
          <td style="font-weight:600; color:${exp.color};">${b.expiryDate}</td>
          <td><span class="alert-badge ${alertBadgeClass}">${exp.label}</span></td>
          <td>
            <button class="action-icon-btn" onclick="openAddStockForProduct('${p.id}')" title="Restock Batch">
              <i class="material-icons-round">autorenew</i>
            </button>
          </td>
        </tr>
      `);
    });
  });

  return `
    <div class="card-panel">
      <div class="panel-header" style="margin-bottom:20px;">
        <h2 class="panel-title">Batch Expiry Ledger</h2>
      </div>
      
      <div class="table-container">
        <table class="inventory-table">
          <thead>
            <tr>
              <th>Batch Number</th>
              <th>Drug Formulation</th>
              <th>Remaining Batch Stock</th>
              <th>Expiration Date</th>
              <th>Risk Status</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            ${rows.join('')}
          </tbody>
        </table>
      </div>
    </div>
  `;
}

// Billing Logs panel
function BillsPanel() {
  const rows = Store.bills.map(b => {
    return `
      <tr>
        <td><span style="font-family:monospace; font-weight:600; color:var(--accent-blue);">${b.invoiceId}</span></td>
        <td><span style="font-weight:500;">${b.date}</span></td>
        <td>
          <div class="item-main-title">${b.customerName}</div>
          <div class="item-sub-title">Phone: ${b.customerPhone}</div>
        </td>
        <td><span class="category-capsule">${b.paymentMode}</span></td>
        <td style="font-weight:700; color:var(--accent-blue);">₹${b.grandTotal.toFixed(2)}</td>
        <td>
          <button class="action-icon-btn" onclick="Store.selectedInvoiceId = '${b.invoiceId}'; Store.activeModal = 'invoice_viewer'; renderApp();" title="View Print Invoice">
            <i class="material-icons-round">print</i>
          </button>
        </td>
      </tr>
    `;
  }).join('');

  return `
    <div class="card-panel">
      <div class="panel-header" style="margin-bottom:20px;">
        <h2 class="panel-title">Sales Invoice Registry</h2>
      </div>

      <div class="table-container">
        <table class="inventory-table">
          <thead>
            <tr>
              <th>Invoice ID</th>
              <th>Date & Time Stamp</th>
              <th>Customer Information</th>
              <th>Mode</th>
              <th>Total Amount Paid</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            ${rows.length > 0 ? rows : `
              <tr>
                <td colspan="6" style="text-align:center; padding: 40px; color:var(--text-muted);">
                  No transaction history found in registry.
                </td>
              </tr>
            `}
          </tbody>
        </table>
      </div>
    </div>
  `;
}

// Analytics detailed panel
function AnalyticsPanel() {
  return `
    <div class="kpi-row">
      <div class="kpi-card">
        <div class="kpi-content">
          <h3>Gross Earnings</h3>
          <div class="kpi-value">₹${Store.bills.reduce((sum, b) => sum + b.grandTotal, 0).toFixed(2)}</div>
        </div>
        <div class="kpi-icon-wrapper kpi-icon-green">
          <i class="material-icons-round">account_balance_wallet</i>
        </div>
      </div>
      <div class="kpi-card">
        <div class="kpi-content">
          <h3>Avg. Transaction</h3>
          <div class="kpi-value">₹${Store.bills.length > 0 ? (Store.bills.reduce((sum, b) => sum + b.grandTotal, 0) / Store.bills.length).toFixed(2) : '0.00'}</div>
        </div>
        <div class="kpi-icon-wrapper kpi-icon-blue">
          <i class="material-icons-round">analytics</i>
        </div>
      </div>
      <div class="kpi-card">
        <div class="kpi-content">
          <h3>Invoices log</h3>
          <div class="kpi-value">${Store.bills.length}</div>
        </div>
        <div class="kpi-icon-wrapper kpi-icon-amber">
          <i class="material-icons-round">receipt</i>
        </div>
      </div>
      <div class="kpi-card">
        <div class="kpi-content">
          <h3>Inventory Types</h3>
          <div class="kpi-value">${Store.products.length}</div>
        </div>
        <div class="kpi-icon-wrapper kpi-icon-red">
          <i class="material-icons-round">store</i>
        </div>
      </div>
    </div>

    <div class="dashboard-grid" style="grid-template-columns: 1fr 1fr;">
      <div class="card-panel">
        <div class="panel-header">
          <h2 class="panel-title">Daily Sales Performance Chart</h2>
        </div>
        <div class="chart-container" style="height:320px;">
          <canvas id="salesTrendChart"></canvas>
        </div>
      </div>
      <div class="card-panel">
        <div class="panel-header">
          <h2 class="panel-title">Active category Distribution</h2>
        </div>
        <div class="chart-container" style="height:320px;">
          <canvas id="categorySplitChart"></canvas>
        </div>
      </div>
    </div>
  `;
}

// Auth Login Panel Overlay template
function AuthOverlayTemplate() {
  const demoIndicator = `<div class="demo-credentials-badge" style="background: rgba(16, 185, 129, 0.1); border-color: rgba(16, 185, 129, 0.3); color: var(--accent); margin-bottom: 16px;">
        <strong>🔒 Secure Authentication Portal</strong><br>
        Enterprise-grade identity verification for authorized personnel only.
       </div>`;

  return `
    <div class="login-container">
      <div class="login-card">
        <div class="login-header">
          <div class="login-logo-glow">
            <i class="material-icons-round">local_pharmacy</i>
          </div>
          <h2 class="login-title">MediStock Portal</h2>
          <p class="login-subtitle">Sri Venkateshwara Medical Shop Management</p>
        </div>

        ${demoIndicator}

        <form id="loginForm">
          <div class="form-group">
            <label class="form-label">Security Password</label>
            <div class="input-wrapper">
              <i class="material-icons-round input-icon">lock</i>
              <input type="password" id="password" class="form-input" placeholder="••••••••" required autocomplete="current-password">
            </div>
          </div>

          <button type="submit" id="loginBtn" class="login-submit-btn">Authorize Session</button>
        </form>

        <div class="demo-credentials-badge" style="margin-top:20px;">
          <strong>STAFF LOGIN CREDENTIALS</strong><br>
          Contact admin for authorized access credentials.
        </div>
      </div>
    </div>
  `;
}

// Modal Manager rendering templates
function ModalOverlayManager() {
  if (!Store.activeModal) return '';

  if (Store.activeModal === 'web_lookup') {
    let content = '';
    if (Store.lookupLoading) {
      content = `
        <div class="lookup-searching">
          <div class="login-logo-glow" style="margin:0; background:var(--accent-blue-light); color:var(--accent-blue);"><i class="material-icons-round" style="animation: scanningEffect 1s infinite linear;">search</i></div>
          <div class="searching-scanner-bar"></div>
          <div style="font-size:13px; color:var(--text-muted);">Scanning National Drug Database registry...</div>
        </div>
      `;
    } else if (Store.lookupError) {
      content = `
        <div class="lookup-error-state">
          <i class="material-icons-round">cloud_off</i>
          <div style="font-size:14px; font-weight:600; color:var(--status-red);">${Store.lookupError}</div>
          <button class="pos-lookup-btn" onclick="triggerWebLookup()">Retry connection</button>
        </div>
      `;
    } else if (Store.activeLookupResults) {
      content = `
        <div style="font-size:12px; color:var(--text-muted); margin-bottom:14px;">
          Lookup finished. Found 3 matches for <strong>'${Store.posSearchQuery}'</strong>:
        </div>
        <div class="lookup-results-list">
          ${Store.activeLookupResults.map(r => `
            <div class="lookup-card-row">
              <div class="lookup-card-details">
                <span class="lookup-card-title">${r.name}</span>
                <span class="lookup-card-sub">${r.composition} | MRP: ₹${r.mrp.toFixed(2)}</span>
              </div>
              <button class="lookup-card-btn" onclick="createProductFromLookup(${JSON.stringify(r).replace(/"/g, '&quot;')})">
                <i class="material-icons-round">add</i> Import
              </button>
            </div>
          `).join('')}
        </div>
      `;
    }

    return `
      <div class="modal-overlay" id="lookupModalOverlay">
        <div class="modal-card">
          <div class="modal-header">
            <span class="modal-title" style="color:var(--accent-blue);"><i class="material-icons-round">travel_explore</i> Internet formulation lookup</span>
            <span class="modal-close" onclick="Store.activeModal = null; renderApp();">&times;</span>
          </div>
          <div class="modal-body">
            ${content}
          </div>
        </div>
      </div>
    `;
  }

  if (Store.activeModal === 'invoice_viewer' && Store.selectedInvoiceId) {
    const bill = Store.bills.find(b => b.invoiceId === Store.selectedInvoiceId);
    if (!bill) return '';

    return `
      <div class="modal-overlay">
        <div class="modal-card invoice-card" id="invoiceModal">
          <div class="invoice-body">
            
            <div class="invoice-shop-header">
              <div class="invoice-shop-name">SRI VENKATESHWARA MEDICAL</div>
              <div class="invoice-shop-meta">Govindappa St, Sowcarpet, Chennai, Tamil Nadu - 600001</div>
              <div class="invoice-shop-meta">GSTIN: 33AAYCS1083J1Z2 | Ph: +91 44 2538 4930</div>
            </div>

            <div class="invoice-details-grid">
              <div class="invoice-details-col">
                <span class="invoice-details-label">Invoice Reference</span>
                <span class="invoice-details-val">${bill.invoiceId}</span>
              </div>
              <div class="invoice-details-col" style="text-align: right;">
                <span class="invoice-details-label">Billing Date</span>
                <span class="invoice-details-val">${bill.date}</span>
              </div>
              <div class="invoice-details-col" style="margin-top:10px;">
                <span class="invoice-details-label">Customer metadata</span>
                <span class="invoice-details-val">${bill.customerName}</span>
                <span class="invoice-details-val" style="font-size:11px; color:#64748b;">Phone: ${bill.customerPhone}</span>
              </div>
              <div class="invoice-details-col" style="text-align: right; margin-top:10px;">
                <span class="invoice-details-label">Payment mode</span>
                <span class="invoice-details-val">${bill.paymentMode}</span>
              </div>
            </div>

            <table class="invoice-items-table">
              <thead>
                <tr>
                  <th style="width:50%;">Particulars</th>
                  <th style="text-align:center;">Qty</th>
                  <th style="text-align:right;">Unit Price</th>
                  <th style="text-align:right;">Total</th>
                </tr>
              </thead>
              <tbody>
                ${bill.items.map(item => `
                  <tr>
                    <td>
                      <div style="font-weight:600; color:#1e293b;">${item.name}</div>
                      <div style="font-size:10px; color:#64748b;">Mode: ${item.unitMode}</div>
                    </td>
                    <td style="text-align:center;">${item.quantity}</td>
                    <td style="text-align:right;">₹${item.price.toFixed(2)}</td>
                    <td style="text-align:right; font-weight:600; color:#0f172a;">₹${item.lineTotal.toFixed(2)}</td>
                  </tr>
                `).join('')}
              </tbody>
            </table>

            <div class="invoice-summary-box">
              <div class="invoice-summary-row">
                <span style="color:#64748b;">Gross Subtotal:</span>
                <span style="font-weight:500;">₹${bill.subtotal.toFixed(2)}</span>
              </div>
              <div class="invoice-summary-row">
                <span style="color:#64748b;">Inclusive GST (12%):</span>
                <span style="font-weight:500; color:#64748b;">₹${(bill.subtotal * 0.12).toFixed(2)}</span>
              </div>
              <div class="invoice-summary-row">
                <span style="color:#64748b;">Bill Discount:</span>
                <span style="font-weight:500; color:#b91c1c;">- ₹${bill.discount.toFixed(2)}</span>
              </div>
              <div class="invoice-summary-row total">
                <span>Grand Net Total:</span>
                <span>₹${bill.grandTotal.toFixed(2)}</span>
              </div>
            </div>

            <div class="invoice-footer-msg">
              <strong>Thank you for choosing Sri Venkateshwara Medicals!</strong><br>
              Prescription medicines require valid doctor registration guidelines. Get well soon.
            </div>

          </div>
          
          <div class="invoice-actions">
            <button class="btn-light" style="border-color:var(--accent-blue); color:var(--accent-blue);" onclick="Store.activeModal = null; renderApp();">Dismiss</button>
            <button class="btn-print" onclick="window.print()">Print Invoice receipt</button>
          </div>
        </div>
      </div>
    `;
  }

  if (Store.activeModal === 'profile_editor') {
    const user = Store.user || { name: "Venkatesh Prasad", role: "Principal Pharmacist" };
    return `
      <div class="modal-overlay" id="profileEditorOverlay">
        <div class="modal-card" style="max-width: 420px;">
          <div class="modal-header">
            <span class="modal-title" style="color:var(--accent-blue); display:flex; align-items:center; gap:8px;">
              <i class="material-icons-round">edit</i> Edit Operator Profile
            </span>
            <span class="modal-close" onclick="Store.activeModal = null; renderApp();">&times;</span>
          </div>
          <div class="modal-body" style="padding: 24px;">
            <form onsubmit="saveUserProfile(event)">
              <div class="form-group" style="margin-bottom: 16px;">
                <label class="form-label">Operator Full Name</label>
                <div class="input-wrapper">
                  <i class="material-icons-round input-icon">person</i>
                  <input type="text" id="edit-profile-name" class="form-input" placeholder="Enter full name" value="${user.name}" required>
                </div>
              </div>
              <div class="form-group" style="margin-bottom: 20px;">
                <label class="form-label">Specialty / Role</label>
                <div class="input-wrapper">
                  <i class="material-icons-round input-icon">work</i>
                  <input type="text" id="edit-profile-role" class="form-input" placeholder="Enter specialty or role" value="${user.role}" required>
                </div>
              </div>
              <div style="display:flex; justify-content: flex-end; gap:16px; margin-top:20px; border-top: 1px solid var(--border-color); padding-top: 20px;">
                <button type="button" class="social-btn" style="width:auto; margin:0; border-color:var(--accent-blue);" onclick="Store.activeModal = null; renderApp();">Cancel</button>
                <button type="submit" class="primary-btn-blue">Save Changes</button>
              </div>
            </form>
          </div>
        </div>
      </div>
    `;
  }

  return '';
}

// -------------------------------------------------------------
// SPA NAVIGATION CONTROLLER
// -------------------------------------------------------------
window.setView = function (viewName) {
  Store.currentView = viewName;
  Store.activeModal = null;
  if (viewName !== 'add-stock') {
    Store.prefilledProductIdForAddStock = '';
  }
  renderApp();
  if (viewName === 'add-stock') {
    updateAddStockLooseCount();
  }
}

// -------------------------------------------------------------
// MOCK DRUG DATABASE LOOKUP (Simulated Internet API)
// -------------------------------------------------------------
function mockApiLookup(query) {
  return new Promise((resolve, reject) => {
    setTimeout(() => {
      try {
        const q = query.toLowerCase().trim();

        // Simulated national drug database results
        const mockDatabase = [
          { name: "Azithromycin 500mg", composition: "Azithromycin Dihydrate 500mg", category: "Medicine", tabletsPerStrip: 3, mrp: 85.00 },
          { name: "Metformin 500mg", composition: "Metformin Hydrochloride 500mg", category: "Medicine", tabletsPerStrip: 10, mrp: 32.00 },
          { name: "Omeprazole 20mg", composition: "Omeprazole 20mg Enteric Coated", category: "Medicine", tabletsPerStrip: 10, mrp: 55.00 },
          { name: "Ibuprofen 400mg", composition: "Ibuprofen 400mg", category: "Otc", tabletsPerStrip: 10, mrp: 28.00 },
          { name: "Montelukast 10mg", composition: "Montelukast Sodium 10mg", category: "Medicine", tabletsPerStrip: 10, mrp: 120.00 },
          { name: "Allegra 120mg", composition: "Fexofenadine Hydrochloride 120mg", category: "Medicine", tabletsPerStrip: 10, mrp: 160.00 },
          { name: "Betadine Ointment 15g", composition: "Povidone Iodine 5% w/w", category: "General", tabletsPerStrip: 1, mrp: 60.00 },
          { name: "Shelcal 500mg", composition: "Calcium Carbonate + Vitamin D3", category: "Otc", tabletsPerStrip: 15, mrp: 135.00 },
          { name: "Combiflam Tablet", composition: "Ibuprofen 400mg + Paracetamol 325mg", category: "Medicine", tabletsPerStrip: 10, mrp: 42.00 },
          { name: "Zincovit Tablet", composition: "Multivitamin + Multimineral with Grape Seed Extract", category: "Otc", tabletsPerStrip: 15, mrp: 115.00 }
        ];

        // Fuzzy match against query
        const results = mockDatabase.filter(d => {
          return d.name.toLowerCase().includes(q) ||
            d.composition.toLowerCase().includes(q) ||
            q.split(' ').some(word => word.length > 2 && d.name.toLowerCase().includes(word));
        });

        // Return top 3 matches, or first 3 from database if no exact match
        if (results.length > 0) {
          resolve(results.slice(0, 3));
        } else {
          // Return suggested medicines when no exact match
          resolve(mockDatabase.slice(0, 3));
        }
      } catch (err) {
        reject(new Error("Network timeout: Unable to reach Drug Registry. Please retry."));
      }
    }, 1500); // Simulated network delay
  });
}

// -------------------------------------------------------------
// PRIMARY REACTIVE RENDER ENGINE
// -------------------------------------------------------------
window.renderApp = function () {
  const root = document.getElementById('app');
  if (!root) return;

  // Track currently focused element and its selection state to prevent focus loss
  const activeId = document.activeElement ? document.activeElement.id : null;
  let selectionStart = null;
  let selectionEnd = null;
  if (document.activeElement &&
    (document.activeElement.tagName === 'INPUT' || document.activeElement.tagName === 'TEXTAREA')) {
    try {
      selectionStart = document.activeElement.selectionStart;
      selectionEnd = document.activeElement.selectionEnd;
    } catch (e) {
      // Ignore if not supported by the input type (e.g. number/date)
    }
  }

  if (Store.user === null) {
    root.innerHTML = AuthOverlayTemplate();
  } else {
    let activePanelHtml = '';
    switch (Store.currentView) {
      case 'dashboard':
        activePanelHtml = DashboardPanel();
        break;
      case 'pos':
        activePanelHtml = POSPanel();
        break;
      case 'inventory':
        activePanelHtml = InventoryPanel();
        break;
      case 'add-stock':
        activePanelHtml = AddStockPanel();
        break;
      case 'expiry':
        activePanelHtml = ExpiryPanel();
        break;
      case 'bills':
        activePanelHtml = BillsPanel();
        break;
      case 'analytics':
        activePanelHtml = AnalyticsPanel();
        break;
      default:
        activePanelHtml = DashboardPanel();
    }

    root.innerHTML = AppShellTemplate(activePanelHtml) + ModalOverlayManager();
  }

  // Restore focus and selection state
  if (activeId) {
    const newActiveElement = document.getElementById(activeId);
    if (newActiveElement) {
      newActiveElement.focus();
      if (selectionStart !== null && selectionEnd !== null) {
        try {
          newActiveElement.setSelectionRange(selectionStart, selectionEnd);
        } catch (e) {
          // Ignore if not supported
        }
      }
    }
  }

  if (Store.user !== null) {
    if (Store.currentView === 'dashboard' || Store.currentView === 'analytics') {
      initDashboardCharts();
    }
    if (Store.currentView === 'add-stock') {
      updateAddStockLooseCount();
    }

    const ticker = document.getElementById('live-time-ticker');
    if (ticker) {
      const timeNow = new Date();
      ticker.innerText = '2026-06-18 ' + timeNow.toTimeString().split(' ')[0];
    }
  }
}

// Chart.js initializer
function initDashboardCharts() {
  const salesCanvas = document.getElementById('salesTrendChart');
  const catCanvas = document.getElementById('categorySplitChart');
  if (!salesCanvas || !catCanvas) return;

  // Clean up previous chart instances to prevent memory leak
  if (salesChartInst) { salesChartInst.destroy(); }
  if (catChartInst) { catChartInst.destroy(); }

  const catStats = { Medicine: 0, Otc: 0, General: 0 };
  Store.products.forEach(p => {
    if (catStats[p.category] !== undefined) {
      catStats[p.category]++;
    }
  });

  const dateLabels = [];
  const revenueData = [];
  const anchorDate = new Date('2026-06-18');

  for (let i = 6; i >= 0; i--) {
    const temp = new Date(anchorDate);
    temp.setDate(anchorDate.getDate() - i);
    const dayLabel = temp.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
    dateLabels.push(dayLabel);

    const matchIsoDateStr = temp.toISOString().split('T')[0];
    const dayRevSum = Store.bills
      .filter(b => b.date.startsWith(matchIsoDateStr))
      .reduce((sum, b) => sum + b.grandTotal, 0);
    revenueData.push(dayRevSum);
  }

  salesChartInst = new Chart(salesCanvas, {
    type: 'line',
    data: {
      labels: dateLabels,
      datasets: [{
        data: revenueData,
        borderColor: '#0ea5e9',
        backgroundColor: 'rgba(14, 165, 233, 0.1)',
        borderWidth: 2.5,
        tension: 0.3,
        fill: true,
        pointBackgroundColor: '#0ea5e9',
        pointRadius: 4,
        pointHoverRadius: 6
      }]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: { display: false },
        tooltip: {
          backgroundColor: '#161c24',
          titleColor: '#fff',
          bodyColor: '#fff',
          borderColor: 'rgba(255,255,255,0.08)',
          borderWidth: 1,
          titleFont: { family: 'Outfit', weight: 'bold' },
          bodyFont: { family: 'Outfit' }
        }
      },
      scales: {
        x: {
          grid: { color: 'rgba(255, 255, 255, 0.04)' },
          ticks: { color: '#9ca3af', font: { family: 'Outfit', size: 11 } }
        },
        y: {
          grid: { color: 'rgba(255, 255, 255, 0.04)' },
          ticks: { color: '#9ca3af', font: { family: 'Outfit', size: 11 } }
        }
      }
    }
  });

  catChartInst = new Chart(catCanvas, {
    type: 'doughnut',
    data: {
      labels: ['Medicine', 'OTC', 'General'],
      datasets: [{
        data: [catStats.Medicine, catStats.Otc, catStats.General],
        backgroundColor: ['#10b981', '#f59e0b', '#0ea5e9'],
        borderWidth: 0,
        hoverOffset: 4
      }]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: {
          position: 'right',
          labels: {
            color: '#9ca3af',
            font: { family: 'Outfit', size: 12 },
            boxWidth: 12
          }
        },
        tooltip: {
          backgroundColor: '#161c24',
          bodyColor: '#fff',
          bodyFont: { family: 'Outfit' },
          borderColor: 'rgba(255, 255, 255, 0.08)',
          borderWidth: 1
        }
      }
    }
  });
}

// Local Password Authentication Handlers
document.addEventListener('click', function (event) {
  if (event.target && event.target.id === 'loginBtn') {
    event.preventDefault();
    const passwordField = document.getElementById('password');
    if (passwordField) {
      const password = passwordField.value;
      if (password === MASTER_PASSWORD) {
        const savedProfile = JSON.parse(localStorage.getItem('medistock_user_profile')) || {
          name: "Venkatesh Prasad",
          role: "Principal Pharmacist",
          photoURL: ""
        };
        Store.user = savedProfile;
        localStorage.setItem('medistock_user_session', JSON.stringify(Store.user));
        showToast(`Welcome back, ${Store.user.name}!`, "success");
        setView('dashboard');
      } else {
        showToast("Incorrect Password! Please try again.", "error");
        passwordField.value = "";
        passwordField.focus();
      }
    }
  }
});

document.addEventListener('submit', function (event) {
  const passwordField = document.getElementById('password');
  if (passwordField && event.target.contains(passwordField)) {
    event.preventDefault();
    const loginBtn = document.getElementById('loginBtn');
    if (loginBtn) {
      loginBtn.click();
    }
  }
});

// -------------------------------------------------------------
// SECRETS & EMERGENCY KEY OVERRIDES
// -------------------------------------------------------------
document.addEventListener('keydown', function (event) {
  if (event.ctrlKey && event.shiftKey && event.key.toUpperCase() === 'P') {
    event.preventDefault();

    if (Store.currentView !== 'pos') {
      showToast("Navigate to the POS Terminal view first to process custom cart bills!", "warning");
      return;
    }

    if (Store.cart.length === 0) {
      showToast("Cannot process shortcut: Add items to the checkout queue first!", "error");
      return;
    }

    showToast("Shortcut Triggered: Simulating Instant Successful Checkout Override...", "info");
    executeFinalCheckout('Manual Override (Bypass)');
  }
});

function saveUserProfile(event) {
  event.preventDefault();
  const nameInput = document.getElementById('edit-profile-name');
  const roleInput = document.getElementById('edit-profile-role');
  if (!nameInput || !roleInput) return;

  const newName = nameInput.value.trim();
  const newRole = roleInput.value.trim();

  if (!newName || !newRole) {
    showToast("Error: Name and role cannot be empty.", "error");
    return;
  }

  if (!Store.user) {
    Store.user = { photoURL: "" };
  }
  Store.user.name = newName;
  Store.user.role = newRole;

  localStorage.setItem('medistock_user_session', JSON.stringify(Store.user));
  localStorage.setItem('medistock_user_profile', JSON.stringify(Store.user));

  Store.activeModal = null;
  showToast("Profile details updated successfully!", "success");
  renderApp();
}

// Expose handlers to global window scope so HTML string templates can trigger them
window.Store = Store;
window.handleLogout = handleLogout;
window.saveUserProfile = saveUserProfile;
window.triggerWebLookup = triggerWebLookup;
window.addToCart = addToCart;
window.updateCartQty = updateCartQty;
window.toggleCartUnit = toggleCartUnit;
window.createProductFromLookup = createProductFromLookup;
window.handleCheckout = handleCheckout;
window.handleCashfreePayment = handleCashfreePayment;
window.handleCashfreeTestPayment = handleCashfreePayment;
window.handleAddStockSubmit = handleAddStockSubmit;
window.openAddStockForProduct = openAddStockForProduct;
window.updateAddStockLooseCount = updateAddStockLooseCount;

async function fetchBillsFromFirestore() {
  const fetchedBills = [];

  // Try to load from Firestore
  if (window.firestoreUtils && window.db) {
    const { collection, getDocs } = window.firestoreUtils;
    try {
      console.log("Fetching billing logs from Firebase Firestore...");
      const querySnapshot = await getDocs(collection(window.db, "bills"));
      querySnapshot.forEach((doc) => {
        const data = doc.data();
        let formattedDate = '';
        if (data.timestamp) {
          try {
            const d = new Date(data.timestamp);
            const yyyy = d.getFullYear();
            const mm = String(d.getMonth() + 1).padStart(2, '0');
            const dd = String(d.getDate()).padStart(2, '0');
            const timePart = d.toTimeString().split(' ')[0];
            formattedDate = `${yyyy}-${mm}-${dd} ${timePart}`;
          } catch (e) {
            formattedDate = data.timestamp.replace('T', ' ').substring(0, 19);
          }
        } else {
          formattedDate = '2026-06-18 10:15:30';
        }

        fetchedBills.push({
          invoiceId: data.billId || doc.id,
          date: formattedDate,
          customerName: data.customerName || "Walk-in Customer",
          customerPhone: data.customerPhone || "N/A",
          items: data.items || [],
          subtotal: typeof data.subtotal !== 'undefined' ? data.subtotal : (data.amount || 0),
          discount: data.discount || 0,
          grandTotal: typeof data.amount !== 'undefined' ? data.amount : (data.grandTotal || 0),
          paymentMode: data.paymentMode || "UPI"
        });
      });
    } catch (error) {
      console.error("Failed to fetch billing logs from Firestore: ", error);
    }
  } else {
    console.warn("Firebase Firestore is not initialized or firestoreUtils is unavailable.");
  }

  // Load from localStorage as fallback or addition
  try {
    const localBills = JSON.parse(localStorage.getItem('medistock_bills')) || [];
    localBills.forEach(b => {
      const invoiceId = b.invoiceId || b.billId;
      if (!invoiceId) return;

      let formattedDate = '';
      const rawDate = b.date || b.timestamp;
      if (rawDate) {
        try {
          const d = new Date(rawDate);
          const yyyy = d.getFullYear();
          const mm = String(d.getMonth() + 1).padStart(2, '0');
          const dd = String(d.getDate()).padStart(2, '0');
          const timePart = d.toTimeString().split(' ')[0];
          formattedDate = `${yyyy}-${mm}-${dd} ${timePart}`;
        } catch (e) {
          formattedDate = rawDate.replace('T', ' ').substring(0, 19);
        }
      } else {
        formattedDate = '2026-06-18 10:15:30';
      }

      // De-duplicate if already fetched from Firestore
      if (!fetchedBills.some(fb => fb.invoiceId === invoiceId)) {
        fetchedBills.push({
          invoiceId: invoiceId,
          date: formattedDate,
          customerName: b.customerName || "Walk-in Customer",
          customerPhone: b.customerPhone || "N/A",
          items: b.items || [],
          subtotal: typeof b.subtotal !== 'undefined' ? b.subtotal : (b.amount || 0),
          discount: b.discount || 0,
          grandTotal: typeof b.grandTotal !== 'undefined' ? b.grandTotal : (b.amount || 0),
          paymentMode: b.paymentMode || "UPI"
        });
      }
    });
  } catch (localError) {
    console.error("Failed to fetch billing logs from localStorage: ", localError);
  }

  if (fetchedBills.length > 0) {
    fetchedBills.sort((a, b) => new Date(b.date) - new Date(a.date));
    Store.bills = fetchedBills;
    updateGlobalAlerts();
    renderApp();
    console.log(`Successfully loaded ${fetchedBills.length} billing records.`);
  }
}

// -------------------------------------------------------------
// INITIALIZATION ENTRY HOOK
// -------------------------------------------------------------
window.onload = function () {
  updateGlobalAlerts();
  renderApp();
  fetchBillsFromFirestore();

  setInterval(() => {
    const ticker = document.getElementById('live-time-ticker');
    if (ticker) {
      const timeNow = new Date();
      ticker.innerText = '2026-06-18 ' + timeNow.toTimeString().split(' ')[0];
    }
  }, 1000);
};