import type { TeamInstructions } from "@futballion/shared";

type InstructionOptions = {
  [K in keyof TeamInstructions]: {
    label: string;
    options: Record<TeamInstructions[K], [string, string]>;
  };
};

export const INSTRUCTIONS: InstructionOptions = {
  style: { label: "Oyun tarzı", options: {
    attacking: ["Hücum", "Daha sık atağa çıkarsın, rakip daha tehlikeli pozisyonlar bulur."],
    balanced: ["Dengeli", "Atak sıklığı ve savunma riski normal düzeyde kalır."],
    defensive: ["Savunma", "Rakibin pozisyonları daha az tehlikeli olur, daha seyrek atağa çıkarsın."],
  } },
  pressing: { label: "Pres", options: {
    low: ["Düşük", "İlk 60 dakika daha seyrek, son 30 dakika daha sık atağa çıkarsın."],
    medium: ["Orta", "Pres maç boyunca atak sıklığını değiştirmez."],
    high: ["Yüksek", "İlk 60 dakika daha sık, son 30 dakika yorgunlukla daha seyrek atağa çıkarsın."],
  } },
  tempo: { label: "Tempo", options: {
    low: ["Düşük", "İki takım da daha seyrek atağa çıkar."],
    medium: ["Orta", "İki takım için de atak sıklığı normal düzeyde kalır."],
    high: ["Yüksek", "İki takım da daha sık atağa çıkar."],
  } },
  defensiveLine: { label: "Savunma hattı", options: {
    low: ["Geride", "Rakip daha sık ama daha az tehlikeli atak yapar."],
    medium: ["Orta", "Rakibin atak sıklığı ve tehlikesi normal düzeyde kalır."],
    high: ["İleride", "Rakip daha seyrek ama daha tehlikeli atak yapar."],
  } },
  passing: { label: "Pas tipi", options: {
    short: ["Kısa", "Daha az atak yaparsın, pozisyonların gol ihtimali artar."],
    mixed: ["Karma", "Atak sıklığı ve pozisyon kalitesi normal düzeyde kalır."],
    long: ["Uzun", "Daha çok atak yaparsın, pozisyonların gol ihtimali düşer."],
  } },
};

export const instructionKeys = Object.keys(INSTRUCTIONS) as (keyof TeamInstructions)[];

export function isInstructionValue<K extends keyof TeamInstructions>(
  key: K, value: unknown,
): value is TeamInstructions[K] {
  return typeof value === "string" && Object.prototype.hasOwnProperty.call(INSTRUCTIONS[key].options, value);
}
