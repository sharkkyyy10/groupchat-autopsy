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
  footer: "MIT licensed. Your export stays on your device.",
  notFound: "There is no page here.",
  home: "Back to the start",
};
