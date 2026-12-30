# Groupchat Autopsy

**The shape of your group, never its messages.**

Drop a WhatsApp or Telegram export and see who starts the threads, who holds everyone together and which jokes refuse to die. The export never leaves your device, and the report stays locked until enough of the group says yes.

**[Try it live](https://groupchat-autopsy.shantpaulchanditala.workers.dev)**. The demo chat needs no export of your own.

![Ten report cards for a demo chat, with roles such as The Spark and The Night Owl. One person appears as Member A.](docs/cards.png)

![The demo group drawn as planets, linked by who answers whom.](docs/orbits.png)

Everyone in these pictures is invented.

## How it works

1. **You drop the export.** A web worker reads it in your browser. Until the group agrees, you only see who is in the chat and how long it is.
2. **You share one link.** Each member opens their own export to show they are in the chat, then answers yes, yes without my name, or no. There are no accounts.
3. **Enough people say yes.** You choose how many; the default is 60%. Below that number the report stays locked.
4. **The report opens.** People who said no are left out of every statistic. People who asked for it, or never answered, appear as "Member A". Nothing personal is said about those who never answered.

You get up to eleven cards to save as PNG, the group as a small solar system with a timelapse, and tables with the numbers behind them. The site speaks English and French.

It reads WhatsApp exports (`.txt` or `.zip`, from iOS and Android) and Telegram Desktop exports (`.json`), up to 200 MB.

### Proof of shared history

An invite link can be forwarded to anyone, so holding it is not enough to vote. Each browser reduces its own export to 128 numbers (a MinHash signature), scrambled with a salt that the server never sees. The server accepts an answer only if at least half of those numbers match the uploader's.

Measured on synthetic chats of 600 messages ([results/proof.json](results/proof.json)):

| Compared exports | Pairs | Matching numbers |
|---|---|---|
| Same chat, each copy missing its own random 10% of messages | 180 | 0.6875 at worst, 0.8229 on average |
| Different chats | 1,770 | 0.0156 at most |

In our searches, last repeated in December 2026, we found no tool that checks membership this way, or that lets members compare their own messages with the uploader's copy. That is a hypothesis, not proof that none exists.

### Seals: say it in the chat

The proof shows that someone has the chat, not which member they are. The chat itself knows: only Sam's account can post as Sam. After answering, each member gets a short code to post in the group. The uploader opens a newer export, and the site matches every code with the person who sent it.

- A code sent by anyone but its owner means nothing, and neither does a code from another room.
- When the answer on the site and the code in the chat disagree, the more private one counts. So nobody can expose a member who has spoken.
- In a strict room, a yes without its code doesn't count. A no always does.

### Cross-examination: is that really what I wrote?

Whoever uploads the export could have edited it. So the uploader's browser also reduces each member's messages to a sketch of 2,312 bytes, for the 256 people who wrote most. A member's browser makes the same sketch from their own export and combines the two. Everything both copies hold cancels out, and what is left counts the messages that only one side has. The member is warned before they answer.

The sketch is an invertible Bloom lookup table without counters. To the server it looks like random numbers: it shows neither the text, nor how much someone wrote, nor when.

Measured on 60 synthetic chats of 600 messages per row ([results/witness.json](results/witness.json)):

| Messages forged under one name | Both have the same history | The member's copy lost 1% |
|---|---|---|
| None | 60 match | 15 match, 45 warned about their own lost messages |
| 1, 5 or 20 | 60 of 60 warned, with the exact number | 60 of 60 warned, with the exact number |
| 100 | 60 of 60 told that the copies differ too much | 60 of 60 told that the copies differ too much |

So a warning is a reason to ask, not proof of forgery: a member who deleted messages from their own phone is warned too.

### Drift radar

The uploader, and nobody else, also sees which of their own bonds are fading: answers falling, relative to how much both people write, over at least four quarters. The radar shows a message you could copy. It never sends anything, and it never covers bonds between other people or anyone who is hidden.

Measured on 400 synthetic groups per row ([results/drift.json](results/drift.json)):

| What happens to the bond | Listed as fading |
|---|---|
| Answers become 35% less likely every quarter | 100% |
| Answers become 20% less likely every quarter | 96.5% |
| Nothing changes (false alarms) | 3% |

### Large exports

A synthetic export of 195 MB and 3,160,000 messages took 14.9 s to read, 13.2 s to sign, 11.3 s to sketch and 35.4 s to analyse, with a memory peak of 2,907 MB ([results/speed.json](results/speed.json)). That was one run in Node on a laptop with an Intel i7-11850H. A phone will be slower and may run out of memory on a file that large.

## Honest limits

- The lock is a promise this page keeps. Whoever holds the export already has the messages and could use another tool.
- The proof shows that someone has the chat, not which member they are. Without its code in the chat, an answer could come from another member.
- In a WhatsApp export from Android, one long message can be typed to look like several, and so like someone else's code. The people in the chat would see it, so check there. Telegram exports don't have this weakness. In iPhone exports the site tells typed lines apart by their line ends, which has only been tested on synthetic files.
- Cross-examination catches an edited export file. It can't catch an uploader who runs a changed copy of this site.
- Someone who joined late may hold too little of the history to pass, because about half of it has to match. The uploader can still leave them out by hand.
- In a small group, people may guess who "Member A" is.
- Exports hold no read receipts, so the report never claims to know who reads in silence.
- An answer means a message within 10 minutes of someone else's, or an explicit reply. Two conversations at once can be mixed up.
- The jokes card shows phrases of two to four words from the chat. Look at it before you share it.
- In groups of more than 1,500 people, only the 1,500 who write most are invited. The others are left out.
- The accuracy figures above come from synthetic chats. No real conversation was used.

## Privacy

The server never receives messages, names or the salt. Names and salt travel in the part of the invite link after `#`, which browsers don't send. So anyone who has the link can read the members' names: share it only in the group.

For each room the server stores one salted hash per member, their answer, the uploader's 128 numbers, the sketches, the threshold, the end date and a hash of the delete key. The uploader can delete a room at any time. After 7 days it can no longer be opened, and its data is erased the next time anyone creates a room. There are no cookies, analytics or third-party scripts.

The [privacy page](https://groupchat-autopsy.shantpaulchanditala.workers.dev/privacy) has the full list. To report a vulnerability, see [SECURITY.md](SECURITY.md).

## Run it yourself

You need Node 22 or newer.

```sh
git clone https://github.com/sharkkyyy10/groupchat-autopsy
cd groupchat-autopsy
bash scripts/setup.sh
cd site && npm run dev
```

To deploy to your own Cloudflare account, set `CLOUDFLARE_API_TOKEN` (Workers Scripts: Edit and D1: Edit) and `CLOUDFLARE_ACCOUNT_ID`, then run `bash scripts/deploy.sh`. It creates the database and applies the schema.

## Development

| Command | What it does |
|---|---|
| `bash scripts/check.sh` | Lint, types, unit tests, build, browser tests and a deploy dry run. Run it before every commit. |
| `npm run results` (in `site/`) | Recomputes `proof.json`, `witness.json` and `drift.json` in `results/`. A test fails if they are out of date. |
| `npm run bench` (in `site/`) | Times a 195 MB export and rewrites `results/speed.json`. Needs about 3 GB of memory. |

Parsers are in `site/src/parse`, statistics in `site/src/stats`, consent and the proof in `site/src/consent`, and the server is one file, `worker/index.js`. The design is in [docs/BUILD_PLAN.md](docs/BUILD_PLAN.md). See also [CONTRIBUTING.md](CONTRIBUTING.md).

## What it builds on

- Chat statistics tools, such as [WhatsAnalyze](https://www.whatsanalyze.com) and [Chatistics](https://github.com/MasterScrat/Chatistics).
- Proofs of group membership: the [Signal Private Group System](https://eprint.iacr.org/2019/1416) (2019), patents such as [US 12437052](https://patents.google.com/patent/US12437052B2/en), and [Practical Semi-Open Chat Groups](https://petsymposium.org/popets/2026/popets-2026-0080.php) (2026).
- Set reconciliation: [What's the Difference?](https://doi.org/10.1145/2018436.2018462) by Eppstein, Goodrich, Uyeda and Varghese (2011).
- [Keybase's proofs](https://keybase.io/blog/keybase-proofs-for-mastodon-and-everyone), which tie an identity to an account by posting from it.
- MinHash, from Broder's [work on the resemblance of documents](https://doi.org/10.1109/SEQUEN.1997.666900) (1997).
- Research on tie strength, such as [Gilbert and Karahalios](https://doi.org/10.1145/1518701.1518736) (2009), and the trend test by [Mann](https://doi.org/10.2307/1907187) (1945) and Kendall.

## License

[MIT](LICENSE)
