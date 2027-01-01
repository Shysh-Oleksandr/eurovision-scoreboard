/**
 * Every word in our designs' pictures, in the app's nine languages. Apart from
 * `messages/`, because a fan can have them in English while the app isn't.
 *
 * Countries are in English and contests are called what the fan called them,
 * so no sentence may need either in another case: a colon instead of a
 * preposition where the language has cases.
 */
const en = {
  news: {
    in: 'Confirmed for {contest}',
    back: 'Welcome back to {series}',
    debut: 'First time at {contest}',
    out: 'Not taking part in {year}',
  },
  winner: {
    title: 'We have a winner',
    open: 'And the winner is…',
    place:
      '{place, selectordinal, one {#st place} two {#nd place} few {#rd place} other {#th place}}',
    points: '{count, plural, one {point} other {points}}',
    lead: '{count, plural, one {# point} other {# points}} ahead of {name}',
  },
  recap: { vote: 'Vote now' },
  participants: {
    title: '{count, plural, one {# country} other {# countries}}',
  },
  status: {
    in: '{count, plural, one {# is in} other {# are in}}',
    soFar: '{count, plural, one {# is in so far} other {# are in so far}}',
    newTag: 'New',
    backTag: 'Back',
    new: 'First time',
    back: 'Back',
    maybe: 'Not decided',
    out: 'Not taking part',
  },
  qualifiers: {
    toFinal: 'Through to the final',
    through: 'They’re through',
    out: 'Out',
  },
  myTop10: { title: 'My top 10' },
  hosts: { title: 'Your hosts' },
  nfLineup: {
    stage: '{stage}, {count, plural, one {# song} other {# songs}}',
  },
};

export type Words = typeof en;

const de: Words = {
  news: {
    in: 'Bestätigt für {contest}',
    back: 'Willkommen zurück bei {series}',
    debut: 'Zum ersten Mal bei {contest}',
    out: '{year} nicht dabei',
  },
  winner: {
    title: 'Wir haben einen Sieger',
    open: 'Und der Sieger ist…',
    place: 'Platz {place}',
    points: '{count, plural, one {Punkt} other {Punkte}}',
    lead: '{count, plural, one {# Punkt} other {# Punkte}} vor {name}',
  },
  recap: { vote: 'Jetzt abstimmen' },
  participants: { title: '{count, plural, one {# Land} other {# Länder}}' },
  status: {
    in: '{count} dabei',
    soFar: 'Bisher {count} dabei',
    newTag: 'Neu',
    backTag: 'Zurück',
    new: 'Zum ersten Mal',
    back: 'Wieder dabei',
    maybe: 'Noch offen',
    out: 'Nicht dabei',
  },
  qualifiers: {
    toFinal: 'Im Finale dabei',
    through: 'Eine Runde weiter',
    out: 'Ausgeschieden',
  },
  myTop10: { title: 'Meine Top 10' },
  hosts: { title: 'Eure Moderation' },
  nfLineup: {
    stage: '{stage}, {count, plural, one {# Song} other {# Songs}}',
  },
};

const es: Words = {
  news: {
    in: 'Estará en {contest}',
    back: 'De vuelta en {series}',
    debut: 'Por primera vez en {contest}',
    out: 'No participa en {year}',
  },
  winner: {
    title: 'Tenemos ganador',
    open: 'Y el ganador es…',
    place: '{place}.º puesto',
    points: '{count, plural, one {punto} other {puntos}}',
    lead: '{count, plural, one {# punto} other {# puntos}} más que {name}',
  },
  recap: { vote: 'Vota ahora' },
  participants: { title: '{count, plural, one {# país} other {# países}}' },
  status: {
    in: '{count, plural, one {Participa #} other {Participan #}}',
    soFar: 'Por ahora, {count}',
    newTag: 'Nuevo',
    backTag: 'Vuelve',
    new: 'Primera vez',
    back: 'De vuelta',
    maybe: 'Sin decidir',
    out: 'No participan',
  },
  qualifiers: {
    toFinal: 'Están en la final',
    through: 'Siguen adelante',
    out: 'Eliminados',
  },
  myTop10: { title: 'Mi top 10' },
  hosts: { title: 'Los presentadores' },
  nfLineup: {
    stage: '{stage}, {count, plural, one {# canción} other {# canciones}}',
  },
};

const fr: Words = {
  news: {
    in: 'Participera à {contest}',
    back: 'De retour à {series}',
    debut: 'Pour la première fois à {contest}',
    out: 'Ne participe pas en {year}',
  },
  winner: {
    title: 'Nous avons un vainqueur',
    open: 'Et le\nvainqueur est…',
    place: '{place, selectordinal, one {#re place} other {#e place}}',
    points: '{count, plural, one {point} other {points}}',
    lead: '{count, plural, one {# point} other {# points}} d’avance sur {name}',
  },
  recap: { vote: 'Votez maintenant' },
  participants: { title: '{count} pays' },
  status: {
    in: '{count, plural, one {# participe} other {# participent}}',
    soFar: '{count} pour l’instant',
    newTag: 'Nouveau',
    backTag: 'Retour',
    new: 'Première fois',
    back: 'De retour',
    maybe: 'Pas encore décidé',
    out: 'Ne participent pas',
  },
  qualifiers: {
    toFinal: 'Qualifiés pour la finale',
    through: 'Ils sont qualifiés',
    out: 'Éliminés',
  },
  myTop10: { title: 'Mon top 10' },
  hosts: { title: 'Vos présentateurs' },
  nfLineup: {
    stage: '{stage}, {count, plural, one {# chanson} other {# chansons}}',
  },
};

const gr: Words = {
  news: {
    in: 'Επιβεβαιώθηκε: {contest}',
    back: 'Ξανά μαζί μας: {series}',
    debut: 'Πρώτη φορά: {contest}',
    out: 'Δεν συμμετέχει το {year}',
  },
  winner: {
    title: 'Έχουμε νικητή',
    open: 'Και ο\nνικητής είναι…',
    place: '{place}η θέση',
    points: '{count, plural, one {βαθμός} other {βαθμοί}}',
    lead: 'Διαφορά {count, plural, one {# βαθμός} other {# βαθμοί}}\n2η θέση: {name}',
  },
  recap: { vote: 'Ψηφίστε τώρα' },
  participants: { title: '{count, plural, one {# χώρα} other {# χώρες}}' },
  status: {
    in: '{count, plural, one {Συμμετέχει #} other {Συμμετέχουν #}}',
    soFar: 'Μέχρι τώρα {count}',
    newTag: 'Νέα',
    backTag: 'Ξανά',
    new: 'Πρώτη φορά',
    back: 'Επιστρέφουν',
    maybe: 'Δεν αποφάσισαν ακόμα',
    out: 'Δεν συμμετέχουν',
  },
  qualifiers: {
    toFinal: 'Πέρασαν στον τελικό',
    through: 'Πέρασαν',
    out: 'Εκτός',
  },
  myTop10: { title: 'Το top 10 μου' },
  hosts: { title: 'Οι παρουσιαστές' },
  nfLineup: {
    stage: '{stage}, {count, plural, one {# τραγούδι} other {# τραγούδια}}',
  },
};

const it: Words = {
  news: {
    in: 'Ci sarà a {contest}',
    back: 'Di nuovo a {series}',
    debut: 'Per la prima volta a {contest}',
    out: 'Non partecipa nel {year}',
  },
  winner: {
    title: 'Abbiamo un vincitore',
    open: 'E il vincitore è…',
    place: '{place}º posto',
    points: '{count, plural, one {punto} other {punti}}',
    lead: '{count, plural, one {# punto} other {# punti}} di vantaggio su {name}',
  },
  recap: { vote: 'Vota ora' },
  participants: { title: '{count, plural, one {# paese} other {# paesi}}' },
  status: {
    in: '{count, plural, one {Partecipa #} other {Partecipano #}}',
    soFar: 'Per ora {count}',
    newTag: 'Nuovo',
    backTag: 'Torna',
    new: 'Prima volta',
    back: 'Di ritorno',
    maybe: 'Da decidere',
    out: 'Non partecipano',
  },
  qualifiers: {
    toFinal: 'Sono in finale',
    through: 'Passano il turno',
    out: 'Eliminati',
  },
  myTop10: { title: 'La mia top 10' },
  hosts: { title: 'I vostri presentatori' },
  nfLineup: {
    stage: '{stage}, {count, plural, one {# canzone} other {# canzoni}}',
  },
};

const pl: Words = {
  news: {
    in: 'Potwierdzone: {contest}',
    back: 'Witamy z powrotem: {series}',
    debut: 'Pierwszy raz: {contest}',
    out: 'Nie bierze udziału w {year}',
  },
  winner: {
    title: 'Mamy zwycięzcę',
    open: 'A zwycięzcą\njest…',
    place: '{place}. miejsce',
    points:
      '{count, plural, one {punkt} few {punkty} many {punktów} other {punktu}}',
    lead: 'Przewaga: {count, plural, one {# punkt} few {# punkty} many {# punktów} other {# punktu}}\n2. miejsce: {name}',
  },
  recap: { vote: 'Głosuj teraz' },
  participants: {
    title:
      '{count, plural, one {# kraj} few {# kraje} many {# krajów} other {# kraju}}',
  },
  status: {
    in: '{count} w stawce',
    soFar: 'Na razie {count}',
    newTag: 'Nowy',
    backTag: 'Wraca',
    new: 'Pierwszy raz',
    back: 'Wracają',
    maybe: 'Jeszcze nie wiadomo',
    out: 'Nie biorą udziału',
  },
  qualifiers: {
    toFinal: 'Są w finale',
    through: 'Przeszli dalej',
    out: 'Odpadli',
  },
  myTop10: { title: 'Moje top 10' },
  hosts: { title: 'Wasi prowadzący' },
  nfLineup: {
    stage:
      '{stage}, {count, plural, one {# piosenka} few {# piosenki} many {# piosenek} other {# piosenki}}',
  },
};

const pt: Words = {
  news: {
    in: 'Confirmado: {contest}',
    back: 'De volta: {series}',
    debut: 'Pela primeira vez: {contest}',
    out: 'Não participa em {year}',
  },
  winner: {
    title: 'Temos vencedor',
    open: 'E o vencedor é…',
    place: '{place}.º lugar',
    points: '{count, plural, one {ponto} other {pontos}}',
    lead: '{count, plural, one {# ponto} other {# pontos}} à frente de {name}',
  },
  recap: { vote: 'Vote agora' },
  participants: { title: '{count, plural, one {# país} other {# países}}' },
  status: {
    in: '{count, plural, one {Participa #} other {Participam #}}',
    soFar: 'Por agora, {count}',
    newTag: 'Novo',
    backTag: 'Volta',
    new: 'Primeira vez',
    back: 'De volta',
    maybe: 'Por decidir',
    out: 'Não participam',
  },
  qualifiers: {
    toFinal: 'Estão na final',
    through: 'Seguem em frente',
    out: 'Eliminados',
  },
  myTop10: { title: 'O meu top 10' },
  hosts: { title: 'Os apresentadores' },
  nfLineup: {
    stage: '{stage}, {count, plural, one {# canção} other {# canções}}',
  },
};

const uk: Words = {
  news: {
    in: 'Участь підтверджено: {contest}',
    back: 'З поверненням: {series}',
    debut: 'Уперше: {contest}',
    out: 'Не бере участі у {year}',
  },
  winner: {
    title: 'Маємо переможця',
    open: 'Перемога\nдістається…',
    place: '{place} місце',
    points: '{count, plural, one {бал} few {бали} many {балів} other {бала}}',
    lead: 'Відрив: {count, plural, one {# бал} few {# бали} many {# балів} other {# бала}}\n2 місце: {name}',
  },
  recap: { vote: 'Голосуйте зараз' },
  participants: {
    title:
      '{count, plural, one {# країна} few {# країни} many {# країн} other {# країни}}',
  },
  status: {
    in: '{count} беруть участь',
    soFar: 'Поки що {count}',
    newTag: 'Дебют',
    backTag: 'Знову',
    new: 'Уперше',
    back: 'Повертаються',
    maybe: 'Ще не вирішили',
    out: 'Не беруть участі',
  },
  qualifiers: {
    toFinal: 'Вони у фіналі',
    through: 'Вони йдуть далі',
    out: 'Вибули',
  },
  myTop10: { title: 'Мій топ-10' },
  hosts: { title: 'Ваші ведучі' },
  nfLineup: {
    stage:
      '{stage}, {count, plural, one {# пісня} few {# пісні} many {# пісень} other {# пісні}}',
  },
};

/** By the app's own language codes (Greek is `gr`). */
export const PICTURE_WORDS: Readonly<Record<string, Words>> = {
  en,
  de,
  es,
  fr,
  gr,
  it,
  pl,
  pt,
  uk,
};
