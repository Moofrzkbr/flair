import { runDoctor } from "./doctor-checks";

console.log("Diagnostic du bot Flair…\n");
const lines = await runDoctor();
for (const l of lines) console.log(l);
console.log(lines.some((l) => l.startsWith("KO")) ? "\nAu moins un point est à corriger (KO)." : "\nTout est prêt.");
process.exit(0);
