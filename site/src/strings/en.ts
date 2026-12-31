export const en = {
  skip: "Skip to content",
  navLabel: "Main",
  source: "Source code",
  tagline: "The shape of your group, never its messages.",
  intro:
    "Drop a WhatsApp or Telegram export. Groupchat Autopsy works out who starts the threads, who holds everyone together and which jokes refuse to die. The report stays locked until enough of the group says yes.",
  dropTitle: "Drop your chat export",
  dropHint:
    "WhatsApp (.txt or .zip) or Telegram Desktop (.json), up to 200 MB. It is read on this device and never uploaded.",
  choose: "Choose a file",
  tryDemo: "Try the demo chat",
  howExport: "How do I export a chat?",
  exportWhatsApp: "WhatsApp: open the group, tap its name, choose Export chat, then Without media.",
  exportTelegram:
    "Telegram Desktop: open the group, press ⋮, choose Export chat history, untick media and pick the JSON format.",
  reading: (percent: number) => `Reading the chat: ${percent}%`,
  chatFound: (messages: string, members: number, from: string, to: string) =>
    `${messages} messages from ${members} people, ${from} to ${to}.`,
  errors: {
    "too-big":
      "This export is larger than 200 MB. Export the chat again without media, or pick a shorter period.",
    "unknown-format":
      "This doesn't look like a WhatsApp or Telegram export. Use the .txt or .zip from WhatsApp, or result.json from Telegram Desktop.",
    empty: "This export has no messages in it.",
    "bad-zip": "This zip file is damaged. Export the chat again and drop the new file.",
    internal:
      "Something broke while reading the chat. Reload the page and try again. A very large chat may need a computer with more memory.",
  },
  alias: (letter: string) => `Member ${letter}`,
  roomErrors: {
    gone: "This room no longer exists. It was deleted, or its 7 days are over.",
    limit: "This network has reached today's limit of 20 new rooms or 2,000 answers. Try again tomorrow.",
    mismatch:
      "Your export doesn't match this group. Open the export of the same group chat, with as much of its history as you have.",
    rejected: "The server refused the request. Reload the page and try again.",
    offline: "The server can't be reached. Check your connection and try again.",
  },
  setupTitle: "Now the group decides",
  setupText:
    "Nothing is worked out until enough people say yes. Create a room, then share its link in the group.",
  whoAreYou: "Which one is you?",
  neverWrote: "I never wrote in this chat",
  yesNeeded: "How many people must say yes?",
  ofMembers: (n: number, all: number) => `${n} of ${all}`,
  youCount: "Your own yes counts.",
  onlyTop: (n: number) =>
    `This is a very large group. The ${n} most active people are invited and everyone else is left out.`,
  tooFew: "A group needs at least two people who wrote something.",
  tooShort: "This chat has too few messages to tell its members from strangers.",
  replacesRoom: "Creating a new room deletes the one you have open, together with its answers.",
  createRoom: "Create the invite link",
  creating: "Creating the room…",
  otherFile: "Use another file",
  roomLocked: "Locked until the group agrees",
  roomLockedText:
    "Share this link in the group chat. The report opens here as soon as enough people say yes.",
  yesSoFar: (yes: number, needed: number) => `${yes} of ${needed} people have said yes`,
  saidNo: "Everyone has answered, and too few said yes. The report stays locked. You can delete the room.",
  inviteLabel: "Invite link",
  copy: "Copy the link",
  copied: "Copied",
  share: "Share",
  shareText:
    "I want to look at the shape of our group chat. It stays locked unless enough of us agree. Your answer:",
  checkNow: "Check for answers",
  linkNote: "The link contains the names of the group's members. Share it only in the group.",
  leaveOutTitle: "Someone told you no in another way?",
  leaveOutText: "Tick their name. None of their messages will be counted.",
  unlocked:
    "Enough people said yes, so the room is unlocked. If an answer changes, the report changes with it.",
  deleteRoom: "Delete the room now",
  roomDeleted: "The room is deleted",
  roomDeletedText:
    "The answers are gone from the server, and the copy of the export is gone from this browser.",
  reportStays: "The report below stays open until you close this tab.",
  noRoom: "There is no open room in this browser",
  noRoomText: "Rooms live for 7 days, in the browser that created them.",
  dropAgain: "Drop the same export again",
  dropAgainText:
    "The tab was closed, so the key to the stored copy is gone. The room and its answers are still there.",
  otherChat: "This is a different chat. Drop the export this room was made with.",
  returnToRoom: "You have an open room. Go back to it",
  analyzing: "Working out the shape of the group…",
  nobodyLeft: "Too few people are left to describe a group.",
  joinTitle: "Your group wants to see its shape",
  joinText:
    "Someone in your group would like to run Groupchat Autopsy on your chat: who starts threads, who answers whom, the running jokes. It stays locked unless enough of you agree. You decide what happens with your part.",
  joinName: "Who are you in this chat?",
  joinPick: "Pick your name",
  joinChoice: "Your answer",
  choiceIn: "Yes, count me in",
  choiceInText: "Your messages are counted and your name is shown.",
  choiceAnon: "Yes, but hide my name",
  choiceAnonText:
    "Your messages are counted and you appear as “Member A”. In a small group, people may still guess.",
  choiceOut: "No, leave me out",
  choiceOutText: "None of your messages are counted.",
  joinSilence: "If you don't answer, your name is hidden and nothing is said about you in particular.",
  joinExport: "Your own export of this chat",
  joinExportText:
    "It shows that you are in the group: holding the link is not enough. It is read on this device and never uploaded. Only 128 scrambled numbers are sent. Your copy of your own messages is also compared with the uploader's, here on your device.",
  joinExportReady: (messages: string) => `${messages} messages read on this device.`,
  joinNeedExport: "Open your own export of the chat to continue.",
  joinSend: "Send my answer",
  joinDone: "Your answer is in",
  joinDoneText: "You can change it with the same link until the room is closed.",
  joinChange: "Change my answer",
  joinBroken: "This invite link is incomplete",
  joinBrokenText: "Ask for the link again, and open all of it, including everything after the # sign.",
  joinNeedChoice: "Pick one of the three answers.",
  joinNeedName: "Pick your name to continue.",
  seal: {
    strict: "Only count a yes that was also said in the chat",
    strictHint:
      "Each person then posts a short code in the group. It stops anyone from answering under someone else's name.",
    say: "Make sure nobody answers for you",
    sayNeeded: "One more step: say it in the chat",
    sayText:
      "Post this message in the group. Only you can send messages as you, so it shows that the answer is yours. Anyone with the link can work out what it says.",
    message: "Message for the group",
    copy: "Copy the message",
    title: "Check the answers against the chat",
    text: "Did people post their code in the group? Export the chat again and open it here. Each code is matched with the person who sent it.",
    strictText:
      "In this room a yes only counts once its code was posted in the group. Export the chat again and open it here. A no counts either way.",
    newer: "A newer export of the same chat",
    reading: "Looking for codes…",
    found: (n: number) => (n === 1 ? "1 person said it in the chat." : `${n} people said it in the chat.`),
    confirmed: (when: string) => `said it in the chat (${when})`,
    unconfirmed: "answered, but not in the chat",
    conflict: (when: string) =>
      `gave two different answers, one of them in the chat (${when}). The more private one counts.`,
    caution:
      "Check that you see these messages in the chat too. In a WhatsApp export from Android, one long message can be typed to look like several.",
  },
  witness: {
    same: (since: string) =>
      `The uploader's copy matches yours: since ${since}, nothing was added under your name.`,
    differs: (n: number, since: string) =>
      n === 1
        ? `Careful: since ${since}, the uploader's copy has 1 message under your name that yours doesn't have. Unless you deleted it from your phone, ask about it before you say yes.`
        : `Careful: since ${since}, the uploader's copy has ${n} messages under your name that yours doesn't have. Unless you deleted them from your phone, ask about them before you say yes.`,
    missing: (n: number) =>
      n === 1
        ? "1 message of yours is only in your copy. It may be new, or deleted by the uploader."
        : `${n} messages of yours are only in your copy. They may be new, or deleted by the uploader.`,
    unclear:
      "Your copy of your own messages and the uploader's copy differ too much to compare them one by one.",
    short: "Your export starts too late to compare your messages with the uploader's copy.",
    stranger: (name: string) => `Your export has no text messages by ${name}. Did you pick the right name?`,
    earlier: "Before that date, the two copies differ too much to compare them.",
  },
  weekdays: ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"],
  weekdaysShort: ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"],
  sourceNote: (messages: string, from: string, to: string) =>
    `Source: ${messages} messages in this export, ${from} to ${to}.`,
  demoTitle: "Six invented people, two years of messages",
  demoSource: "Source: the synthetic demo chat, 4,000 messages. None of these people exist.",
  solar: {
    fading: "The dashed line is a bond of yours that is fading. Only you see it.",
    describe: (n: number) => `The group as a solar system with ${n} planets, one per person`,
    wholeChat: "Whole chat",
    time: "Moment in time",
    play: "Play the timelapse",
    stop: "Stop the timelapse",
    pause: "Pause the orbits",
    members: "People",
    messages: (n: string) => `${n} messages`,
    member: (n: string, share: string, hour: number) =>
      `${n} messages (${share}%), most active around ${hour}:00 overall`,
    caption:
      "Size is the share of messages. Orbits closer to the centre mean more central in the replies. Lines are replies between two people.",
  },
  cards: {
    overview: "The shape of the group",
    messages: "messages",
    people: "people",
    threads: "threads",
    jokes: "Jokes that refuse to die",
    times: (n: string) => `${n} times`,
    burst: (x: string) => `${x}× the usual rate at its peak`,
    laugh: (word: string, n: string) => `Longest laugh: “${word}”. Stretched ${n} times.`,
    nightTitle: "The night shift",
    night: (percent: string) => `${percent}% of messages were sent between midnight and 5.`,
    peak: (weekday: string, hour: number) => `The busiest hour is ${weekday} at ${hour}:00.`,
    hourAxis: "hour of the day",
    scale: (max: string) => `darkest = ${max} messages`,
  },
  roles: {
    spark: {
      name: "The Spark",
      why: "Most threads started per message.",
      line: (v: string) => `${v}% of messages from here start a new thread.`,
    },
    glue: {
      name: "The Glue",
      why: "Most central in the reply map.",
      line: (_: string) => "At the very centre of who answers whom.",
    },
    owl: {
      name: "The Night Owl",
      why: "Largest share of messages at night.",
      line: (v: string) => `${v}% of messages sent between midnight and 5.`,
    },
    archivist: {
      name: "The Archivist",
      why: "Largest share of media.",
      line: (v: string) => `${v}% of messages are photos, videos or files.`,
    },
    closer: {
      name: "The Closer",
      why: "Most last messages before a silence.",
      line: (v: string) => `Had the last word in ${v} threads.`,
    },
    ghost: {
      name: "The Ghost",
      why: "Under 2% of the messages, yet present on busy days.",
      line: (v: string) => `Appeared ${v} times, and was there on the busy days.`,
    },
    hype: {
      name: "The Hype Machine",
      why: "Most emoji and exclamation marks per message.",
      line: (v: string) => `${v} emoji and exclamation marks per message.`,
    },
    essayist: {
      name: "The Essayist",
      why: "Most words per message.",
      line: (v: string) => `${v} words per message on average.`,
    },
  },
  reunion: {
    title: "Drift radar",
    private:
      "Only you see this. It covers your own bonds, never those between other people, and it is not on any card.",
    used: (name: string, minutes: string) =>
      `You and ${name} used to answer each other within about ${minutes} min.`,
    counts: (a: string, before: string, b: string, after: string) =>
      `${a}: ${before} answers. ${b}: ${after}.`,
    since: (months: string) => `It's been ${months} months since the last one.`,
    chart: (name: string) => `Strength of the bond between you and ${name}, per quarter`,
    axis: "answers per message, by quarter",
    nudge: "A nudge, if you feel like it",
    template: (name: string) => `Hey ${name}, I was just thinking about you. How have you been? Coffee soon?`,
    copy: "Copy the message",
    never: "Nothing is sent for you.",
    method:
      "A bond is listed when its answers, relative to how much you both write, fall over at least four quarters (Mann–Kendall test, p < 0.05). It can be wrong: people also talk elsewhere.",
  },
  report: {
    title: (n: number) => `The shape of ${n} people`,
    findings: "Findings",
    shielded: "Not described: this person never answered, or would be easy to recognise.",
    cards: "Cards to share",
    cardsText: "Made on this device. Each one is a 1080 × 1350 image.",
    save: "Save as PNG",
    numbers: "The numbers",
    volume: "Messages per person",
    member: "Person",
    messagesAxis: "Messages",
    replies: "Who answers whom",
    pair: "Pair",
    answers: "Answers",
    minutes: "Median minutes",
    repliesNote: "An answer is a message within 10 minutes of someone else's, or an explicit reply.",
  },
  language: "Français",
  privacyLink: "Privacy",
  how: {
    title: "How it works",
    steps: [
      [
        "You drop the export",
        "It is read in your browser. Until the group agrees, you only see who is in the chat and how long it is.",
      ],
      [
        "You share one link",
        "Each member opens their own export to show they are in the chat, then answers yes, yes without my name, or no. No accounts.",
      ],
      [
        "Enough people say yes",
        "You choose how many, 60% unless you change it. Below that number the report stays locked.",
      ],
      [
        "The report opens",
        "People who said no are left out of every statistic. People who asked for it, or never answered, appear as “Member A”. Nothing personal is said about those who never answered.",
      ],
    ] as [string, string][],
  },
  limits: {
    title: "Honest limits",
    items: [
      "The lock is a promise this page keeps. Whoever holds the export already has the messages and could use another tool.",
      "The proof shows that someone has the chat, not which member they are. Without the code said in the chat, a member could answer under another member's name.",
      "Someone who joined late may hold too little of the history to pass. About half of it has to match. The creator can still leave them out by hand.",
      "In a WhatsApp export from Android, a long message can be typed to look like someone else's code. The people in the chat would see it, so check there. iPhone and Telegram exports show the difference.",
      "The comparison of your messages catches an edited export file. It can't catch an uploader who runs a changed copy of this site.",
      "In a small group, people may guess who “Member A” is.",
      "A quiet member may read everything. Exports hold no read receipts, so the report never claims to know.",
      "An answer means a message within 10 minutes of someone else's. Two conversations at once can be mixed up.",
      "The jokes card shows phrases of two to four words from the chat. Look at it before you share it.",
      "Roles are formulas, not judgements. They describe one export, not a friendship.",
    ],
  },
  prior: {
    title: "What it builds on",
    novelty:
      "In our searches (last repeated in December 2026) we found no tool that checks membership by sketching the shared message history, or that lets members compare their own messages with the uploader's copy, which is an observation, not proof that none exists.",
    items: [
      [
        "Chat statistics apps, of which there are many, such as ",
        "WhatsAnalyze",
        "https://www.whatsanalyze.com",
        ".",
      ],
      [
        "Open-source chat analysers, such as ",
        "Chatistics",
        "https://github.com/MasterScrat/Chatistics",
        ".",
      ],
      [
        "Cryptographic proofs of group membership: ",
        "the Signal Private Group System",
        "https://eprint.iacr.org/2019/1416",
        " (2019).",
      ],
      [
        "Patents on the same subject, such as ",
        "US 12437052",
        "https://patents.google.com/patent/US12437052B2/en",
        ", proving membership using cryptographic identities.",
      ],
      [
        "Admission by reputation in secure messengers: ",
        "Practical Semi-Open Chat Groups",
        "https://petsymposium.org/popets/2026/popets-2026-0080.php",
        " (2026).",
      ],
      [
        "The drift radar builds on research into tie strength in social networks, such as ",
        "Gilbert and Karahalios",
        "https://doi.org/10.1145/1518701.1518736",
        " (2009).",
      ],
      ["Its trend test comes from ", "Mann", "https://doi.org/10.2307/1907187", " (1945) and Kendall."],
      [
        "Saying a code in the chat follows ",
        "Keybase's proofs",
        "https://keybase.io/blog/keybase-proofs-for-mastodon-and-everyone",
        ", which tie an identity to an account by posting from it.",
      ],
      [
        "Comparing two copies of a chat uses set reconciliation, as in ",
        "What's the Difference?",
        "https://doi.org/10.1145/2018436.2018462",
        " by Eppstein, Goodrich, Uyeda and Varghese (2011).",
      ],
    ] as [string, string, string, string][],
  },
  privacy: {
    title: "What is stored, and what never is",
    intro:
      "Short version: messages and names never reach the server. It only learns that some anonymous codes said yes or no.",
    sections: [
      [
        "Never sent to the server",
        [
          "The export, or any message in it.",
          "The names of the members. They are in the invite link, after the # sign, and browsers don't send that part.",
          "The salt that would allow someone to check a guessed name against a code. It is in the same part of the link.",
          "The report and the cards. Both are made on your device.",
        ],
      ],
      [
        "Stored on the server for a room",
        [
          "One code per member: a SHA-256 hash of the salt and the name.",
          "The answer given for each code: in, out or anonymous.",
          "128 numbers that sketch the chat's history, scrambled with the salt. New answers are compared with them, and the server never gives them out.",
          "A sketch of each member's messages, scrambled with the salt, for the 256 members who wrote most. It looks random to the server, and lets members check the uploader's copy.",
          "How many people must say yes, how many members there are, and when the room ends.",
          "A hash of the key that lets the creator delete the room.",
        ],
      ],
      [
        "How long",
        [
          "The creator can delete a room at any time. Everything about it is erased at once.",
          "After 7 days a room can no longer be opened. Its data is erased the next time anyone creates a room.",
          "To limit abuse, the server counts how many rooms a network address opens and how many answers it sends per day, under a hash that changes daily. Counts from past days are erased the next time anyone creates a room.",
        ],
      ],
      [
        "Kept in the creator's browser",
        [
          "An encrypted copy of the export, so a reload doesn't lose it. Its key is gone once the tab is closed.",
          "The room's link, its delete key and the members' names, until the room is deleted or 7 days have passed.",
          "The language you picked.",
        ],
      ],
      [
        "Good to know",
        [
          "Anyone with the invite link can read the members' names. Share it only in the group.",
          "Codes can be checked by someone who has the link, so a member could see how a particular person answered.",
          "The site runs on Cloudflare, which handles the technical data of every visit, such as network addresses.",
          "There are no cookies, no accounts, no analytics and no third-party scripts.",
        ],
      ],
    ] as [string, string[]][],
  },
  footer: "MIT licensed. Your export stays on your device.",
  notFound: "There is no page here.",
  home: "Back to the start",
};
