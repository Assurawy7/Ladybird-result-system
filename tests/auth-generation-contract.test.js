"use strict";
const assert = require("assert");
const fs = require("fs");
const path = require("path");
const auth = fs.readFileSync(path.join(__dirname, "../source/03-auth.js"), "utf8");
const state = fs.readFileSync(path.join(__dirname, "../source/02-state.js"), "utf8");

const login = auth.match(/function tryLogin\(username, password(?:, portalType)?\)\{([\s\S]*?)\n\}/);
assert(login, "login handler must exist");
assert.match(login[1], /var loginGeneration = _authGeneration/);
assert.match(login[1], /loginGeneration !== _authGeneration/);
assert.match(login[1], /refreshFullStateAfterLogin\(authedUser, loginGeneration\)/);
assert.match(login[1], /persistLocalSession\(authedUser\)/);

const refresh = state.match(/function refreshFullStateAfterLogin\(authedUser, expectedGeneration\)\{([\s\S]*?)\n\}/);
assert(refresh, "authenticated state refresh must exist");
assert.match(refresh[1], /loginGeneration !== _authGeneration/);
assert.match(refresh[1], /apiGetState\(-1\)/);
assert.match(refresh[1], /prefetchMedia\(incoming\)/);
assert.match(refresh[1], /Login attempt was superseded/);
assert(refresh[1].indexOf("loginGeneration !== _authGeneration") <
  refresh[1].indexOf("_serverBase = deltaClone(incoming)"),
  "generation must be checked after media loading and before private state is installed");

const logout = auth.match(/function logout\(\)\{([\s\S]*?)\n\}/);
assert(logout);
assert.match(logout[1], /_authGeneration\+\+/);
console.log("Auth generation race contract: 8 assertions passed.");
