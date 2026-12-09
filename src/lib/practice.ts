import type { Phrase } from "./phrases";

export type StepKind = "listen" | "echo" | "recall" | "join" | "whole";

export type Step = {
  kind: StepKind;
  from: number;
  to: number;
  repeats: number;
  hidden: boolean; // words covered so the learner recites from memory
  phrase: number; // index of the phrase this step teaches, -1 for the whole ayah
};

// The way a hifz teacher drills an ayah: hear a phrase, say it back, say it
// without looking, join it to the one before, then the whole ayah.
export function buildPlan(phrases: Phrase[], kids = false): Step[] {
  if (phrases.length === 0) return [];
  if (kids) return kidsPlan(phrases);
  const first = phrases[0].from;
  const last = phrases[phrases.length - 1].to;
  if (phrases.length === 1) {
    return [
      { kind: "listen", from: first, to: last, repeats: 2, hidden: false, phrase: 0 },
      { kind: "echo", from: first, to: last, repeats: 3, hidden: false, phrase: 0 },
      { kind: "recall", from: first, to: last, repeats: 2, hidden: true, phrase: 0 },
    ];
  }
  const steps: Step[] = [];
  phrases.forEach((p, i) => {
    steps.push({ kind: "listen", from: p.from, to: p.to, repeats: 2, hidden: false, phrase: i });
    steps.push({ kind: "echo", from: p.from, to: p.to, repeats: 2, hidden: false, phrase: i });
    steps.push({ kind: "recall", from: p.from, to: p.to, repeats: 1, hidden: true, phrase: i });
    if (i > 0) {
      steps.push({ kind: "join", from: phrases[i - 1].from, to: p.to, repeats: 1, hidden: false, phrase: i });
    }
  });
  steps.push({ kind: "whole", from: first, to: last, repeats: 1, hidden: false, phrase: -1 });
  steps.push({ kind: "whole", from: first, to: last, repeats: 1, hidden: true, phrase: -1 });
  return steps;
}

export function stepCopy(step: Step, kids: boolean): { title: string; hint: string } {
  switch (step.kind) {
    case "listen":
      return { title: "Listen", hint: kids ? "Just listen carefully." : "Hear the phrase twice." };
    case "echo":
      return {
        title: kids ? "Your turn!" : "Say it back",
        hint: kids ? "Say it in the quiet after the reciter." : "Repeat it in the pause after each recitation.",
      };
    case "recall":
      return {
        title: kids ? "No peeking!" : "From memory",
        hint: kids ? "The words are hiding. Can you say it?" : "The words are covered. Recite along from memory.",
      };
    case "join":
      return { title: "Join them", hint: "Now the last two phrases together." };
    case "whole":
      return step.hidden
        ? { title: kids ? "All by yourself!" : "Whole ayah, from memory", hint: "Recite the whole ayah with the words covered." }
        : { title: "The whole ayah", hint: "Recite along from start to end." };
  }
}

// Children learn by ear: more listening, more repeating after the reciter,
// one short "no peeking" try, and no long chains.
function kidsPlan(phrases: Phrase[]): Step[] {
  const steps: Step[] = [];
  phrases.forEach((p, i) => {
    steps.push({ kind: "listen", from: p.from, to: p.to, repeats: 3, hidden: false, phrase: i });
    steps.push({ kind: "echo", from: p.from, to: p.to, repeats: 3, hidden: false, phrase: i });
    steps.push({ kind: "recall", from: p.from, to: p.to, repeats: 1, hidden: true, phrase: i });
  });
  if (phrases.length > 1) {
    const first = phrases[0].from;
    const last = phrases[phrases.length - 1].to;
    steps.push({ kind: "whole", from: first, to: last, repeats: 2, hidden: false, phrase: -1 });
  }
  return steps;
}
