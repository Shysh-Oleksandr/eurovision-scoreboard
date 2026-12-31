/**
 * Names the app gives, not people: an element's default name, a field's
 * default label, a design nobody named, in every language the app has had
 * them in. Held to `messages/` by autoNames.test.ts, because a page only
 * loads its own language.
 */

/** Elements ("Text", also what their fields were called) and flags. */
export const AUTO_ELEMENT_NAMES = [
  'Text',
  'Texto',
  'Texte',
  'Testo',
  'Tekst',
  'Текст',
  'Κείμενο',
  'Image',
  'Bild',
  'Imagen',
  'Imagem',
  'Immagine',
  'Obraz',
  'Зображення',
  'Εικόνα',
  'Shape',
  'Form',
  'Forma',
  'Forme',
  'Kształt',
  'Фігура',
  'Σχήμα',
  'Flag',
  'Flagge',
  'Bandera',
  'Bandeira',
  'Bandiera',
  'Drapeau',
  'Flaga',
  'Прапор',
  'Σημαία',
];

/** The other fields' default labels (`graphics.fields`). */
export const AUTO_FIELD_LABELS = [
  'Data source',
  'Datenquelle',
  'Fuente de datos',
  'Source de données',
  'Πηγή δεδομένων',
  'Fonte dati',
  'Źródło danych',
  'Fonte de dados',
  'Джерело даних',
  'Size',
  'Größe',
  'Tamaño',
  'Taille',
  'Μέγεθος',
  'Dimensione',
  'Rozmiar',
  'Tamanho',
  'Розмір',
  'Columns',
  'Spalten',
  'Columnas',
  'Colonnes',
  'Στήλες',
  'Colonne',
  'Kolumny',
  'Colunas',
  'Колонки',
  'Row size',
  'Zeilengröße',
  'Tamaño de fila',
  'Taille des lignes',
  'Μέγεθος γραμμών',
  'Dimensione righe',
  'Rozmiar wierszy',
  'Tamanho das linhas',
  'Розмір рядків',
  'Row limit',
  'Zeilenlimit',
  'Límite de filas',
  'Nombre max de lignes',
  'Όριο γραμμών',
  'Limite righe',
  'Limit wierszy',
  'Limite de linhas',
  'Ліміт рядків',
  'Table type',
  'Tabellentyp',
  'Tipo de tabla',
  'Type de tableau',
  'Τύπος πίνακα',
  'Tipo di tabella',
  'Typ tabeli',
  'Tipo de tabela',
  'Тип таблиці',
  'Vote type',
  'Stimmtyp',
  'Tipo de voto',
  'Type de vote',
  'Τύπος ψήφου',
  'Tipo di voto',
  'Typ głosów',
  'Тип голосування',
  'Background opacity',
  'Hintergrund-Deckkraft',
  'Opacidad del fondo',
  'Opacité du fond',
  'Αδιαφάνεια φόντου',
  'Opacità dello sfondo',
  'Przezroczystość tła',
  'Opacidade do fundo',
  'Прозорість фону',
  'Flags',
  'Flaggen',
  'Banderas',
  'Drapeaux',
  'Σημαίες',
  'Bandiere',
  'Flagi',
  'Bandeiras',
  'Прапори',
];

/** `graphics.gallery.untitled` / the drafts' fallback name. */
export const UNTITLED_NAMES = [
  'Untitled design',
  'Unbenanntes Design',
  'Diseño sin título',
  'Design sans titre',
  'Σχέδιο χωρίς τίτλο',
  'Design senza titolo',
  'Projekt bez nazwy',
  'Design sem título',
  'Дизайн без назви',
];

const plain = (name: string) => name.trim().toLowerCase();
const elementNames = new Set(AUTO_ELEMENT_NAMES.map(plain));
const fieldLabels = new Set(AUTO_FIELD_LABELS.map(plain));
const untitled = new Set(UNTITLED_NAMES.map(plain));

/** An element's name nobody typed; Duplicate's "Title copy" isn't typed either. */
export const isAutoElementName = (name: string): boolean =>
  !name.trim() || / copy$/i.test(name.trim()) || elementNames.has(plain(name));

/** A field's label nobody typed ("Data source"). */
export const isAutoFieldLabel = (label: string): boolean =>
  !label.trim() || fieldLabels.has(plain(label));

/** A design without a real name (it may not be published publicly). */
export const isUntitled = (name: string): boolean =>
  !name.trim() || untitled.has(plain(name));
