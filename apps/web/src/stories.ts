// KI-geschriebene Lesetexte auf HSK-1- bis HSK-3-Niveau. Noch nicht von Muttersprachlern geprüft.
export type Story = { id: string; title: string; titleDe: string; zh: string[]; de: string[] }
const S = (id: string, title: string, titleDe: string, lines: [string, string][]): Story => ({
  id,
  title,
  titleDe,
  zh: lines.map((l) => l[0]),
  de: lines.map((l) => l[1]),
})
export const STORIES: Story[] = [
  S('reis', '爸爸忘了米', 'Papa vergisst den Reis', [
    [
      '今天妈妈很忙。她给爸爸打电话：“你能买菜吗？”',
      'Heute ist Mama sehr beschäftigt. Sie ruft Papa an: „Kannst du einkaufen?“',
    ],
    ['爸爸说：“好，买什么？”', 'Papa sagt: „Gut, was soll ich kaufen?“'],
    ['妈妈说：“买鱼和米。”', 'Mama sagt: „Fisch und Reis.“'],
    [
      '爸爸回家了。他买了鱼，可是忘了买米。',
      'Papa kommt nach Hause. Er hat Fisch gekauft, aber den Reis vergessen.',
    ],
    ['孩子们笑了：“爸爸，今天我们只吃鱼吗？”', 'Die Kinder lachen: „Papa, essen wir heute nur Fisch?“'],
    ['爸爸也笑了：“没关系，我们吃面条吧！”', 'Papa lacht auch: „Macht nichts, essen wir Nudeln!“'],
  ]),
  S('handy', '我的手机在哪儿？', 'Wo ist mein Handy?', [
    ['早上，爸爸找他的手机。', 'Am Morgen sucht Papa sein Handy.'],
    ['手机不在桌子上，也不在书包里。', 'Es liegt nicht auf dem Tisch und auch nicht in der Tasche.'],
    ['他问女儿：“你看见我的手机了吗？”', 'Er fragt die Tochter: „Hast du mein Handy gesehen?“'],
    ['女儿说：“没有。我给你打电话吧。”', 'Die Tochter sagt: „Nein. Ich rufe dich an.“'],
    ['他们听见电话在冰箱里！', 'Sie hören es im Kühlschrank klingeln!'],
    ['爸爸说：“我昨天太累了。”', 'Papa sagt: „Gestern war ich zu müde.“'],
  ]),
  S('regen', '下雨了', 'Es regnet', [
    ['今天早上天气很好。', 'Heute Morgen ist das Wetter sehr gut.'],
    ['妈妈说：“带伞吧，下午会下雨。”', 'Mama sagt: „Nimm einen Schirm mit, am Nachmittag regnet es.“'],
    ['儿子说：“不用，天气这么好。”', 'Der Sohn sagt: „Nicht nötig, das Wetter ist doch so gut.“'],
    ['下午三点，雨下得很大。', 'Um drei Uhr nachmittags regnet es stark.'],
    ['儿子没有伞，在学校门口等。', 'Der Sohn hat keinen Schirm und wartet am Schultor.'],
    ['妈妈来了，她带了两把伞。', 'Mama kommt, sie hat zwei Schirme dabei.'],
  ]),
  S('bahnhof', '去火车站', 'Zum Bahnhof', [
    ['我要去火车站，可是我不知道怎么走。', 'Ich möchte zum Bahnhof, aber ich weiß den Weg nicht.'],
    [
      '我问一个女孩儿：“请问，火车站离这儿远吗？”',
      'Ich frage ein Mädchen: „Entschuldigung, ist der Bahnhof weit von hier?“',
    ],
    ['她说：“不远，走路十分钟。”', 'Sie sagt: „Nicht weit, zehn Minuten zu Fuß.“'],
    ['她说得很快，我没听懂。', 'Sie spricht sehr schnell, ich habe es nicht verstanden.'],
    ['我说：“请慢一点儿，我正在学中文。”', 'Ich sage: „Bitte etwas langsamer, ich lerne gerade Chinesisch.“'],
    ['她笑了，和我一起走到火车站。', 'Sie lacht und geht mit mir zusammen zum Bahnhof.'],
  ]),
  S('kuchen', '妹妹的生日', 'Der Geburtstag der kleinen Schwester', [
    ['今天是妹妹的生日，她六岁了。', 'Heute hat die kleine Schwester Geburtstag, sie ist sechs geworden.'],
    ['爸爸买了一个很大的蛋糕。', 'Papa hat einen sehr großen Kuchen gekauft.'],
    ['哥哥送给她一本书。', 'Der große Bruder schenkt ihr ein Buch.'],
    ['晚上，朋友们都来了。', 'Am Abend kommen alle Freunde.'],
    [
      '蛋糕在哪儿？小狗在桌子下面，脸上都是蛋糕！',
      'Wo ist der Kuchen? Der kleine Hund sitzt unter dem Tisch, das Gesicht voller Kuchen!',
    ],
    ['妹妹说：“它也想过生日。”', 'Die kleine Schwester sagt: „Er möchte auch Geburtstag feiern.“'],
  ]),
  S('teigtaschen', '奶奶做饺子', 'Oma macht Teigtaschen', [
    ['周末我们去奶奶家。', 'Am Wochenende fahren wir zu Oma.'],
    ['奶奶在做饺子，我和弟弟帮忙。', 'Oma macht Teigtaschen, mein kleiner Bruder und ich helfen.'],
    [
      '我做的饺子很好看，弟弟做的饺子很大。',
      'Meine Teigtaschen sehen schön aus, die meines Bruders sind sehr groß.',
    ],
    ['爸爸问：“这是饺子还是包子？”', 'Papa fragt: „Sind das Teigtaschen oder Dampfbrötchen?“'],
    ['弟弟说：“大的给你吃！”', 'Mein Bruder sagt: „Die großen sind für dich!“'],
    ['大家都笑了，饺子真好吃。', 'Alle lachen, die Teigtaschen schmecken wirklich gut.'],
  ]),
  S('krank', '他病了', 'Er ist krank', [
    ['小明今天没去上学。', 'Xiaoming ist heute nicht in die Schule gegangen.'],
    ['他头疼，也不想吃饭。', 'Er hat Kopfschmerzen und will auch nicht essen.'],
    [
      '妈妈带他去医院。医生说：“多喝水，多休息。”',
      'Mama geht mit ihm ins Krankenhaus. Der Arzt sagt: „Viel trinken, viel ausruhen.“',
    ],
    ['小明问：“我可以看电视吗？”', 'Xiaoming fragt: „Darf ich fernsehen?“'],
    ['医生说：“可以看一个小时。”', 'Der Arzt sagt: „Eine Stunde darfst du.“'],
    ['小明马上觉得好多了。', 'Sofort fühlt sich Xiaoming viel besser.'],
  ]),
  S('bank', '银行今天不开门', 'Die Bank hat heute geschlossen', [
    ['星期天，爷爷要去银行。', 'Am Sonntag will Opa zur Bank.'],
    ['他走了二十分钟，可是银行没开门。', 'Er geht zwanzig Minuten, aber die Bank ist geschlossen.'],
    ['一个男人说：“今天是星期天，银行休息。”', 'Ein Mann sagt: „Heute ist Sonntag, die Bank hat zu.“'],
    ['爷爷说：“我忘了今天是星期天。”', 'Opa sagt: „Ich habe vergessen, dass heute Sonntag ist.“'],
    ['他去旁边的商店买了水果，慢慢地走回家。', 'Er kauft im Laden nebenan Obst und geht langsam nach Hause.'],
    ['奶奶问：“银行里有苹果吗？”', 'Oma fragt: „Gibt es in der Bank Äpfel?“'],
  ]),
  S('sprache', '两种语言', 'Zwei Sprachen', [
    ['我们家说两种语言。', 'Bei uns zu Hause werden zwei Sprachen gesprochen.'],
    ['妈妈和孩子们说中文，爸爸说德语。', 'Mama spricht mit den Kindern Chinesisch, Papa spricht Deutsch.'],
    ['有时候爸爸听不懂，孩子们就帮他。', 'Manchmal versteht Papa etwas nicht, dann helfen ihm die Kinder.'],
    ['现在爸爸每天学习二十五分钟。', 'Jetzt lernt Papa jeden Tag 25 Minuten.'],
    [
      '昨天妈妈对孩子们说：“别告诉爸爸，我买了蛋糕。”',
      'Gestern sagte Mama zu den Kindern: „Verratet Papa nicht, dass ich Kuchen gekauft habe.“',
    ],
    ['爸爸说：“我听懂了！蛋糕在哪儿？”', 'Papa sagte: „Das habe ich verstanden! Wo ist der Kuchen?“'],
  ]),
  S('reise', '坐飞机去上海', 'Mit dem Flugzeug nach Shanghai', [
    ['明天我们坐飞机去上海。', 'Morgen fliegen wir nach Shanghai.'],
    ['女儿把衣服和书放在箱子里。', 'Die Tochter packt Kleidung und Bücher in den Koffer.'],
    ['儿子把足球也放在箱子里。', 'Der Sohn legt auch den Fußball in den Koffer.'],
    [
      '妈妈说：“箱子太重了！足球不能带。”',
      'Mama sagt: „Der Koffer ist zu schwer! Der Fußball kann nicht mit.“',
    ],
    [
      '儿子想了想，说：“上海也有足球吗？”',
      'Der Sohn überlegt kurz und sagt: „Gibt es in Shanghai auch Fußbälle?“',
    ],
    ['“当然有，比这个还新。”', '„Natürlich, sogar neuere als diesen.“'],
  ]),
]
