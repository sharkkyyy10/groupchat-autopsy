import type { Strings } from "../i18n.ts";

export const fr: Strings = {
  skip: "Aller au contenu",
  navLabel: "Navigation principale",
  source: "Code source",
  tagline: "La forme de votre groupe, jamais ses messages.",
  intro:
    "Déposez un export WhatsApp ou Telegram. Groupchat Autopsy trouve qui lance les discussions, qui relie tout le monde et quelles blagues refusent de mourir. Le rapport reste verrouillé tant que le groupe n'a pas assez dit oui.",
  dropTitle: "Déposez votre export",
  dropHint:
    "WhatsApp (.txt ou .zip) ou Telegram Desktop (.json), jusqu'à 200 Mo. Il est lu sur cet appareil et n'est jamais envoyé.",
  choose: "Choisir un fichier",
  tryDemo: "Essayer la démo",
  howExport: "Comment exporter une discussion ?",
  exportWhatsApp:
    "WhatsApp : ouvrez le groupe, touchez son nom, choisissez Exporter la discussion, puis Sans médias.",
  exportTelegram:
    "Telegram Desktop : ouvrez le groupe, cliquez sur ⋮, choisissez Exporter l'historique, décochez les médias et prenez le format JSON.",
  reading: (percent) => `Lecture de la discussion : ${percent} %`,
  chatFound: (messages, members, from, to) =>
    `${messages} messages de ${members} personnes, du ${from} au ${to}.`,
  errors: {
    "too-big":
      "Cet export dépasse 200 Mo. Exportez à nouveau la discussion sans les médias, ou sur une période plus courte.",
    "unknown-format":
      "Ce fichier ne ressemble pas à un export WhatsApp ou Telegram. Prenez le .txt ou le .zip de WhatsApp, ou le result.json de Telegram Desktop.",
    empty: "Cet export ne contient aucun message.",
    "bad-zip": "Ce fichier zip est abîmé. Exportez à nouveau la discussion et déposez le nouveau fichier.",
    internal:
      "Un problème est survenu pendant la lecture. Rechargez la page et réessayez. Une très grande discussion peut demander un ordinateur avec plus de mémoire.",
  },
  alias: (letter) => `Membre ${letter}`,
  roomErrors: {
    gone: "Ce salon n'existe plus. Il a été supprimé, ou ses 7 jours sont écoulés.",
    limit: "Ce réseau a atteint la limite du jour : 20 nouveaux salons ou 2 000 réponses. Réessayez demain.",
    mismatch:
      "Votre export ne correspond pas à ce groupe. Ouvrez l'export de la même discussion, avec tout l'historique que vous avez.",
    rejected: "Le serveur a refusé la demande. Rechargez la page et réessayez.",
    offline: "Le serveur est injoignable. Vérifiez votre connexion et réessayez.",
  },
  setupTitle: "Maintenant, le groupe décide",
  setupText:
    "Rien n'est calculé tant qu'assez de personnes n'ont pas dit oui. Créez un salon, puis partagez son lien dans le groupe.",
  whoAreYou: "Qui êtes-vous dans la liste ?",
  neverWrote: "Je n'ai jamais écrit dans cette discussion",
  yesNeeded: "Combien de personnes doivent dire oui ?",
  ofMembers: (n, all) => `${n} sur ${all}`,
  youCount: "Votre propre oui compte.",
  onlyTop: (n) =>
    `C'est un très grand groupe. Les ${n} personnes les plus actives sont invitées, les autres ne sont pas comptées.`,
  tooFew: "Il faut au moins deux personnes qui ont écrit quelque chose.",
  tooShort: "Cette discussion a trop peu de messages pour distinguer ses membres des inconnus.",
  replacesRoom: "Créer un nouveau salon supprime celui que vous avez ouvert, avec ses réponses.",
  createRoom: "Créer le lien d'invitation",
  creating: "Création du salon…",
  otherFile: "Prendre un autre fichier",
  roomLocked: "Verrouillé tant que le groupe n'est pas d'accord",
  roomLockedText:
    "Partagez ce lien dans la discussion. Le rapport s'ouvre ici dès qu'assez de personnes ont dit oui.",
  yesSoFar: (yes, needed) => `${yes} oui sur les ${needed} nécessaires`,
  saidNo:
    "Tout le monde a répondu, et il n'y a pas assez de oui. Le rapport reste verrouillé. Vous pouvez supprimer le salon.",
  inviteLabel: "Lien d'invitation",
  copy: "Copier le lien",
  copied: "Copié",
  share: "Partager",
  shareText:
    "J'aimerais voir la forme de notre groupe. Rien ne s'ouvre si nous ne sommes pas assez à être d'accord. Votre réponse :",
  checkNow: "Voir les réponses",
  linkNote: "Le lien contient les noms des membres du groupe. Partagez-le seulement dans le groupe.",
  leaveOutTitle: "Quelqu'un vous a dit non autrement ?",
  leaveOutText: "Cochez son nom. Aucun de ses messages ne sera compté.",
  unlocked:
    "Assez de personnes ont dit oui, le salon est ouvert. Si une réponse change, le rapport change aussi.",
  deleteRoom: "Supprimer le salon maintenant",
  roomDeleted: "Le salon est supprimé",
  roomDeletedText: "Les réponses ont disparu du serveur, et la copie de l'export a disparu de ce navigateur.",
  reportStays: "Le rapport ci-dessous reste ouvert jusqu'à la fermeture de cet onglet.",
  noRoom: "Aucun salon n'est ouvert dans ce navigateur",
  noRoomText: "Un salon vit 7 jours, dans le navigateur qui l'a créé.",
  dropAgain: "Déposez à nouveau le même export",
  dropAgainText:
    "L'onglet a été fermé, donc la clé de la copie enregistrée a disparu. Le salon et ses réponses sont toujours là.",
  otherChat: "C'est une autre discussion. Déposez l'export avec lequel ce salon a été créé.",
  returnToRoom: "Vous avez un salon ouvert. Y retourner",
  analyzing: "Calcul de la forme du groupe…",
  nobodyLeft: "Il reste trop peu de personnes pour décrire un groupe.",
  joinTitle: "Votre groupe veut voir sa forme",
  joinText:
    "Quelqu'un de votre groupe aimerait lancer Groupchat Autopsy sur votre discussion : qui lance les sujets, qui répond à qui, les blagues récurrentes. Rien ne s'ouvre si vous n'êtes pas assez à être d'accord. Vous décidez de ce qui se passe avec vos messages.",
  joinName: "Qui êtes-vous dans cette discussion ?",
  joinPick: "Choisissez votre nom",
  joinChoice: "Votre réponse",
  choiceIn: "Oui, comptez-moi",
  choiceInText: "Vos messages sont comptés et votre nom apparaît.",
  choiceAnon: "Oui, mais sans mon nom",
  choiceAnonText:
    "Vos messages sont comptés et vous apparaissez comme « Membre A ». Dans un petit groupe, on peut quand même deviner.",
  choiceOut: "Non, sans moi",
  choiceOutText: "Aucun de vos messages n'est compté.",
  joinSilence: "Si vous ne répondez pas, votre nom est masqué et rien n'est dit sur vous en particulier.",
  joinExport: "Votre propre export de cette discussion",
  joinExportText:
    "Il montre que vous faites partie du groupe : avoir le lien ne suffit pas. Il est lu sur cet appareil et n'est jamais envoyé. Seuls 128 nombres brouillés partent. Votre copie de vos propres messages est aussi comparée à l'autre, ici, sur votre appareil.",
  joinExportReady: (messages) => `${messages} messages lus sur cet appareil.`,
  joinNeedExport: "Ouvrez votre propre export de la discussion pour continuer.",
  joinSend: "Envoyer ma réponse",
  joinDone: "Votre réponse est enregistrée",
  joinDoneText: "Vous pouvez la changer avec le même lien jusqu'à la fermeture du salon.",
  joinChange: "Changer ma réponse",
  joinBroken: "Ce lien d'invitation est incomplet",
  joinBrokenText: "Demandez à nouveau le lien et ouvrez-le en entier, y compris tout ce qui suit le signe #.",
  joinNeedChoice: "Choisissez une des trois réponses.",
  joinNeedName: "Choisissez votre nom pour continuer.",
  seal: {
    strict: "Ne compter un oui que s'il a aussi été dit dans la discussion",
    strictHint:
      "Chaque personne publie alors un petit code dans le groupe. Personne ne peut ainsi répondre à la place d'un autre.",
    say: "Évitez que quelqu'un réponde à votre place",
    sayNeeded: "Encore une étape : dites-le dans la discussion",
    sayText:
      "Publiez ce message dans le groupe. Vous seul pouvez écrire sous votre nom, donc il montre que la réponse est la vôtre. Toute personne qui a le lien peut retrouver ce qu'il dit.",
    message: "Message pour le groupe",
    copy: "Copier le message",
    title: "Comparer les réponses avec la discussion",
    text: "Des personnes ont publié leur code dans le groupe ? Exportez à nouveau la discussion et ouvrez-la ici. Chaque code est rapproché de la personne qui l'a envoyé.",
    strictText:
      "Dans ce salon, un oui ne compte qu'une fois son code publié dans le groupe. Exportez à nouveau la discussion et ouvrez-la ici. Un non compte dans tous les cas.",
    newer: "Un export plus récent de la même discussion",
    reading: "Recherche des codes…",
    found: (n) =>
      n === 1 ? "1 personne l'a dit dans la discussion." : `${n} personnes l'ont dit dans la discussion.`,
    confirmed: (when) => `l'a dit dans la discussion (${when})`,
    unconfirmed: "a répondu, mais pas dans la discussion",
    conflict: (when) =>
      `a donné deux réponses différentes, dont une dans la discussion (${when}). La plus discrète compte.`,
    caution:
      "Vérifiez que vous voyez aussi ces messages dans la discussion. Dans un export WhatsApp fait sur Android, un long message peut être écrit pour en imiter plusieurs.",
  },
  witness: {
    same: (since) =>
      `L'autre copie de la discussion correspond à la vôtre : depuis le ${since}, rien n'a été ajouté sous votre nom.`,
    differs: (n, since) =>
      n === 1
        ? `Attention : depuis le ${since}, l'autre copie a 1 message sous votre nom que la vôtre n'a pas. Sauf si vous l'avez supprimé de votre téléphone, demandez pourquoi avant de dire oui.`
        : `Attention : depuis le ${since}, l'autre copie a ${n} messages sous votre nom que la vôtre n'a pas. Sauf si vous les avez supprimés de votre téléphone, demandez pourquoi avant de dire oui.`,
    missing: (n) =>
      n === 1
        ? "1 de vos messages n'est que dans votre copie. Il est peut-être récent, ou supprimé de l'autre côté."
        : `${n} de vos messages ne sont que dans votre copie. Ils sont peut-être récents, ou supprimés de l'autre côté.`,
    unclear: "Votre copie de vos messages et l'autre copie diffèrent trop pour être comparées une à une.",
    short: "Votre export commence trop tard pour comparer vos messages avec l'autre copie.",
    stranger: (name) => `Votre export n'a aucun message texte de ${name}. Avez-vous choisi le bon nom ?`,
    earlier: "Avant cette date, les deux copies diffèrent trop pour être comparées.",
  },
  weekdays: ["lundi", "mardi", "mercredi", "jeudi", "vendredi", "samedi", "dimanche"],
  weekdaysShort: ["lun", "mar", "mer", "jeu", "ven", "sam", "dim"],
  sourceNote: (messages, from, to) => `Source : ${messages} messages dans cet export, du ${from} au ${to}.`,
  demoTitle: "Six personnes inventées, deux ans de messages",
  demoSource:
    "Source : la discussion de démonstration, 4 000 messages synthétiques. Aucune de ces personnes n'existe.",
  solar: {
    fading: "La ligne pointillée est un de vos liens qui s'estompe. Elle n'est visible que par vous.",
    describe: (n) => `Le groupe sous forme de système solaire de ${n} planètes, une par personne`,
    wholeChat: "Tout",
    time: "Moment",
    play: "Lancer la chronologie",
    stop: "Arrêter la chronologie",
    pause: "Mettre en pause",
    members: "Personnes",
    messages: (n) => `${n} messages`,
    member: (n, share, hour) => `${n} messages (${share} %), surtout autour de ${hour} h sur l'ensemble`,
    caption:
      "La taille est la part des messages. Plus l'orbite est proche du centre, plus la personne est au cœur des réponses. Les lignes sont les réponses entre deux personnes.",
  },
  cards: {
    overview: "La forme du groupe",
    messages: "messages",
    people: "personnes",
    threads: "discussions",
    jokes: "Ces blagues qui refusent de mourir",
    times: (n) => `${n} fois`,
    burst: (x) => `${x}× le rythme habituel au plus fort`,
    laugh: (word, n) => `Plus long rire : « ${word} ». Étiré ${n} fois.`,
    nightTitle: "L'équipe de nuit",
    night: (percent) => `${percent} % des messages sont partis entre minuit et 5 h.`,
    peak: (weekday, hour) => `L'heure la plus animée : ${weekday} à ${hour} h.`,
    hourAxis: "heure de la journée",
    scale: (max) => `le plus foncé = ${max} messages`,
  },
  roles: {
    spark: {
      name: "L'Étincelle",
      why: "Le plus de discussions lancées par message.",
      line: (v) => `${v} % de ses messages lancent une nouvelle discussion.`,
    },
    glue: {
      name: "La Colle",
      why: "Au plus près du centre des réponses.",
      line: () => "En plein centre de qui répond à qui.",
    },
    owl: {
      name: "L'Oiseau de nuit",
      why: "La plus grande part de messages la nuit.",
      line: (v) => `${v} % de ses messages partent entre minuit et 5 h.`,
    },
    archivist: {
      name: "La Mémoire",
      why: "La plus grande part de médias.",
      line: (v) => `${v} % de ses messages sont des photos, vidéos ou fichiers.`,
    },
    closer: {
      name: "Le Mot de la fin",
      why: "Le plus de derniers messages avant un silence.",
      line: (v) => `A eu le dernier mot dans ${v} discussions.`,
    },
    ghost: {
      name: "Le Fantôme",
      why: "Moins de 2 % des messages, mais présence les jours animés.",
      line: (v) => `${v} apparitions, dont certaines les jours les plus animés.`,
    },
    hype: {
      name: "La Boule d'énergie",
      why: "Le plus d'émojis et de points d'exclamation par message.",
      line: (v) => `${v} émojis et points d'exclamation par message.`,
    },
    essayist: {
      name: "La Plume",
      why: "Le plus de mots par message.",
      line: (v) => `${v} mots par message en moyenne.`,
    },
  },
  reunion: {
    title: "Radar des liens",
    private:
      "Ceci n'est visible que par vous. Il s'agit de vos propres liens, jamais de ceux des autres, et rien n'apparaît sur les cartes.",
    used: (name, minutes) => `${name} et vous aviez l'habitude de vous répondre en ${minutes} min environ.`,
    counts: (a, before, b, after) => `${a} : ${before} réponses. ${b} : ${after}.`,
    since: (months) => `La dernière remonte à ${months} mois.`,
    chart: (name) => `Force du lien entre vous et ${name}, par trimestre`,
    axis: "réponses par message, par trimestre",
    nudge: "Un petit signe, si le cœur vous en dit",
    template: (name) => `Coucou ${name}, je pensais à toi. Comment vas-tu ? Un café bientôt ?`,
    copy: "Copier le message",
    never: "Rien n'est envoyé à votre place.",
    method:
      "Un lien est signalé quand ses réponses, rapportées à ce que vous écrivez l'un et l'autre, baissent sur au moins quatre trimestres (test de Mann-Kendall, p < 0,05). Il peut se tromper : on se parle aussi ailleurs.",
  },
  report: {
    title: (n) => `La forme de ${n} personnes`,
    findings: "Constats",
    shielded: "Sans description : cette personne n'a pas répondu, ou serait facile à reconnaître.",
    cards: "Cartes à partager",
    cardsText: "Faites sur cet appareil. Chacune est une image de 1080 × 1350.",
    save: "Enregistrer en PNG",
    numbers: "Les chiffres",
    volume: "Messages par personne",
    member: "Personne",
    messagesAxis: "Messages",
    replies: "Qui répond à qui",
    pair: "Duo",
    answers: "Réponses",
    minutes: "Minutes (médiane)",
    repliesNote:
      "Une réponse est un message envoyé dans les 10 minutes après celui de quelqu'un d'autre, ou une réponse explicite.",
  },
  language: "English",
  privacyLink: "Vie privée",
  how: {
    title: "Comment ça marche",
    steps: [
      [
        "Vous déposez l'export",
        "Il est lu dans votre navigateur. Tant que le groupe n'est pas d'accord, vous voyez seulement qui est dans la discussion et sa longueur.",
      ],
      [
        "Vous partagez un lien",
        "Chaque membre ouvre son propre export pour montrer sa présence dans la discussion, puis répond oui, oui sans mon nom, ou non. Sans compte.",
      ],
      [
        "Assez de personnes disent oui",
        "Vous choisissez combien, 60 % par défaut. En dessous, le rapport reste verrouillé.",
      ],
      [
        "Le rapport s'ouvre",
        "Les personnes qui ont dit non ne figurent dans aucune statistique. Celles qui l'ont demandé, ou qui n'ont pas répondu, apparaissent comme « Membre A ». Rien de personnel n'est dit sur celles qui n'ont pas répondu.",
      ],
    ],
  },
  limits: {
    title: "Limites, en toute franchise",
    items: [
      "Le verrou est une promesse que cette page tient. La personne qui a l'export a déjà les messages et pourrait utiliser un autre outil.",
      "La preuve montre que quelqu'un a la discussion, pas de quel membre il s'agit. Sans le code dit dans la discussion, un membre pourrait répondre sous le nom d'un autre.",
      "Une personne arrivée tard a peut-être trop peu d'historique pour passer. Environ la moitié doit correspondre. La personne qui a créé le salon peut toujours la retirer à la main.",
      "Dans un export WhatsApp fait sur Android, un long message peut imiter le code de quelqu'un d'autre. Les personnes de la discussion le verraient, donc vérifiez là-bas. Les exports d'iPhone et de Telegram montrent la différence.",
      "La comparaison de vos messages repère un export modifié. Elle ne peut rien contre une personne qui utilise une copie modifiée de ce site.",
      "Dans un petit groupe, on peut deviner qui est « Membre A ».",
      "Un membre discret lit peut-être tout. Les exports ne contiennent pas d'accusés de lecture, donc le rapport ne prétend jamais le savoir.",
      "Une réponse est un message envoyé dans les 10 minutes après celui de quelqu'un d'autre. Deux conversations en même temps peuvent se mélanger.",
      "La carte des blagues montre des expressions de deux à quatre mots tirées de la discussion. Relisez-la avant de la partager.",
      "Les rôles sont des formules, pas des jugements. Ils décrivent un export, pas une amitié.",
    ],
  },
  prior: {
    title: "Ce sur quoi il s'appuie",
    novelty:
      "Dans nos recherches (refaites en décembre 2026), nous n'avons trouvé aucun outil qui vérifie l'appartenance au groupe en résumant l'historique partagé des messages, ou qui laisse les membres comparer leurs propres messages avec l'autre copie, ce qui est une observation et non la preuve qu'il n'en existe pas.",
    items: [
      [
        "Les applications de statistiques de discussion, très nombreuses, comme ",
        "WhatsAnalyze",
        "https://www.whatsanalyze.com",
        ".",
      ],
      [
        "Les analyseurs de discussion à code ouvert, comme ",
        "Chatistics",
        "https://github.com/MasterScrat/Chatistics",
        ".",
      ],
      [
        "Les preuves cryptographiques d'appartenance à un groupe : ",
        "le Signal Private Group System",
        "https://eprint.iacr.org/2019/1416",
        " (2019).",
      ],
      [
        "Des brevets sur le même sujet, comme ",
        "US 12437052",
        "https://patents.google.com/patent/US12437052B2/en",
        ", qui prouve l'appartenance avec des identités cryptographiques.",
      ],
      [
        "L'admission par réputation dans les messageries sécurisées : ",
        "Practical Semi-Open Chat Groups",
        "https://petsymposium.org/popets/2026/popets-2026-0080.php",
        " (2026).",
      ],
      [
        "Le radar des liens s'appuie sur la recherche sur la force des liens dans les réseaux sociaux, comme ",
        "Gilbert et Karahalios",
        "https://doi.org/10.1145/1518701.1518736",
        " (2009).",
      ],
      ["Son test de tendance vient de ", "Mann", "https://doi.org/10.2307/1907187", " (1945) et de Kendall."],
      [
        "Dire un code dans la discussion suit l'idée des ",
        "preuves de Keybase",
        "https://keybase.io/blog/keybase-proofs-for-mastodon-and-everyone",
        ", qui relient une identité à un compte en publiant depuis ce compte.",
      ],
      [
        "La comparaison de deux copies utilise la réconciliation d'ensembles, comme dans ",
        "What's the Difference?",
        "https://doi.org/10.1145/2018436.2018462",
        " d'Eppstein, Goodrich, Uyeda et Varghese (2011).",
      ],
    ],
  },
  privacy: {
    title: "Ce qui est enregistré, et ce qui ne l'est jamais",
    intro:
      "En bref : les messages et les noms n'arrivent jamais au serveur. Il apprend seulement que des codes anonymes ont dit oui ou non.",
    sections: [
      [
        "Jamais envoyé au serveur",
        [
          "L'export, ou un seul de ses messages.",
          "Les noms des membres. Ils sont dans le lien d'invitation, après le signe #, et les navigateurs n'envoient pas cette partie.",
          "Le sel qui permettrait de comparer un nom deviné avec un code. Il est dans la même partie du lien.",
          "Le rapport et les cartes. Tout est fait sur votre appareil.",
        ],
      ],
      [
        "Enregistré sur le serveur pour un salon",
        [
          "Un code par membre : une empreinte SHA-256 du sel et du nom.",
          "La réponse donnée pour chaque code : oui, non ou anonyme.",
          "128 nombres qui résument l'historique, brouillés avec le sel. Les nouvelles réponses leur sont comparées, et le serveur ne les donne jamais.",
          "Un résumé des messages de chaque membre, brouillé avec le sel, pour les 256 membres qui ont le plus écrit. Pour le serveur il ressemble au hasard, et il permet aux membres de vérifier l'autre copie.",
          "Le nombre de oui nécessaires, le nombre de membres et la date de fin du salon.",
          "Une empreinte de la clé qui permet de supprimer le salon.",
        ],
      ],
      [
        "Combien de temps",
        [
          "La personne qui a créé le salon peut le supprimer à tout moment. Tout ce qui le concerne est effacé aussitôt.",
          "Après 7 jours, un salon ne peut plus être ouvert. Ses données sont effacées dès que quelqu'un crée un autre salon.",
          "Pour limiter les abus, le serveur compte combien de salons une adresse réseau ouvre et combien de réponses elle envoie par jour, sous une empreinte qui change chaque jour. Les comptes des jours passés sont effacés dès que quelqu'un crée un salon.",
        ],
      ],
      [
        "Gardé dans le navigateur de la personne qui crée le salon",
        [
          "Une copie chiffrée de l'export, pour ne pas la perdre en rechargeant la page. Sa clé disparaît à la fermeture de l'onglet.",
          "Le lien du salon, sa clé de suppression et les noms des membres, jusqu'à la suppression du salon ou pendant 7 jours.",
          "La langue choisie.",
        ],
      ],
      [
        "Bon à savoir",
        [
          "Toute personne qui a le lien d'invitation peut lire les noms des membres. Partagez-le seulement dans le groupe.",
          "Une personne qui a le lien peut vérifier un code, et donc voir ce qu'un membre précis a répondu.",
          "Le site est hébergé par Cloudflare, qui traite les données techniques de chaque visite, comme les adresses réseau.",
          "Il n'y a ni cookies, ni comptes, ni mesure d'audience, ni scripts tiers.",
        ],
      ],
    ],
  },
  notFound: "Il n'y a pas de page ici.",
  home: "Retour au début",
  footer: "Licence MIT. Votre export reste sur votre appareil.",
};
