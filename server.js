const http = require("http");
const { URL } = require("url");

const PORT = 8080;

let fruitTeas = [];
let nextId = 1;

// Utility: Send JSON
function sendJSON(res, status, data) {
  res.writeHead(status, { "Content-Type": "application/json" });
  res.end(JSON.stringify(data));
}

// Utility: Get request body
function getRequestBody(req) {
  return new Promise((resolve, reject) => {
    let body = "";
    req.on("data", chunk => {
      body += chunk;
      if (body.length > 1e6) req.connection.destroy();
    });
    req.on("end", () => {
      if (!body) return resolve({});
      try {
        resolve(JSON.parse(body));
      } catch {
        reject(new Error("Invalid JSON"));
      }
    });
    req.on("error", reject);
  });
}

// Validate fruit tea fields
function validateFruitTea(obj, { requireAll = true } = {}) {
  const errors = [];
  if (requireAll) {
    if (!obj.flavor || typeof obj.flavor !== "string") errors.push("flavor is required and must be a string");
    if (!obj.size || typeof obj.size !== "string") errors.push("size is required and must be a string");
    if (typeof obj.price !== "number") errors.push("price is required and must be a number");
    if (!obj.sugar_level || typeof obj.sugar_level !== "string") errors.push("sugar_level is required and must be a string");
    if (!obj.availability || (obj.availability !== "available" && obj.availability !== "out of stock")) {
      errors.push("availability must be 'available' or 'out of stock'");
    }
  } else {
    if ("flavor" in obj && typeof obj.flavor !== "string") errors.push("flavor must be a string");
    if ("size" in obj && typeof obj.size !== "string") errors.push("size must be a string");
    if ("price" in obj && typeof obj.price !== "number") errors.push("price must be a number");
    if ("sugar_level" in obj && typeof obj.sugar_level !== "string") errors.push("sugar_level must be a string");
    if ("availability" in obj && (obj.availability !== "available" && obj.availability !== "out of stock")) {
      errors.push("availability must be 'available' or 'out of stock'");
    }
  }
  return errors;
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, `http://${req.headers.host}`);
  const path = url.pathname;
  const method = req.method.toUpperCase();

  // Health check
  if (path === "/health" && method === "GET") {
    return sendJSON(res, 200, { status: "Fruit Tea API running" });
  }

  // Collection route
  if (path === "/fruitteas") {
    if (method === "GET") {
      return sendJSON(res, 200, fruitTeas);
    }
    if (method === "POST") {
      try {
        const body = await getRequestBody(req);
        const errors = validateFruitTea(body, { requireAll: true });
        if (errors.length) return sendJSON(res, 400, { errors });

        const newTea = {
          id: nextId++,
          flavor: body.flavor,
          size: body.size,
          price: body.price,
          sugar_level: body.sugar_level,
          availability: body.availability
        };
        fruitTeas.push(newTea);
        return sendJSON(res, 201, newTea);
      } catch (err) {
        return sendJSON(res, 400, { error: err.message });
      }
    }
  }

  // Single item route
  const match = path.match(/^\/fruitteas\/(\d+)$/);
  if (match) {
    const id = parseInt(match[1]);
    const index = fruitTeas.findIndex(item => item.id === id);

    if (method === "GET") {
      if (index === -1) return sendJSON(res, 404, { error: "Fruit tea not found" });
      return sendJSON(res, 200, fruitTeas[index]);
    }

    if (method === "PUT") {
      try {
        const body = await getRequestBody(req);
        const errors = validateFruitTea(body, { requireAll: true });
        if (errors.length) return sendJSON(res, 400, { errors });
        if (index === -1) return sendJSON(res, 404, { error: "Fruit tea not found" });

        fruitTeas[index] = { id, ...body };
        return sendJSON(res, 200, fruitTeas[index]);
      } catch (err) {
        return sendJSON(res, 400, { error: err.message });
      }
    }

    if (method === "PATCH") {
      try {
        const body = await getRequestBody(req);
        const errors = validateFruitTea(body, { requireAll: false });
        if (errors.length) return sendJSON(res, 400, { errors });
        if (index === -1) return sendJSON(res, 404, { error: "Fruit tea not found" });

        fruitTeas[index] = { ...fruitTeas[index], ...body };
        return sendJSON(res, 200, fruitTeas[index]);
      } catch (err) {
        return sendJSON(res, 400, { error: err.message });
      }
    }

    if (method === "DELETE") {
      if (index === -1) return sendJSON(res, 404, { error: "Fruit tea not found" });
      const removed = fruitTeas.splice(index, 1)[0];
      return sendJSON(res, 200, removed);
    }
  }

  return sendJSON(res, 404, { error: "Route not found" });
});

server.listen(PORT, () => {
  console.log(`Fruit Tea API running at http://localhost:${PORT}`);
});
