const { execFileSync } = require("child_process");
const path = require("path");

test("backend integration cases", () => {
  execFileSync(process.execPath, [path.join(__dirname, "run-integration.js")], {
    stdio: "inherit"
  });
});
