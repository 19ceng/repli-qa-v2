import { routeQuery } from "./router/index.js";

const args = process.argv.slice(2);
const deterministicOnly = args.includes("--deterministic-only");
const forceLlm = args.includes("--force-llm");
const providerIdx = args.indexOf("--provider");
const provider = providerIdx >= 0 ? args[providerIdx + 1] : undefined;

const queryParts = [];
for (let i = 0; i < args.length; i += 1) {
  if (args[i] === "--deterministic-only" || args[i] === "--force-llm") continue;
  if (args[i] === "--provider") {
    i += 1;
    continue;
  }
  queryParts.push(args[i]);
}

const query = queryParts.join(" ");
const result = await routeQuery(query, { deterministicOnly, forceLlm, provider });
console.log(JSON.stringify(result, null, 2));
