// Help for young inventors: how nature already does each "living" property, the wizard steps,
// and two sample inventions made by the site (clearly marked as samples, not children's work).
export const steps = ['what', 'property', 'nature', 'how', 'draw'];

export const analogues = {
  keeps: [
    { he: 'גבעת טרמיטים שומרת על חום קבוע בפנים, גם כשבחוץ חם מאוד או קר.', en: 'A termite mound keeps the same temperature inside, even when it is very hot or cold outside.' },
    { he: 'הגוף שלנו מזיע כשחם, כדי לא להתחמם יותר מדי.', en: 'Our body sweats when it is hot, so it does not overheat.' },
    { he: 'קקטוס שומר מים בתוכו לימים יבשים.', en: 'A cactus stores water inside for dry days.' }
  ],
  heals: [
    { he: 'עור נסגר מעצמו אחרי חתך קטן.', en: 'Skin closes by itself after a small cut.' },
    { he: 'לטאה מגדלת זנב חדש אחרי שאיבדה אותו.', en: 'A lizard grows a new tail after losing one.' },
    { he: 'עץ מכסה פצע בקליפה בשרף ובקליפה חדשה.', en: 'A tree covers a wound in its bark with resin and new bark.' }
  ],
  senses: [
    { he: 'שפם של חתול מרגיש אם הוא יעבור בפתח צר.', en: "A cat's whiskers feel whether it fits through a narrow gap." },
    { he: 'עטלף שומע את ההד של הקול שלו ויודע איפה יש קיר.', en: 'A bat hears the echo of its own call and knows where the walls are.' },
    { he: 'כאב הוא אות אזהרה: משהו בגוף צריך עזרה.', en: 'Pain is a warning signal: something in the body needs help.' }
  ],
  adapts: [
    { he: 'חמניה מסתובבת אחרי השמש.', en: 'A sunflower turns to follow the sun.' },
    { he: 'זיקית משנה צבע לפי הסביבה.', en: 'A chameleon changes colour to match its surroundings.' },
    { he: 'לשועל הארקטי יש פרווה עבה בחורף ודקה בקיץ.', en: 'An Arctic fox grows thick fur in winter and thin fur in summer.' }
  ],
  learns: [
    { he: 'גוזלים לומדים את השיר מההורים ומעבירים אותו הלאה.', en: 'Young birds learn their song from their parents and pass it on.' },
    { he: 'מערכת החיסון זוכרת חיידק שכבר פגשה ומגיבה מהר יותר.', en: 'The immune system remembers a germ it has met and reacts faster.' },
    { he: 'הדבורה רוקדת ומלמדת את האחרות איפה יש פרחים.', en: 'A bee dances to teach the others where the flowers are.' }
  ],
  grows: [
    { he: 'אלמוגים בונים שונית שגדלה במשך שנים.', en: 'Corals build a reef that grows for years.' },
    { he: 'קונכייה של חילזון גדלה יחד איתו.', en: "A snail's shell grows together with the snail." },
    { he: 'עץ מוסיף כל שנה טבעת חדשה וענפים חדשים.', en: 'A tree adds a new ring and new branches every year.' }
  ]
};

export const samples = [
  {
    sample: true,
    image: './assets/samples/tyre.svg',
    he: {
      title: 'צמיג אופניים שמרפא את עצמו', idea: 'כשהצמיג נוקב, ג׳ל בתוכו זורם לחור וסוגר אותו — כמו דם שנקרש.',
      area: 'vehicle', properties: ['heals', 'senses'], parents: [],
      closed: { how: {
        heals: { senses: 'האוויר בורח מהחור', does: 'הלחץ דוחף ג׳ל לחור והג׳ל מתקשה באוויר', result: 'אפשר להמשיך לרכוב עד הבית' },
        senses: { senses: 'הלחץ בצמיג יורד', does: 'פס צבעוני בצד הצמיג משנה צבע', result: 'הרוכב רואה שצריך לבדוק את הצמיג' }
      }, details: 'הג׳ל מספיק לחורים עד 3 מ״מ.' }
    },
    en: {
      title: 'A bicycle tyre that heals itself', idea: 'When the tyre is punctured, gel inside flows into the hole and seals it — like blood clotting.',
      area: 'vehicle', properties: ['heals', 'senses'], parents: [],
      closed: { how: {
        heals: { senses: 'Air escapes through the hole', does: 'The pressure pushes gel into the hole; the gel hardens in air', result: 'You can keep riding home' },
        senses: { senses: 'The pressure in the tyre drops', does: 'A coloured stripe on the side changes colour', result: 'The rider sees the tyre needs checking' }
      }, details: 'The gel is enough for holes up to 3 mm.' }
    }
  },
  {
    sample: true,
    image: './assets/samples/mound-house.svg',
    he: {
      title: 'בית שמתקרר כמו גבעת טרמיטים', idea: 'בית עם ארובות ומנהרות אוויר שמקררות אותו בלי מזגן.',
      area: 'house', properties: ['keeps', 'adapts'], parents: [],
      closed: { how: {
        keeps: { senses: 'חם בתוך הבית', does: 'אוויר חם עולה בארובה ואוויר קריר נכנס מתחת לאדמה', result: 'בבית נשאר נעים גם בקיץ' },
        adapts: { senses: 'השמש חזקה מצד אחד', does: 'תריסים נסגרים בצד השמש ונפתחים בצד הצל', result: 'הבית מתאים את עצמו לשעות היום' }
      }, details: 'מנהרות האוויר בעומק 2 מטרים, שם האדמה קרירה.' }
    },
    en: {
      title: 'A house that cools itself like a termite mound', idea: 'A house with chimneys and air tunnels that cool it without air conditioning.',
      area: 'house', properties: ['keeps', 'adapts'], parents: [],
      closed: { how: {
        keeps: { senses: 'It is hot inside', does: 'Hot air rises up the chimney and cool air comes in from underground', result: 'The house stays pleasant even in summer' },
        adapts: { senses: 'The sun is strong on one side', does: 'Shutters close on the sunny side and open on the shady side', result: 'The house adjusts to the time of day' }
      }, details: 'The air tunnels run 2 metres deep, where the ground is cool.' }
    }
  }
];
