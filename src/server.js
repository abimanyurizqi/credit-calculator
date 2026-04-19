const express = require("express");
const path = require("path");

const app = express();
const PORT = process.env.PORT || 8000;

app.use(express.json());
app.use(express.static(path.join(__dirname, "../public")));

// Serve the main app
app.get("/", (req, res) => {
  res.sendFile(path.join(__dirname, "../public/index.html"));
});

// API endpoint for server-side calculation (optional, app also works client-side)
app.post("/api/calculate", (req, res) => {
  try {
    const { calculate } = require("./calculator");
    const result = calculate(req.body);
    res.json({ success: true, data: result });
  } catch (err) {
    res.status(400).json({ success: false, error: err.message });
  }
});

app.listen(PORT, () => {
  console.log(`\n🚀 Credit Calculator running at http://localhost:${PORT}\n`);
});

module.exports = app;
