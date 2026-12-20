const { expect } = require("expect");

const tests = [];
let beforeAllHook;
let beforeEachHook;
let afterAllHook;

global.expect = expect;
global.jest = { setTimeout() {} };
global.beforeAll = (hook) => { beforeAllHook = hook; };
global.beforeEach = (hook) => { beforeEachHook = hook; };
global.afterAll = (hook) => { afterAllHook = hook; };
global.test = (name, fn) => { tests.push({ name, fn }); };

require("./integration-cases");

(async () => {
  await beforeAllHook?.();
  for (const item of tests) {
    await beforeEachHook?.();
    await item.fn();
    console.log(`✓ ${item.name}`);
  }
  await afterAllHook?.();
})().catch(async (error) => {
  console.error(error);
  await require("mongoose").disconnect();
  process.exitCode = 1;
});
