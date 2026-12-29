/** What an insight is about. Triggers starting with "tease" are playful; everything else is a compliment. */
export type Trigger =
  | "presence"
  | "starter"
  | "magnet"
  | "fastest"
  | "duo"
  | "glue"
  | "streak"
  | "emoji"
  | "essay"
  | "concise"
  | "media"
  | "voice"
  | "week"
  | "early"
  | "closer"
  | "weekend"
  | "everyone"
  | "answered"
  | "teaseOwl"
  | "teaseEssay"
  | "teaseHype"
  | "teaseStretch"
  | "teaseQuiet"
  | "teaseVoice";

/** [English, French] pairs. Slots in braces are filled from the statistics. French avoids gendered forms. */
export const PHRASES: Record<Trigger, [string, string][]> = {
  presence: [
    [
      "{name} added {n} messages to this group's story.",
      "{name} a écrit {n} messages de l'histoire de ce groupe.",
    ],
    [
      "Without {name}, this chat would be {n} messages poorer.",
      "Sans {name}, il manquerait {n} messages à cette conversation.",
    ],
    [
      "{n} times, {name} took a moment to write to this group.",
      "{n} fois, {name} a pris le temps d'écrire à ce groupe.",
    ],
    [
      "{name} is part of the shape of this group: {n} messages' worth.",
      "{name} fait partie de la forme de ce groupe : {n} messages en témoignent.",
    ],
    ["Count {name} in: {n} messages say so.", "On peut compter sur {name} : {n} messages le montrent."],
  ],
  starter: [
    [
      "{name} starts more threads than anyone: {n} so far.",
      "{name} lance plus de discussions que tout le monde : {n} à ce jour.",
    ],
    [
      "When the chat goes silent, {name} is the one who wakes it up. {n} times and counting.",
      "Quand le silence s'installe, c'est {name} qui relance. {n} fois déjà.",
    ],
    [
      "{n} threads began with {name}. Nobody has lit more sparks.",
      "{n} discussions ont commencé avec {name}. Personne n'a allumé plus d'étincelles.",
    ],
    [
      "First to speak after a long silence: {name}, {n} times.",
      "La première voix après un long silence : {name}, {n} fois.",
    ],
    [
      "{name} opened {n} threads. The group would be much quieter otherwise.",
      "{name} a ouvert {n} discussions. Le groupe serait bien plus calme sans cela.",
    ],
  ],
  magnet: [
    [
      "When {name} starts a thread, others add {n} messages on average, the best in the group.",
      "Quand {name} lance une discussion, les autres y ajoutent {n} messages en moyenne, le record du groupe.",
    ],
    [
      "{name}'s threads draw the biggest crowds: {n} messages from others on average.",
      "Les discussions que lance {name} attirent le plus de monde : {n} messages des autres en moyenne.",
    ],
    [
      "People show up for {name}: {n} messages from others per thread started.",
      "On répond présent pour {name} : {n} messages des autres par discussion lancée.",
    ],
    [
      "{name} knows what gets this group talking: {n} messages from others each time.",
      "{name} sait ce qui fait parler ce groupe : {n} messages des autres à chaque fois.",
    ],
    [
      "A thread by {name} is a good thread: {n} messages from others on average.",
      "Une discussion signée {name} marche toujours : {n} messages des autres en moyenne.",
    ],
  ],
  fastest: [
    [
      "{name} answers {other} in a median {mins} minutes, faster than anyone else in the group.",
      "{name} répond à {other} en {mins} minutes (médiane), plus vite que tout le monde dans le groupe.",
    ],
    [
      "Fastest answer in the group: {name} to {other}, {mins} minutes at the median.",
      "Réponse la plus rapide du groupe : {name} à {other}, {mins} minutes en médiane.",
    ],
    [
      "{other} never waits long for {name}: {mins} minutes at the median, the group's record.",
      "{other} n'attend jamais longtemps {name} : {mins} minutes en médiane, le record du groupe.",
    ],
    [
      "{mins} minutes: that is all {name} usually needs to answer {other}. Nobody is quicker.",
      "{mins} minutes : c'est tout ce qu'il faut d'habitude à {name} pour répondre à {other}. Personne ne fait mieux.",
    ],
    [
      "If {other} writes, {name} is there in {mins} minutes at the median. That is the quickest pair here.",
      "Si {other} écrit, {name} est là en {mins} minutes (médiane). C'est le duo le plus rapide ici.",
    ],
  ],
  duo: [
    [
      "{name} and {other} answered each other {n} times, more than any other pair.",
      "{name} et {other} se sont répondu {n} fois, plus que tout autre duo.",
    ],
    [
      "The strongest line in this group runs between {name} and {other}: {n} answers.",
      "Le lien le plus fort de ce groupe relie {name} et {other} : {n} réponses.",
    ],
    [
      "{n} answers back and forth: {name} and {other} are the busiest duo here.",
      "{n} réponses échangées : {name} et {other} forment le duo le plus actif ici.",
    ],
    [
      "{name} plus {other} equals {n} answers. No pair talks more.",
      "{name} plus {other}, cela fait {n} réponses. Aucun duo n'échange davantage.",
    ],
    [
      "Look for {name} and you will find {other}: {n} answers between them, the group's record.",
      "Cherchez {name} et vous trouverez {other}  : {n} réponses échangées, le record du groupe.",
    ],
  ],
  glue: [
    [
      "{name} is closest to the centre of the reply map: the group holds together through {name}.",
      "{name} est au plus près du centre des échanges : le groupe tient ensemble grâce à {name}.",
    ],
    [
      "Most conversations here pass near {name}, the best connected member.",
      "La plupart des échanges passent près de {name}, au cœur du groupe.",
    ],
    [
      "Draw this group as a map and {name} is the main crossroads.",
      "Dessinez ce groupe comme une carte : {name} en est le carrefour principal.",
    ],
    [
      "{name} links people who would otherwise talk less. Highest centrality in the group.",
      "{name} relie des gens qui se parleraient moins sans cela. La plus forte centralité du groupe.",
    ],
    [
      "Glue is invisible until you measure it. Here it is called {name}.",
      "La colle est invisible tant qu'on ne la mesure pas. Ici, elle s'appelle {name}.",
    ],
  ],
  streak: [
    [
      "{name} wrote {n} days in a row, the longest streak in the group.",
      "{name} a écrit {n} jours de suite, la plus longue série du groupe.",
    ],
    [
      "{n} days without missing one: {name} holds the group's streak record.",
      "{n} jours sans en manquer un : {name} détient le record de régularité du groupe.",
    ],
    [
      "The longest daily run belongs to {name}: {n} days.",
      "La plus longue série quotidienne revient à {name} : {n} jours.",
    ],
    [
      "Nobody has shown up more days in a row than {name}: {n}.",
      "Personne n'a été là plus de jours d'affilée : {name}, {n} jours.",
    ],
    [
      "{name} once kept the chat company for {n} days in a row.",
      "{name} a déjà tenu compagnie au groupe pendant {n} jours d'affilée.",
    ],
  ],
  emoji: [
    ["{emoji} is {name}'s signature: {n} times.", "{emoji}, c'est la signature de {name} : {n} fois."],
    [
      "You can recognise {name} by the {emoji}, used {n} times.",
      "On reconnaît {name} à son {emoji}, utilisé {n} fois.",
    ],
    [
      "{name} says it with {emoji}. {n} times, in fact.",
      "{name} le dit avec {emoji}. {n} fois, pour être précis.",
    ],
    [
      "If {name} had a flag, it would show {emoji}: {n} uses.",
      "Si {name} avait un drapeau, on y verrait {emoji} : {n} utilisations.",
    ],
    ["{emoji} × {n}: {name} has found the right one.", "{emoji} × {n} : {name} a trouvé le bon."],
  ],
  essay: [
    [
      "{name} takes the time to explain: {n} words per message, the most in the group.",
      "{name} prend le temps d'expliquer : {n} mots par message, le record du groupe.",
    ],
    [
      "For the full story, ask {name}: {n} words per message on average.",
      "Pour l'histoire complète, demandez à {name} : {n} mots par message en moyenne.",
    ],
    [
      "{name} writes the longest messages here, {n} words on average, and they are worth reading.",
      "{name} écrit les messages les plus longs ici, {n} mots en moyenne, et ils méritent d'être lus.",
    ],
    [
      "Details matter to {name}: {n} words per message, more than anyone.",
      "Les détails comptent pour {name} : {n} mots par message, plus que tout le monde.",
    ],
    [
      "Where others send a word, {name} sends a thought: {n} words on average.",
      "Là où d'autres envoient un mot, {name} envoie une idée : {n} mots en moyenne.",
    ],
  ],
  concise: [
    [
      "{name} says it in {n} words on average. Nobody here is more to the point.",
      "{name} le dit en {n} mots en moyenne. Personne ici ne va plus droit au but.",
    ],
    [
      "Short and clear: {name} needs {n} words per message, the fewest in the group.",
      "Court et clair : {n} mots par message suffisent à {name}, le minimum du groupe.",
    ],
    [
      "{name} respects everyone's time: {n} words per message.",
      "{name} respecte le temps de chacun : {n} mots par message.",
    ],
    [
      "{n} words and done. {name} is the group's master of the short message.",
      "{n} mots et c'est dit. {name} maîtrise l'art du message court.",
    ],
    [
      "If messages were telegrams, {name} would save the most: {n} words on average.",
      "Si les messages étaient des télégrammes, {name} ferait le plus d'économies : {n} mots en moyenne.",
    ],
  ],
  media: [
    [
      "{name} keeps the group's memories: {percent}% of those messages are photos, videos or files.",
      "{name} garde les souvenirs du groupe : {percent} % de ses messages sont des photos, vidéos ou fichiers.",
    ],
    [
      "Looking for that one photo? Ask {name}, who shares more media than anyone.",
      "Vous cherchez cette fameuse photo ? Demandez à {name}, qui partage plus de médias que tout le monde.",
    ],
    [
      "{name} shows rather than tells: {percent}% media.",
      "{name} montre plutôt que raconter : {percent} % de médias.",
    ],
    [
      "The group album is mostly {name}'s work, with media in {percent}% of messages.",
      "L'album du groupe doit beaucoup à {name}, avec {percent} % de messages en images ou fichiers.",
    ],
    [
      "{percent}% of what {name} sends is media. Future you will be grateful.",
      "{percent} % des envois signés {name} sont des médias. Vous direz merci plus tard.",
    ],
  ],
  voice: [
    [
      "{name} wrote more than anyone: {percent}% of all messages.",
      "{name} a écrit plus que tout le monde : {percent} % des messages.",
    ],
    [
      "The busiest keyboard belongs to {name}, with {percent}% of the chat.",
      "Le clavier le plus actif est celui de {name}, avec {percent} % de la conversation.",
    ],
    [
      "{percent}% of this chat is {name}. That is dedication.",
      "{percent} % de cette conversation, c'est {name}. Quel dévouement.",
    ],
    [
      "{name} keeps the conversation going: {percent}% of messages.",
      "{name} fait vivre la conversation : {percent} % des messages.",
    ],
    [
      "If the chat were a radio station, {name} would host it: {percent}% of airtime.",
      "Si ce groupe était une radio, {name} serait à l'antenne {percent} % du temps.",
    ],
  ],
  week: [
    ["{name} has written on every day of the week.", "{name} a écrit tous les jours de la semaine."],
    ["Monday or Sunday, {name} is around.", "Lundi ou dimanche, {name} est là."],
    [
      "There is no weekday without a message from {name}.",
      "Il n'y a pas un jour de la semaine sans message signé {name}.",
    ],
    [
      "{name} keeps no closing days: every weekday is covered.",
      "{name} n'a pas de jour de fermeture : toute la semaine est couverte.",
    ],
    [
      "Seven days out of seven, {name} has been here for the group.",
      "Sept jours sur sept, {name} a déjà été là pour le groupe.",
    ],
  ],
  early: [
    [
      "{name} is the group's early bird: {percent}% of messages between 5 and 9 in the morning.",
      "{name} se lève avec le groupe : {percent} % de messages entre 5 h et 9 h.",
    ],
    [
      "Good morning from {name}: {percent}% of messages before 9.",
      "Bonjour de la part de {name} : {percent} % de messages avant 9 h.",
    ],
    [
      "The first coffee of the chat is {name}'s: {percent}% of messages before 9.",
      "Le premier café de la conversation, c'est {name} : {percent} % de messages avant 9 h.",
    ],
    [
      "While others sleep, {name} says good morning: {percent}% before 9.",
      "Pendant que d'autres dorment, {name} dit bonjour : {percent} % avant 9 h.",
    ],
    [
      "Sunrise belongs to {name}, with {percent}% of messages before 9.",
      "Le lever du soleil appartient à {name}, avec {percent} % de messages avant 9 h.",
    ],
  ],
  closer: [
    [
      "{name} turns off the lights: {n} threads ended on a message from {name}.",
      "{name} éteint la lumière : {n} discussions se terminent par un message signé {name}.",
    ],
    ["The last word goes to {name}, {n} times.", "Le mot de la fin revient à {name}, {n} fois."],
    [
      "{name} makes sure nobody is left without an answer: last to write in {n} threads.",
      "{name} veille à ce que personne ne reste sans réponse : dernier message de {n} discussions.",
    ],
    [
      "{n} threads found their ending thanks to {name}.",
      "{n} discussions ont trouvé leur fin grâce à {name}.",
    ],
    [
      "A thread is not over until {name} says so. That happened {n} times.",
      "Une discussion n'est finie que quand {name} le dit. C'est arrivé {n} fois.",
    ],
  ],
  weekend: [
    [
      "{name} saves the best for the weekend: {percent}% of messages on Saturday and Sunday.",
      "{name} garde le meilleur pour le week-end : {percent} % de messages le samedi et le dimanche.",
    ],
    [
      "The weekend starts when {name} writes: {percent}% of messages fall there.",
      "Le week-end commence quand {name} écrit : {percent} % de ses messages y tombent.",
    ],
    [
      "{percent}% of {name}'s messages are weekend messages. Good priorities.",
      "{percent} % des messages signés {name} datent du week-end. Belles priorités.",
    ],
    [
      "Saturday and Sunday are {name}'s days: {percent}% of messages.",
      "Samedi et dimanche sont les jours de {name} : {percent} % de messages.",
    ],
    [
      "{name} brings the weekend mood: {percent}% of messages on two days out of seven.",
      "{name} apporte l'humeur du week-end : {percent} % de messages sur deux jours.",
    ],
  ],
  everyone: [
    [
      "{name} has answered every single member of this group.",
      "{name} a répondu à chaque membre de ce groupe, sans exception.",
    ],
    [
      "Nobody is left out by {name}: all {n} others got an answer.",
      "{name} n'oublie personne : les {n} autres ont eu une réponse.",
    ],
    [
      "{n} other members, and {name} has answered each of them.",
      "{n} autres membres, et {name} a répondu à chacun.",
    ],
    [
      "{name} talks with the whole group, not just a corner of it.",
      "{name} parle avec tout le groupe, pas seulement avec un coin.",
    ],
    [
      "Ask anyone here: {name} has answered them at least once.",
      "Demandez à n'importe qui ici : {name} lui a répondu au moins une fois.",
    ],
  ],
  answered: [
    [
      "When {name} writes, people answer: {n} times, more than for anyone else.",
      "Quand {name} écrit, on répond : {n} fois, plus que pour tout autre membre.",
    ],
    ["{name} gets the most answers in the group: {n}.", "{name} reçoit le plus de réponses du groupe : {n}."],
    ["This group listens to {name}: {n} answers received.", "Ce groupe écoute {name} : {n} réponses reçues."],
    [
      "{n} answers received. {name} says things worth answering.",
      "{n} réponses reçues. {name} dit des choses qui méritent une réponse.",
    ],
    [
      "No message from {name} stays alone for long: {n} answers, the group's record.",
      "Aucun message de {name} ne reste seul longtemps : {n} réponses, le record du groupe.",
    ],
  ],
  teaseOwl: [
    [
      "{percent}% of {name}'s messages were sent between midnight and 5. The moon says hello.",
      "{percent} % des messages signés {name} partent entre minuit et 5 h. La lune passe le bonjour.",
    ],
    [
      "{name} and sleep are in negotiations: {percent}% of messages after midnight.",
      "{name} et le sommeil sont en pourparlers : {percent} % de messages après minuit.",
    ],
    [
      "Office hours for {name}: midnight to 5, {percent}% of the time.",
      "Heures de bureau pour {name} : de minuit à 5 h, {percent} % du temps.",
    ],
    [
      "{name} knows what the group's phones look like at 3 in the morning: {percent}% night messages.",
      "{name} sait à quoi ressemble le groupe à 3 h du matin : {percent} % de messages de nuit.",
    ],
    [
      "Breaking news from {name} usually breaks after midnight: {percent}%.",
      "Les nouvelles de {name} tombent souvent après minuit : {percent} %.",
    ],
  ],
  teaseEssay: [
    [
      "{name} averages {n} words per message. Chapter two is on its way.",
      "{name} écrit {n} mots par message en moyenne. Le chapitre deux arrive.",
    ],
    [
      "A message from {name} comes with {n} words and, ideally, a bookmark.",
      "Un message de {name}, c'est {n} mots et, idéalement, un marque-page.",
    ],
    [
      "{name} has never met a character limit: {n} words on average.",
      "{name} n'a jamais croisé de limite de caractères : {n} mots en moyenne.",
    ],
    [
      "{n} words per message. {name}'s thumbs deserve a holiday.",
      "{n} mots par message. Les pouces de {name} méritent des vacances.",
    ],
    [
      "Scroll, scroll, scroll: that was one message from {name}. {n} words on average.",
      "On défile, on défile : c'était un seul message de {name}. {n} mots en moyenne.",
    ],
  ],
  teaseHype: [
    [
      "{name} uses {rate} emoji and exclamation marks per message!!!",
      "{name} utilise {rate} émojis et points d'exclamation par message !!!",
    ],
    [
      "Volume check: {name} runs at {rate} emoji or exclamation marks per message.",
      "Test du volume : {name} tourne à {rate} émojis ou points d'exclamation par message.",
    ],
    [
      "{name}'s exclamation key files a complaint: {rate} marks and emoji per message.",
      "La touche « ! » du clavier de {name} porte plainte : {rate} signes et émojis par message.",
    ],
    [
      "Nothing is just fine for {name}. Everything is amazing, {rate} times per message.",
      "Rien n'est juste bien pour {name}. Tout est génial, {rate} fois par message.",
    ],
    [
      "Confetti budget for {name}: {rate} pieces per message.",
      "Budget confettis de {name} : {rate} par message.",
    ],
  ],
  teaseStretch: [
    [
      "{name} once needed {n} letters to write “{word}”.",
      "{name} a déjà eu besoin de {n} lettres pour écrire « {word} ».",
    ],
    [
      "“{word}”: {name} holds that key down longer than anyone.",
      "« {word} » : personne n'appuie sur la touche plus longtemps que {name}.",
    ],
    [
      "Spelling according to {name}: “{word}”, {n} letters.",
      "L'orthographe selon {name} : « {word} », {n} lettres.",
    ],
    [
      "{name}'s keyboard is not stuck. It is just “{word}”.",
      "Le clavier de {name} n'est pas coincé. C'est juste « {word} ».",
    ],
    ["“{word}”. {name} does not do things by half.", "« {word} ». {name} ne fait pas les choses à moitié."],
  ],
  teaseQuiet: [
    [
      "{name} speaks rarely: {n} messages. Each one is a collector's item.",
      "{name} parle peu : {n} messages. Chacun est une pièce de collection.",
    ],
    [
      "{n} messages in all: {name} is keeping the good ones for later.",
      "{n} messages en tout : {name} garde les meilleurs pour plus tard.",
    ],
    [
      "{name} appears, writes, vanishes. {n} sightings so far.",
      "{name} apparaît, écrit, disparaît. {n} apparitions à ce jour.",
    ],
    [
      "Rumour has it {name} is in this group. {n} messages prove it.",
      "On raconte que {name} fait partie du groupe. {n} messages le prouvent.",
    ],
    ["{name}: {n} messages, zero noise.", "{name} : {n} messages, zéro bruit."],
  ],
  teaseVoice: [
    [
      "{percent}% of the chat is {name}. The others are guests on the show.",
      "{percent} % de la conversation, c'est {name}. Les autres sont les invités de l'émission.",
    ],
    [
      "{name} wrote {percent}% of everything. This is less a group than an audience.",
      "{name} a écrit {percent} % de tout. C'est moins un groupe qu'un public.",
    ],
    [
      "At {percent}% of all messages, {name} is practically the group's operating system.",
      "Avec {percent} % des messages, {name} est presque le système d'exploitation du groupe.",
    ],
    [
      "{name} is having a great conversation, partly with other people: {percent}% of messages.",
      "{name} mène une grande conversation, en partie avec les autres : {percent} % des messages.",
    ],
    [
      "Statistically, the last message was from {name}: {percent}% of them are.",
      "Statistiquement, le dernier message venait de {name} : c'est le cas de {percent} % d'entre eux.",
    ],
  ],
};
