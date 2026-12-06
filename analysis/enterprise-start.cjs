"use strict";

const mode = process.env.ZEBRA_MODEL_MODE || "off";
if (mode !== "off" && mode !== "enterprise") {
  console.error("npm run enterprise accepts ZEBRA_MODEL_MODE=off or enterprise. Use npm run campus for Northwestern development.");
  process.exitCode = 1;
} else {
  process.env.ZEBRA_MODEL_MODE = mode;
  require("../campus_review_server.cjs").start();
}
