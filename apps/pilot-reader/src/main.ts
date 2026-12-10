// Entry point: the build puts the sample photos and lists in a JSON script tag.
import { startApp, type Sample } from "./app.ts";

const data = document.getElementById("samples-data")?.textContent ?? "[]";
startApp(document, JSON.parse(data) as Sample[]);
