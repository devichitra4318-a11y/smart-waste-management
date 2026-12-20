require("dotenv").config();
const app = require("./app");
const connectDatabase = require("./config/database");

const port = process.env.PORT || 5001;

connectDatabase()
  .then(() => app.listen(port, () => console.log(`Server listening on ${port}`)))
  .catch((error) => {
    console.error("Database connection failed:", error.message);
    process.exit(1);
  });
