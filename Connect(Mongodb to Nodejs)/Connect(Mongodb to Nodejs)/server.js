const express = require('express');
const cors = require('cors');
const fs = require('fs');
const path = require('path');
const { MongoClient, ObjectId } = require("mongodb");
const bcrypt = require('bcrypt');

const app = express();
app.use(cors());
app.use(express.json());

const client = new MongoClient('mongodb://127.0.0.1:27017/');

async function seedCustomersIfEmpty(customersCollection) {
  const count = await customersCollection.countDocuments();
  if (count > 0) return;

  const jsonPath = path.join(__dirname, 'Database.Customers.json');
  if (!fs.existsSync(jsonPath)) {
    console.log('Database.Customers.json not found, skip seeding customers');
    return;
  }

  const raw = fs.readFileSync(jsonPath, 'utf8');
  const parsed = JSON.parse(raw);
  if (!Array.isArray(parsed) || parsed.length === 0) {
    console.log('Database.Customers.json is empty, skip seeding customers');
    return;
  }

  const docs = parsed.map((doc) => {
    const { _id, ...rest } = doc;
    if (_id && typeof _id === 'object' && _id.$oid) {
      return { _id: new ObjectId(_id.$oid), ...rest };
    }
    return rest;
  });

  await customersCollection.insertMany(docs, { ordered: false });
  console.log(`Seeded ${docs.length} customers from Database.Customers.json`);
}

async function main() {
  await client.connect();
  console.log("âœ… Connected to MongoDB");

  const db = client.db('Database');
  const users = db.collection('Users');
  const customers = db.collection('Customers');
  await seedCustomersIfEmpty(customers);

  // ===== Seed Users (hash àº—àº¸àºàº„àº±à»‰àº‡) =====
  const seedUsers = [
    { username: "Sounthaly", password: "123456", role: "admin" },
    { username: "Som", password: "123456", role: "editor" },
    { username: "Tom", password: "123456", role: "user" },
    { username: "Warn", password: "123456", role: "user" }
  ];

  for (const u of seedUsers) {
    const hashedPassword = await bcrypt.hash(u.password, 10);
    await users.updateOne(
      { username: u.username },
      { $set: { password: hashedPassword, role: u.role } },
      { upsert: true }
    );
  }

  // ===== LOGIN =====
  app.post('/login', async (req, res) => {
    // console.log("Login", req.body)
    const { username, password } = req.body;
    const user = await users.findOne({ username });
    if (!user) return res.status(401).send({ message: "User not found âŒ" });

    const match = await bcrypt.compare(password, user.password);
    if (!match) return res.status(401).send({ message: "Password incorrect âŒ" });

    res.send({
      message: "Login success âœ…",
      role: user.role,
      username: user.username
    });
  });

  // ===== GET CUSTOMERS =====
  app.get('/customer', async (req, res) => {
    const list = await customers.find().toArray();
    res.send(list);
  });
  app.get('/test', async (req, res) => {
    res.send("Hello");
  });

  // ===== ADD CUSTOMER =====
  app.post('/customer/add', async (req, res) => {
    const { role, ...data } = req.body;
    if (!["editor", "admin"].includes(role)) return res.status(403).send({ message: "Access denied âŒ" });
    try {
      await customers.insertOne(data);
      res.send({ message: "Customer added âœ…" });
    } catch (err) {
      res.status(500).send({ message: "Server error âŒ" });
    }
  });

  // ===== UPDATE CUSTOMER =====
  app.put('/customer/update/:id', async (req, res) => {
    const { role, ...data } = req.body;
    if (!["editor", "admin"].includes(role)) return res.status(403).send({ message: "Access denied âŒ" });
    const result = await customers.updateOne({ _id: new ObjectId(req.params.id) }, { $set: data });
    if (result.matchedCount === 0) return res.send({ message: "Customer not found âŒ" });
    res.send({ message: "Customer updated âœ…" });
  });

  // ===== DELETE CUSTOMER =====
  app.delete('/customer/delete/:id', async (req, res) => {
    const { role } = req.body;
    if (role !== "admin") return res.status(403).send({ message: "Access denied âŒ" });
    const result = await customers.deleteOne({ _id: new ObjectId(req.params.id) });
    if (result.deletedCount === 0) return res.send({ message: "Customer not found âŒ" });
    res.send({ message: "Customer deleted âœ…" });
  });

  app.listen(4000, '0.0.0.0', () => console.log("ðŸš€ Backend running on port 4000"));
}

main();
