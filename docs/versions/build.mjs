import fs from "node:fs";
import {compare,validate} from "./model.mjs";
import {render} from "./render.mjs";
const data=JSON.parse(fs.readFileSync(new URL("./versions.json",import.meta.url),"utf8"));
fs.writeFileSync(new URL("./index.html",import.meta.url),render(data,compare,validate));
