
const express = require("express");

const app = express();

const PORT = 5000;

// Middleware
app.use(express.json());

// Temporary Leads Data
let leads = [
  {
    id: 1,
    name: "ABC Restaurant",
    country: "Pakistan",
    city: "Islamabad",
    niche: "Restaurant",
  },
  {
    id: 2,
    name: "Tech Solutions",
    country: "Pakistan",
    city: "Lahore",
    niche: "Software House",
  },
];

// Home Route
app.get("/", (req, res) => {
  res.send("Lead Finder Backend is Running!");
});

// Test API
app.get("/api/test", (req, res) => {
  res.json({
    success: true,
    message: "Lead Finder API is Working!",
  });
});

// GET All Leads
app.get("/api/leads", (req, res) => {
  res.json(leads);
});

// POST New Lead
app.post("/api/leads", (req, res) => {
  const { name, country, city, niche } = req.body;

  // Validate Required Fields
  if (!name || !country || !city || !niche) {
    return res.status(400).json({
      success: false,
      message: "All fields are required!",
    });
  }

  // Create New Lead
  const newLead = {
    id: Date.now(),
    name,
    country,
    city,
    niche,
  };

  // Add Lead to Array
  leads.push(newLead);

  res.status(201).json({
    success: true,
    message: "New Lead Added Successfully!",
    lead: newLead,
  });
});

// PUT Update Lead
app.put("/api/leads/:id", (req, res) => {
  const leadId = Number(req.params.id);

  const lead = leads.find((item) => item.id === leadId);

  if (!lead) {
    return res.status(404).json({
      success: false,
      message: "Lead Not Found!",
    });
  }

  const { name, country, city, niche } = req.body;

  if (name !== undefined) lead.name = name;
  if (country !== undefined) lead.country = country;
  if (city !== undefined) lead.city = city;
  if (niche !== undefined) lead.niche = niche;

  res.json({
    success: true,
    message: "Lead Updated Successfully!",
    lead,
  });
});

// DELETE Lead
app.delete("/api/leads/:id", (req, res) => {
  const leadId = Number(req.params.id);

  const leadExists = leads.some((item) => item.id === leadId);

  if (!leadExists) {
    return res.status(404).json({
      success: false,
      message: "Lead Not Found!",
    });
  }

  leads = leads.filter((item) => item.id !== leadId);

  res.json({
    success: true,
    message: "Lead Deleted Successfully!",
  });
});

// Server Port
app.listen(PORT, () => {
  console.log(`Server running on http://localhost:${PORT}`);
});
