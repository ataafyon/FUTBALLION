import { formatReport, runBalanceReport } from "./index";

console.log(formatReport(runBalanceReport({ seasons: 100, seed: 80 })));
