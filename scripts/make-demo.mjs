#!/usr/bin/env node
// Writes the synthetic demo chat: six invented people, 4,000 messages, two years. Seeded, so every run
// gives the same bytes. Usage: node scripts/make-demo.mjs
import { writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const SEED = 20260;
const DAYS = 730;
const TOTAL = 4000;
const START = Date.UTC(2024, 9, 1);
const MINUTE = 60_000;

const PEOPLE = {
  Maya: { talk: 25, start: 40, hours: [8, 12, 18, 19], media: 0.04 },
  Léo: { talk: 23, start: 14, hours: [12, 17, 20, 21], media: 0.03 },
  Sam: { talk: 14, start: 12, hours: [9, 13, 18], media: 0.02 },
  Priya: { talk: 21, start: 16, hours: [0, 1, 2, 22, 23], media: 0.05 },
  Inès: { talk: 16, start: 14, hours: [11, 16, 19, 20], media: 0.32 },
  Tom: { talk: 0.9, start: 0.6, hours: [12, 21], media: 0 },
};
const NAMES = Object.keys(PEOPLE);

const SLOTS = {
  food: ["ramen", "tacos", "lasagna", "dumplings", "pancakes", "falafel", "pizza", "curry", "a giant salad"],
  place: ["the lake", "the old cinema", "the climbing gym", "the night market", "the canal", "my place", "the park"],
  day: ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"],
  time: ["6", "7", "half past seven", "8", "around nine", "noon", "ten sharp"],
  thing: ["the tent", "the speaker", "my umbrella", "the board game", "the bike pump", "the camping stove", "the map"],
  show: ["the heist film", "that baking show", "the space documentary", "the new detective series", "the penguin film"],
  who: NAMES,
};
const COMMON = [
  "who is free on {day}?",
  "{place} on {day}, {time}?",
  "I can bring {food} and {thing}",
  "did anyone see where I left {thing}?",
  "finally watched {show}, no spoilers please",
  "train is late again, start without me at {place}",
  "ok I booked {place} for {day}",
  "can we move {day} to {time}?",
  "I vote {food}, final answer",
  "I vote {place}, final answer",
  "just walked past {place} and thought of you all",
  "what was the name of {show} again?",
  "{who} still has {thing}, right?",
  "running ten minutes late, order {food} for me",
  "that was such a good evening at {place}",
  "does {time} work for everybody on {day}?",
  "I made way too much {food}, come and get some",
  "reminder that {day} is {food} night at {place}",
  "we should do {place} more often",
  "{who} was right about {show}",
  "my neighbour is playing the trumpet again at {time}",
  "sun is out, {place} in an hour?",
  "bring a jumper, {place} gets cold after {time}",
  "I owe {who} a coffee for {day}",
  "new plan: {food} first, then {show}",
];
const SHORT = ["yes", "in!", "same", "ok", "deal", "nope", "on my way", "good idea", "haha", "sounds good", "maybe", "sure"];
const VOICE = {
  Maya: ["ok team, plan for {day}: {place} at {time}", "who wants {food} on {day}?", "I started a list for {place}, add your name"],
  Léo: ["YES {food}!!! 🎉🎉", "{show} was amazing!!! 🔥", "I am so ready for {day}!!! 🙌", "{place}!!! let's go 🎉", "hahahaha {who} you win 😂"],
  Sam: [
    "I compared the three options for {day} and I think {place} is the better one, because the last bus leaves late and {food} is two minutes away",
    "small correction about {show}: the ending makes more sense if you remember the letter from the first scene, and I am happy to explain it over {food}",
    "so I went to {place} to look for {thing}, did not find it, but I met the owner and we now have a table for {day} at {time}",
  ],
  Priya: ["still awake, thinking about {food}", "the city is so quiet at this hour 🌙", "night shift crew, anyone here? 🌙", "finished {show} in one go, no regrets"],
  Inès: ["look at this light at {place} 📸", "found the photos from {day} 📸", "sending the pictures of {food}"],
  Tom: ["sorry, just catching up", "I'm in for {day}", "good to see you all at {place}"],
};
const JOKES = [
  { from: 60, to: 230, text: ["the lasagna incident", "never forget the lasagna incident", "this is the lasagna incident all over again"] },
  { from: 250, to: 520, text: ["captain blue kayak", "all hail captain blue kayak", "captain blue kayak strikes again"] },
  { from: 480, to: 725, text: ["trumpet neighbour encore", "trumpet neighbour encore tonight", "we demand a trumpet neighbour encore"] },
];
const LAUGHS = ["hahahaha", "hahahahahaha", "loool", "mdrrrr", "mdr", "noooo", "yessss", "hahaha"];

export function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function buildDemo() {
  const rnd = mulberry32(SEED);
  const pick = (list) => list[Math.floor(rnd() * list.length)];
  const weighted = (weights) => {
    let x = rnd() * weights.reduce((s, [, w]) => s + w, 0);
    for (const [value, w] of weights) {
      x -= w;
      if (x < 0) return value;
    }
    return weights[weights.length - 1][0];
  };
  const fill = (text) => text.replace(/\{(\w+)\}/g, (_, slot) => pick(SLOTS[slot]));

  // Share the 4,000 messages over the days, with busier weekends and some quiet days.
  const weight = Array.from({ length: DAYS }, (_, d) => {
    const weekday = new Date(START + d * 86_400_000).getUTCDay();
    return (rnd() < 0.18 ? 0.1 : 0.4 + rnd()) * (weekday === 0 || weekday >= 5 ? 1.6 : 1);
  });
  const sum = weight.reduce((a, b) => a + b, 0);
  let carry = 0;
  const quota = weight.map((w) => {
    carry += (w / sum) * TOTAL;
    const n = Math.floor(carry + 1e-9);
    carry -= n;
    return n;
  });
  quota[DAYS - 1] += TOTAL - quota.reduce((a, b) => a + b, 0);

  // Maya and Léo answer each other a lot at first, and less every quarter. Maya and Priya stay steady.
  const affinity = (a, b, day) => {
    const pair = [a, b].sort().join("+");
    if (pair === "Léo+Maya") return 5 * 0.62 ** Math.floor(day / 91.25);
    if (pair === "Maya+Priya") return 1.6;
    if (pair === "Inès+Léo") return 2.2;
    if (pair === "Priya+Sam") return 1.8;
    return 1;
  };
  const say = (name, day) => {
    if (rnd() < PEOPLE[name].media) return "\u200eimage omitted";
    const joke = JOKES.find((j) => day >= j.from && day <= j.to);
    const x = rnd();
    if (joke && x < 0.035) return pick(joke.text);
    if (x < 0.1) return pick(LAUGHS);
    if (x < 0.22) return pick(SHORT);
    if (x < 0.5 || (name === "Tom" && x < 0.7)) return fill(pick(VOICE[name]));
    return fill(pick(COMMON));
  };

  const messages = [];
  let last = START - 86_400_000;
  for (let day = 0; day < DAYS; day++) {
    let left = quota[day];
    let floor = Math.max(START + day * 86_400_000, last + MINUTE);
    while (left > 0) {
      let name = weighted(NAMES.map((n) => [n, PEOPLE[n].start]));
      const hour = pick(PEOPLE[name].hours);
      let t = START + day * 86_400_000 + hour * 3_600_000 + Math.floor(rnd() * 50 * MINUTE);
      if (t < floor) t = floor + Math.floor(rnd() * 20 * MINUTE);
      const length = Math.min(left, 2 + Math.floor(-Math.log(1 - rnd()) * 6));
      for (let i = 0; i < length; i++) {
        messages.push({ t, name, text: say(name, day) });
        const previous = name;
        if (rnd() > 0.16) {
          const h = new Date(t).getUTCHours();
          name = weighted(
            NAMES.filter((n) => n !== previous).map((n) => [
              n,
              PEOPLE[n].talk * affinity(previous, n, day) * (n === "Priya" && (h < 5 || h >= 22) ? 3 : 1),
            ]),
          );
        }
        t += 8_000 + Math.floor(-Math.log(1 - rnd()) * 100_000);
      }
      left -= length;
      last = t;
      floor = t + MINUTE;
    }
  }

  const two = (n) => String(n).padStart(2, "0");
  const stamp = (t) => {
    const d = new Date(t);
    const date = `${two(d.getUTCDate())}/${two(d.getUTCMonth() + 1)}/${d.getUTCFullYear()}`;
    return `[${date}, ${two(d.getUTCHours())}:${two(d.getUTCMinutes())}:${two(d.getUTCSeconds())}]`;
  };
  const head = [
    `${stamp(START)} Sunday Lasagna Club: \u200eMessages and calls are end-to-end encrypted. No one outside of this chat, not even WhatsApp, can read or listen to them.`,
    `${stamp(START)} Sunday Lasagna Club: \u200eMaya created this group`,
  ];
  return `${[...head, ...messages.map((m) => `${stamp(m.t)} ${m.name}: ${m.text}`)].join("\n")}\n`;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const out = fileURLToPath(new URL("../site/public/samples/demo-chat.txt", import.meta.url));
  const text = buildDemo();
  writeFileSync(out, text);
  process.stdout.write(`wrote ${out}: ${text.length} characters\n`);
}
