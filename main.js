require('dotenv').config();
const { app, BrowserWindow, shell } = require('electron');
const path = require('path');
const express = require('express');
const cors = require('cors');
const crypto = require('crypto');

// Initialize local payment API server
const server = express();
server.use(cors());
server.use(express.json());

// GET public key config for checkout window
server.get('/api/config', (req, res) => {
  res.json({
    appId: process.env.CASHFREE_APP_ID
  });
});

// POST to create Cashfree orders
server.post('/api/create-cf-order', async (req, res) => {
  try {
    const { amount, customerName, customerPhone } = req.body;

    if (!amount || amount < 1.00) {
      return res.status(400).json({ error: "Minimum amount is ₹1.00" });
    }

    const orderId = `order_${Date.now()}_${Math.floor(1000 + Math.random() * 9000)}`;
    
    // Sanitize customer details
    const cleanPhone = (customerPhone && customerPhone.trim().length >= 10) 
      ? customerPhone.trim().replace(/\D/g, '').slice(-10) 
      : "9999999999";
    const cleanName = (customerName && customerName.trim().length > 0) 
      ? customerName.trim() 
      : "Walk-in Customer";

    const payload = {
      order_id: orderId,
      order_amount: parseFloat(amount.toFixed(2)),
      order_currency: "INR",
      customer_details: {
        customer_id: `cust_${Date.now()}`,
        customer_name: cleanName,
        customer_phone: cleanPhone
      }
    };

    console.log("Creating order in Cashfree:", payload);

    const response = await fetch("https://sandbox.cashfree.com/pg/orders", {
      method: "POST",
      headers: {
        "x-api-version": "2023-08-01",
        "x-client-id": process.env.CASHFREE_APP_ID,
        "x-client-secret": process.env.CASHFREE_SECRET_KEY,
        "Content-Type": "application/json"
      },
      body: JSON.stringify(payload)
    });

    const data = await response.json();

    if (!response.ok) {
      console.error("Cashfree Order Creation Failure:", data);
      return res.status(response.status).json({ error: data.message || "Failed to create Cashfree order." });
    }

    console.log("Cashfree Order Created Successfully:", data.order_id);
    res.json({
      order_id: data.order_id,
      payment_session_id: data.payment_session_id,
      order_amount: data.order_amount
    });

  } catch (err) {
    console.error("Cashfree Order Exception:", err);
    res.status(500).json({ error: "Internal server error while creating Cashfree order." });
  }
});

// GET to query Cashfree order status
server.get('/api/order-status/:order_id', async (req, res) => {
  try {
    const { order_id } = req.params;
    if (!order_id) {
      return res.status(400).json({ error: "Missing order_id" });
    }

    const response = await fetch(`https://sandbox.cashfree.com/pg/orders/${order_id}`, {
      method: "GET",
      headers: {
        "x-api-version": "2023-08-01",
        "x-client-id": process.env.CASHFREE_APP_ID,
        "x-client-secret": process.env.CASHFREE_SECRET_KEY
      }
    });

    const data = await response.json();

    if (!response.ok) {
      console.error("Cashfree Status Query Failure:", data);
      return res.status(response.status).json({ error: data.message || "Failed to retrieve order status." });
    }

    res.json({
      order_id: data.order_id,
      order_status: data.order_status
    });

  } catch (err) {
    console.error("Cashfree Status Exception:", err);
    res.status(500).json({ error: "Internal server error while checking Cashfree order status." });
  }
});

const port = process.env.PORT || 5000;
server.listen(port, () => {
  console.log(`Local payment server running at http://localhost:${port}`);
});


let mainWindow;

function createMainWindow() {
    mainWindow = new BrowserWindow({
        width: 1200,
        height: 800,
        title: "MediStock - Sri Venkateshwara Medical Shop Management",
        autoHideMenuBar: true,
        webPreferences: {
            nodeIntegration: true,
            contextIsolation: false
        }
    });

    mainWindow.loadFile(path.join(__dirname, 'index.html'));

    // Open actual external web links in default browser, safely ignoring internal blocks
    mainWindow.webContents.setWindowOpenHandler(({ url }) => {
        if (url.startsWith('http://') || url.startsWith('https://')) {
            shell.openExternal(url);
            return { action: 'deny' };
        }
        if (url === 'about:blank') {
            return { action: 'allow' };
        }
        return { action: 'deny' };
    });
}

app.whenReady().then(createMainWindow);

app.on('window-all-closed', () => {
    if (process.platform !== 'darwin') app.quit();
});