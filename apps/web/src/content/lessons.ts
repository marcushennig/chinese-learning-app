// Grammatik-Lektionen. Tokens: Zeichen=Pinyin=Rolle (Unterstrich = Leerzeichen). Deutsch: [rolle|text].
// Rollen: wer, wann, wo (auch wohin/Ergebnis), tun, was, sig (Signalwort), no (ohne Rolle).
// Weitere Lektionen und die Themengebiete stehen in tools/grammar und werden zu data/grammar.json gebaut.
// KI-geschrieben, noch nicht von Muttersprachlern geprüft.
import raw from '../data/grammar.json'
export type Role = 'wer' | 'wann' | 'wo' | 'tun' | 'was' | 'sig' | 'no'
export type Lesson = {
  id: string
  title: string
  st: 1 | 2 | 3
  lead: string
  hook?: string
  cn: string
  labels: string[]
  de: [string, Role][]
  links: [number, number][]
  rule: string
  ana: string[]
  limit: string
  bad: string
  good: string
  why: string
  exs: [string, string][]
  quiz: { q: string; de: string; alts?: string[] }[]
  find: RegExp
}
export const ROLES: Record<Role, string> = {
  wer: 'Wer',
  wann: 'Wann',
  wo: 'Wo',
  tun: 'Tun',
  was: 'Was, Wie',
  sig: 'Signal',
  no: '',
}
const OLD: Omit<Lesson, 'st'>[] = [
  {
    id: 'satz',
    title: 'Satzbau',
    lead: 'Erst Wann und Wo, dann was passiert.',
    hook: 'fast wie: weil [wer|ich] [wann|heute] [wo|zu Hause] [was|Nudeln] [tun|esse]',
    find: /在/,
    cn: '我=wǒ=wer 今天=jīntiān=wann 在家=zài_jiā=wo 吃=chī=tun 面=miàn=was',
    labels: ['Wer', 'Wann', 'Wo', 'Tun', 'Was'],
    de: [
      ['Ich', 'wer'],
      ['esse', 'tun'],
      ['heute', 'wann'],
      ['zu Hause', 'wo'],
      ['Nudeln', 'was'],
    ],
    links: [
      [0, 0],
      [1, 2],
      [2, 3],
      [3, 1],
      [4, 4],
    ],
    rule: '[wann|Wann] und [wo|Wo] stehen normalerweise vor dem [tun|Tun]. Was du tust, folgt direkt darauf: [was|Was].',
    ana: [
      'Denk an einen Satz mit „weil“:',
      '…, weil [wer|ich] [wann|heute] [wo|zu Hause] [was|Nudeln] [tun|esse].',
      'Bis zum [wo|Wo] ist die Reihenfolge gleich.',
    ],
    limit: 'Im Deutschen darf der Ort nach dem Verb stehen, hier nicht.',
    bad: '我=wǒ=wer 吃=chī=tun 面=miàn=was 在家。=zài_jiā=wo',
    good: '我=wǒ=wer 在家=zài_jiā=wo 吃=chī=tun 面。=miàn=was',
    why: 'Der Ort, an dem etwas passiert, gehört vor das Verb.',
    exs: [
      [
        '爸爸=bàba=wer 早上=zǎoshang=wann 在公司=zài_gōngsī=wo 喝=hē=tun 咖啡。=kāfēi=was',
        '[wer|Papa] [tun|trinkt] [wann|morgens] [wo|in der Firma] [was|Kaffee].',
      ],
      [
        '孩子们=háizimen=wer 晚上=wǎnshang=wann 在家=zài_jiā=wo 看=kàn=tun 书。=shū=was',
        '[wer|Die Kinder] [tun|lesen] [wann|abends] [wo|zu Hause] [was|Bücher].',
      ],
    ],
    quiz: [
      {
        q: '妈妈=māma=wer 明天=míngtiān=wann 在上海=zài_Shànghǎi=wo 买=mǎi=tun 鱼=yú=was',
        de: 'Mama kauft morgen in Shanghai Fisch.',
        alts: ['10234'],
      },
      {
        q: '我=wǒ=wer 晚上=wǎnshang=wann 在家=zài_jiā=wo 学习=xuéxí=tun 中文=Zhōngwén=was',
        de: 'Ich lerne abends zu Hause Chinesisch.',
        alts: ['10234'],
      },
      {
        q: '他们=tāmen=wer 今天=jīntiān=wann 在学校=zài_xuéxiào=wo 吃=chī=tun 饭=fàn=was',
        de: 'Sie essen heute in der Schule.',
        alts: ['10234'],
      },
    ],
  },
  {
    id: 'le',
    title: '了 (le)',
    lead: 'Etwas ist abgeschlossen.',
    hook: 'wie das Perfekt: [wer|Ich] [sig|habe] [was|drei Fische] [tun|gekauft]',
    find: /了/,
    cn: '我=wǒ=wer 买=mǎi=tun 了=le=sig 三条鱼=sān_tiáo_yú=was',
    labels: ['Wer', 'Tun', 'fertig', 'Was'],
    de: [
      ['Ich', 'wer'],
      ['habe', 'sig'],
      ['drei Fische', 'was'],
      ['gekauft', 'tun'],
    ],
    links: [
      [0, 0],
      [1, 3],
      [2, 1],
      [3, 2],
    ],
    rule: 'Hänge [sig|了] direkt an das [tun|Tun]. Es sagt: Die Handlung ist fertig.',
    ana: [
      '[sig|了] wirkt wie das Perfekt:',
      '[tun|kaufen] wird zu [sig|habe] [sig|ge][tun|kauft]',
      '[tun|买] wird zu [tun|买][sig|了]',
      'Das Verb selbst ändert sich nie.',
    ],
    limit: '[sig|了] heißt „fertig“, nicht „früher“. Bei „nicht“ mit [sig|没] fällt es weg.',
    bad: '我=wǒ=wer 没=méi=sig 买=mǎi=tun 了=le=sig 鱼。=yú=was',
    good: '我=wǒ=wer 没=méi=sig 买=mǎi=tun 鱼。=yú=was',
    why: 'Was nicht passiert ist, kann nicht fertig sein.',
    exs: [
      [
        '孩子们=háizimen=wer 吃=chī=tun 了=le=sig 两碗饭。=liǎng_wǎn_fàn=was',
        '[wer|Die Kinder] [sig|haben] [was|zwei Schalen Reis] [tun|gegessen].',
      ],
      [
        '我=wǒ=wer 吃=chī=tun 了=le=sig 饭=fàn=was 就=jiù=no 去。=qù=tun',
        '[wer|Ich] [tun|gehe], sobald [wer|ich] [tun|gegessen] [sig|habe].',
      ],
    ],
    quiz: [
      {
        q: '爸爸=bàba=wer 买=mǎi=tun 了=le=sig 两本=liǎng_běn=was 书=shū=was',
        de: 'Papa hat zwei Bücher gekauft.',
      },
      {
        q: '她=tā=wer 喝=hē=tun 了=le=sig 一杯=yī_bēi=was 茶=chá=was',
        de: 'Sie hat eine Tasse Tee getrunken.',
      },
    ],
  },
  {
    id: 'mei',
    title: '不 oder 没',
    lead: 'Zwei Wörter für „nicht“.',
    hook: '[sig|不]: ich will nicht. [sig|没]: es ist nicht passiert',
    find: /没|不/,
    cn: '我=wǒ=wer 昨天=zuótiān=wann 没=méi=sig 喝=hē=tun 酒=jiǔ=was',
    labels: ['Wer', 'Wann', 'nicht', 'Tun', 'Was'],
    de: [
      ['Ich', 'wer'],
      ['habe', 'no'],
      ['gestern', 'wann'],
      ['keinen', 'sig'],
      ['Alkohol', 'was'],
      ['getrunken', 'tun'],
    ],
    links: [
      [0, 0],
      [1, 2],
      [2, 3],
      [3, 5],
      [4, 4],
    ],
    rule: '[sig|没] verneint, was passiert ist oder was man hat. [sig|不] verneint Gewohnheiten, Wünsche und Eigenschaften.',
    ana: [
      '[sig|不] passt zu „[wer|ich] [tun|trinke] [sig|nicht]“.',
      '[sig|没] passt zu „[wer|ich] habe [sig|nicht] [tun|getrunken]“.',
      'Merkhilfe: Steht im Deutschen „habe … nicht“, nimm [sig|没].',
    ],
    limit: '有 („haben“) wird nie mit 不 verneint.',
    bad: '我=wǒ=wer 不=bù=sig 有=yǒu=tun 时间。=shíjiān=was',
    good: '我=wǒ=wer 没=méi=sig 有=yǒu=tun 时间。=shíjiān=was',
    why: '有 und 没 gehören immer zusammen: 没有.',
    exs: [
      [
        '他=tā=wer 不=bù=sig 喜欢=xǐhuan=tun 喝=hē=tun 咖啡。=kāfēi=was',
        '[wer|Er] [tun|trinkt] [sig|nicht] gern [was|Kaffee].',
      ],
      [
        '妹妹=mèimei=wer 今天=jīntiān=wann 没=méi=sig 去=qù=tun 学校。=xuéxiào=wo',
        '[wer|Die kleine Schwester] ist [wann|heute] [sig|nicht] [wo|in die Schule] [tun|gegangen].',
      ],
    ],
    quiz: [
      {
        q: '我们=wǒmen=wer 昨天=zuótiān=wann 没=méi=sig 看=kàn=tun 电影=diànyǐng=was',
        de: 'Wir haben gestern keinen Film gesehen.',
        alts: ['10234'],
      },
      {
        q: '我=wǒ=wer 明天=míngtiān=wann 不=bù=sig 去=qù=tun 公司=gōngsī=wo',
        de: 'Ich gehe morgen nicht in die Firma.',
        alts: ['10234'],
      },
    ],
  },
  {
    id: 'de',
    title: '的 (de)',
    lead: 'Verbindet, was zu einem Ding gehört.',
    hook: 'wie das s in: [wer|Mama][sig|s] [was|Fisch]',
    find: /的/,
    cn: '妈妈=māma=wer 的=de=sig 鱼=yú=was',
    labels: ['Wem', 'gehört', 'Was'],
    de: [
      ['Mama', 'wer'],
      ['s', 'sig'],
      ['Fisch', 'was'],
    ],
    links: [
      [0, 0],
      [1, 1],
      [2, 2],
    ],
    rule: 'Erst die Beschreibung, dann [sig|的], dann das [was|Ding]. Das gilt für Besitz und für Eigenschaften.',
    ana: [
      'Bei Namen ist es unser Genitiv-s:',
      '[wer|Mama][sig|s] [was|Fisch] = [wer|妈妈][sig|的][was|鱼]',
      'Auch ein ganzer Satz kann davor stehen, wie bei „der [no|von Oma gekochte] [was|Reis]“.',
    ],
    limit: 'Das Ding steht immer hinten. „Der Fisch von Mama“ gibt es nicht.',
    bad: '鱼=yú=was 的=de=sig 妈妈=māma=wer',
    good: '妈妈=māma=wer 的=de=sig 鱼=yú=was',
    why: 'Falsch herum heißt es: „die Mama des Fisches“.',
    exs: [
      [
        '这=zhè=wer 是=shì=tun 很=hěn=no 好看=hǎokàn=no 的=de=sig 衣服。=yīfu=was',
        '[wer|Das] [tun|ist] ein sehr schönes [was|Kleidungsstück].',
      ],
      [
        '奶奶=nǎinai=wer 做=zuò=tun 的=de=sig 菜=cài=was 很=hěn=no 好吃。=hǎochī=no',
        '[was|Das Essen], [sig|das] [wer|Oma] [tun|kocht], schmeckt sehr gut.',
      ],
    ],
    quiz: [
      { q: '这=zhè=wer 是=shì=tun 我=wǒ=wer 的=de=sig 书包=shūbāo=was', de: 'Das ist meine Schultasche.' },
      {
        q: '爸爸=bàba=wer 的=de=sig 手机=shǒujī=was 在=zài=tun 桌子上=zhuōzi_shang=wo',
        de: 'Papas Handy liegt auf dem Tisch.',
      },
    ],
  },
  {
    id: 'zaehl',
    title: 'Zählwörter',
    lead: 'Zwischen Zahl und Ding steht ein kleines Wort.',
    hook: 'wie: drei [sig|Blatt] [was|Papier]',
    find: /[一两三四五六七八九十几这那][个本条张只件杯碗把口位块]/,
    cn: '三=sān=no 张=zhāng=sig 纸=zhǐ=was',
    labels: ['Zahl', 'Zählwort', 'Was'],
    de: [
      ['drei', 'no'],
      ['Blatt', 'sig'],
      ['Papier', 'was'],
    ],
    links: [
      [0, 0],
      [1, 1],
      [2, 2],
    ],
    rule: 'Nach einer Zahl und nach „dieser“ (这) oder „jener“ (那) folgt ein [sig|Zählwort], erst dann das [was|Ding].',
    ana: [
      'Das kennst du:',
      'drei [sig|Blatt] [was|Papier], zwei [sig|Tassen] [was|Kaffee], fünf [sig|Stück] [was|Kuchen]',
      'Im Chinesischen braucht fast jedes Ding so ein Wort.',
    ],
    limit: 'Auch Dinge, die wir einfach zählen, brauchen eines. Weißt du keines, nimm 个 (gè).',
    bad: '三=sān=no 书=shū=was',
    good: '三=sān=no 本=běn=sig 书=shū=was',
    why: 'Bücher zählt man mit 本. Vor Zählwörtern heißt „zwei“ immer 两, nicht 二.',
    exs: [
      [
        '我=wǒ=wer 要=yào=tun 两=liǎng=no 杯=bēi=sig 茶。=chá=was',
        '[wer|Ich] [tun|möchte] zwei [sig|Tassen] [was|Tee].',
      ],
      [
        '这=zhè=no 件=jiàn=sig 衣服=yīfu=was 太=tài=no 贵=guì=no 了。=le=no',
        'Dieses [was|Kleidungsstück] ist zu teuer.',
      ],
    ],
    quiz: [
      { q: '我=wǒ=wer 有=yǒu=tun 两=liǎng=no 个=gè=sig 孩子=háizi=was', de: 'Ich habe zwei Kinder.' },
      { q: '他=tā=wer 买=mǎi=tun 三=sān=no 条=tiáo=sig 鱼=yú=was', de: 'Er kauft drei Fische.' },
    ],
  },
  {
    id: 'ma',
    title: 'Fragen mit 吗',
    lead: 'Ein Fragezeichen zum Mitsprechen.',
    hook: '[tun|Gehst] [wer|du][sig|?]',
    find: /吗/,
    cn: '你=nǐ=wer 去=qù=tun 北京=Běijīng=wo 吗=ma=sig',
    labels: ['Wer', 'Tun', 'Wohin', 'Frage'],
    de: [
      ['Fährst', 'tun'],
      ['du', 'wer'],
      ['nach Peking', 'wo'],
      ['?', 'sig'],
    ],
    links: [
      [0, 1],
      [1, 0],
      [2, 2],
      [3, 3],
    ],
    rule: 'Nimm einen normalen Satz und hänge [sig|吗] an. Die Reihenfolge bleibt gleich.',
    ana: [
      'Wie eine Frage nur mit der Stimme:',
      '„[wer|Du] [tun|fährst] [wo|nach Peking][sig|?]“',
      '[sig|吗] ist dieses Fragezeichen zum Hören.',
    ],
    limit: 'Steht schon ein Fragewort im Satz (什么, 谁, 哪儿), kommt kein 吗 dazu.',
    bad: '你=nǐ=wer 吃=chī=tun 什么=shénme=was 吗？=ma=sig',
    good: '你=nǐ=wer 吃=chī=tun 什么？=shénme=was',
    why: 'Das Fragewort steht dort, wo die Antwort stehen würde: 你吃什么？ 我吃面。',
    exs: [
      [
        '你=nǐ=wer 会=huì=tun 说=shuō=tun 中文=Zhōngwén=was 吗？=ma=sig',
        '[tun|Kannst] [wer|du] [was|Chinesisch] [tun|sprechen][sig|?]',
      ],
      ['妈妈=māma=wer 在=zài=tun 家=jiā=wo 吗？=ma=sig', '[tun|Ist] [wer|Mama] [wo|zu Hause][sig|?]'],
    ],
    quiz: [
      { q: '你=nǐ=wer 喜欢=xǐhuan=tun 喝=hē=tun 茶=chá=was 吗=ma=sig', de: 'Trinkst du gern Tee?' },
      { q: '他=tā=wer 是=shì=tun 你=nǐ=wer 的=de=no 老师=lǎoshī=was 吗=ma=sig', de: 'Ist er dein Lehrer?' },
    ],
  },
  {
    id: 'bi',
    title: 'Vergleiche mit 比',
    lead: 'Wer ist größer, schneller, teurer?',
    hook: '[wer|Ich] bin [was|größer] [sig|als] [wer|du]',
    find: /比/,
    cn: '我=wǒ=wer 比=bǐ=sig 你=nǐ=wer 高=gāo=was',
    labels: ['Wer', 'als', 'Vergleich', 'Wie'],
    de: [
      ['Ich', 'wer'],
      ['bin', 'no'],
      ['größer', 'was'],
      ['als', 'sig'],
      ['du', 'wer'],
    ],
    links: [
      [0, 0],
      [1, 3],
      [2, 4],
      [3, 2],
    ],
    rule: '[wer|A] [sig|比] [wer|B] und dann die [was|Eigenschaft]. Die Eigenschaft bleibt unverändert, es gibt kein „-er“.',
    ana: [
      '[sig|比] ist unser „als“, nur früher im Satz:',
      'Deutsch: [wer|ich] bin [was|größer] [sig|als] [wer|du]',
      'Chinesisch: [wer|ich] [sig|als] [wer|du] [was|groß]',
    ],
    limit: 'Vor der Eigenschaft steht hier kein 很 („sehr“).',
    bad: '我=wǒ=wer 比=bǐ=sig 你=nǐ=wer 很=hěn=no 高。=gāo=was',
    good: '我=wǒ=wer 比=bǐ=sig 你=nǐ=wer 高。=gāo=was',
    why: 'Für „viel größer“ sagt man 高多了 oder 高得多.',
    exs: [
      [
        '今天=jīntiān=wer 比=bǐ=sig 昨天=zuótiān=wer 热。=rè=was',
        '[wer|Heute] ist es [was|heißer] [sig|als] [wer|gestern].',
      ],
      [
        '飞机=fēijī=wer 比=bǐ=sig 火车=huǒchē=wer 快。=kuài=was',
        '[wer|Das Flugzeug] ist [was|schneller] [sig|als] [wer|der Zug].',
      ],
    ],
    quiz: [
      { q: '哥哥=gēge=wer 比=bǐ=sig 爸爸=bàba=wer 高=gāo=was', de: 'Der große Bruder ist größer als Papa.' },
      { q: '这个=zhège=wer 比=bǐ=sig 那个=nàge=wer 贵=guì=was', de: 'Das hier ist teurer als das dort.' },
    ],
  },
  {
    id: 'guo',
    title: '过 (guo)',
    lead: 'Etwas schon einmal erlebt haben.',
    hook: 'wie: [wer|ich] war [sig|schon einmal] [wo|dort]',
    find: /过/,
    cn: '我=wǒ=wer 去=qù=tun 过=guo=sig 上海=Shànghǎi=wo',
    labels: ['Wer', 'Tun', 'erlebt', 'Wohin'],
    de: [
      ['Ich', 'wer'],
      ['war', 'tun'],
      ['schon einmal', 'sig'],
      ['in Shanghai', 'wo'],
    ],
    links: [
      [0, 0],
      [1, 1],
      [2, 2],
      [3, 3],
    ],
    rule: 'Hänge [sig|过] an das [tun|Tun]. Es zählt die Erfahrung, nicht der Zeitpunkt.',
    ana: [
      '[sig|过] ist unser „[sig|schon einmal]“.',
      '[sig|了] sagt: Das ist erledigt. [sig|过] sagt: Das kenne ich.',
    ],
    limit: 'Verneint wird mit 没, und 过 bleibt stehen (anders als 了).',
    bad: '我=wǒ=wer 不=bù=sig 吃=chī=tun 过。=guo=sig',
    good: '我=wǒ=wer 没=méi=sig 吃=chī=tun 过。=guo=sig',
    why: 'So sagt man: „Das habe ich noch nie gegessen.“',
    exs: [
      [
        '你=nǐ=wer 看=kàn=tun 过=guo=sig 这个=zhège=no 电影=diànyǐng=was 吗？=ma=no',
        '[tun|Hast] [wer|du] diesen [was|Film] [sig|schon einmal] [tun|gesehen]?',
      ],
      [
        '他=tā=wer 没=méi=sig 坐=zuò=tun 过=guo=sig 飞机。=fēijī=was',
        '[wer|Er] ist [sig|noch nie] [was|mit dem Flugzeug] [tun|geflogen].',
      ],
    ],
    quiz: [
      {
        q: '我们=wǒmen=wer 没=méi=sig 去=qù=tun 过=guo=sig 中国=Zhōngguó=wo',
        de: 'Wir waren noch nie in China.',
      },
      {
        q: '她=tā=wer 学=xué=tun 过=guo=sig 中文=Zhōngwén=was',
        de: 'Sie hat schon einmal Chinesisch gelernt.',
      },
    ],
  },
  {
    id: 'dehao',
    title: '得 (de)',
    lead: 'Wie gut oder wie schnell jemand etwas tut.',
    hook: '[wer|er] [tun|spricht] [was|schnell]',
    find: /得(很|真|太|不)/,
    cn: '他=tā=wer 说=shuō=tun 得=de=sig 很快=hěn_kuài=was',
    labels: ['Wer', 'Tun', 'Signal', 'Wie'],
    de: [
      ['Er', 'wer'],
      ['spricht', 'tun'],
      ['sehr schnell', 'was'],
    ],
    links: [
      [0, 0],
      [1, 1],
      [2, 2],
      [3, 2],
    ],
    rule: 'Hinter das [tun|Tun] kommt [sig|得], danach die [was|Bewertung].',
    ana: [
      'Die Reihenfolge ist wie im Deutschen:',
      '[wer|er] [tun|spricht] [was|sehr schnell]',
      'Nur der Klebstoff [sig|得] kommt dazwischen.',
    ],
    limit: '„nicht gut“ steht bei der Bewertung, nicht vor dem Verb.',
    bad: '我=wǒ=wer 不=bù=no 说=shuō=tun 得=de=sig 好。=hǎo=was',
    good: '我=wǒ=wer 说=shuō=tun 得=de=sig 不好。=bù_hǎo=was',
    why: 'Verneint wird, wie gut es ist, nicht das Tun.',
    exs: [
      [
        '妹妹=mèimei=wer 跑=pǎo=tun 得=de=sig 真快！=zhēn_kuài=was',
        '[wer|Die kleine Schwester] [tun|rennt] [was|wirklich schnell]!',
      ],
      [
        '我=wǒ=wer 昨天=zuótiān=wann 睡=shuì=tun 得=de=sig 很好。=hěn_hǎo=was',
        '[wer|Ich] habe [wann|gestern] [was|sehr gut] [tun|geschlafen].',
      ],
    ],
    quiz: [
      { q: '你=nǐ=wer 说=shuō=tun 得=de=sig 很好=hěn_hǎo=was', de: 'Du sprichst sehr gut.' },
      { q: '雨=yǔ=wer 下=xià=tun 得=de=sig 很大=hěn_dà=was', de: 'Es regnet sehr stark.' },
    ],
  },
  {
    id: 'ba',
    title: '把 (bǎ)',
    lead: 'Du machst etwas mit einer bestimmten Sache.',
    hook: 'wie: Mach [sig|die] [was|Tür] [wo|zu]',
    find: /把(?![伞刀椅])/,
    cn: '妈妈=māma=wer 把=bǎ=sig 米=mǐ=was 放=fàng=tun 在桌子上=zài_zhuōzi_shang=wo 了=le=sig',
    labels: ['Wer', 'Signal', 'Was', 'Tun', 'Wohin', 'fertig'],
    de: [
      ['Mama', 'wer'],
      ['hat', 'sig'],
      ['den Reis', 'was'],
      ['auf den Tisch', 'wo'],
      ['gestellt', 'tun'],
    ],
    links: [
      [0, 0],
      [1, 2],
      [2, 2],
      [3, 4],
      [4, 3],
      [5, 1],
    ],
    rule: '[sig|把] kündigt an, womit etwas geschieht. Danach kommen [was|Was], [tun|Tun] und das [wo|Ergebnis].',
    ana: [
      '[sig|把] macht den Job von „den“:',
      '[wer|Mama] stellt [sig|den] [was|Reis] [wo|auf den Tisch].',
      'Und das Ergebnis klingt wie unsere Vorsilben:',
      '[was|den Fisch] [wo|auf][tun|essen], [was|die Tür] [wo|zu][tun|machen]',
    ],
    limit: 'Nach dem [tun|Tun] muss noch etwas folgen, meist ein [wo|Ergebnis].',
    bad: '我=wǒ=wer 把=bǎ=sig 鱼=yú=was 买。=mǎi=tun',
    good: '我=wǒ=wer 把=bǎ=sig 鱼=yú=was 买=mǎi=tun 回来=huílai=wo 了。=le=sig',
    why: 'Oben fehlt, was mit dem Fisch am Ende ist.',
    exs: [
      [
        '爸爸=bàba=wer 把=bǎ=sig 鱼=yú=was 吃=chī=tun 完=wán=wo 了。=le=sig',
        '[wer|Papa] [sig|hat] [sig|den] [was|Fisch] [wo|auf][tun|gegessen].',
      ],
      [
        '请=qǐng=no 把=bǎ=sig 门=mén=was 关=guān=tun 上。=shang=wo',
        'Bitte [tun|mach] [sig|die] [was|Tür] [wo|zu].',
      ],
    ],
    quiz: [
      {
        q: '我=wǒ=wer 把=bǎ=sig 书=shū=was 放=fàng=tun 在桌子上=zài_zhuōzi_shang=wo 了=le=sig',
        de: 'Ich habe das Buch auf den Tisch gelegt.',
      },
      {
        q: '他=tā=wer 把=bǎ=sig 手机=shǒujī=was 忘=wàng=tun 在家=zài_jiā=wo 了=le=sig',
        de: 'Er hat das Handy zu Hause vergessen.',
      },
    ],
  },
]
/** Themengebiete in Lernreihenfolge; die Lektionen folgen derselben Ordnung. */
export const TOPICS: { id: string; title: string; sub: string; ids: string[] }[] = raw.topics
export const STAGES = { 1: 'Grundlagen', 2: 'Aufbau', 3: 'Fortgeschritten' } as const
const NEW = new Map(raw.lessons.map((l) => [l.id, { ...l, find: new RegExp(l.find) } as unknown as Lesson]))
export const LESSONS: Lesson[] = raw.topics.flatMap((t) =>
  t.ids.map(
    (id) =>
      NEW.get(id) ?? {
        ...OLD.find((l) => l.id === id)!,
        st: ((t as { old?: Record<string, number> }).old?.[id] ?? 1) as 1 | 2 | 3,
      },
  ),
)
/** Vom Wort im Text zur passenden Lektion. */
export const WORD: Record<string, string> = Object.fromEntries(
  Object.entries({
    le: '了',
    ba: '把',
    de: '的',
    ma: '吗',
    bi: '比',
    guo: '过',
    mei: '没 不 没有',
    dehao: '得',
    zaehl: '本 个 条 件 张 只 杯 位',
    shi: '是',
    hen: '很',
    you: '有',
    zaiort: '在',
    wfrage: '什么 谁 哪儿 哪 哪里',
    ne: '呢',
    haishi: '还是',
    ba2: '吧',
    zenme: '怎么 为什么',
    duoda: '多少 几',
    rhetorik: '难道',
    bie: '别',
    huineng: '会 能 可以',
    yaoxiang: '要 想',
    dei: '应该 必须 不用',
    yuanyi: '敢 肯 愿意',
    zhege: '这 那 这个 那个 这些 那些',
    zahlen: '万 千 百 亿',
    erliang: '两',
    ort: '上 下 里 旁边 后面 前面 下面 上面',
    menge: '一点儿 一些',
    ungefaehr: '左右 大概',
    mei2: '每',
    di: '第',
    men: '们',
    zai: '正在',
    zhe: '着',
    kuaiyao: '快要 就要',
    mal: '次 遍 一下',
    vorher: '以前 以后 时候',
    jiucai: '就 才',
    xianzai: '先 然后',
    qilai: '起来',
    jieguo: '完 见 到',
    laiqu: '来 去',
    yiyang: '一样',
    zui: '更 最',
    yuelai: '越 越来越',
    xiang: '像 好像',
    bei: '被',
    rang: '让 叫',
    lian: '连',
    gen: '跟 和',
    gei: '给',
    congdao: '从',
    li: '离',
    wang: '往 向 朝',
    dui: '对',
    weile: '为了 为',
    yong: '用',
    guanyu: '关于 至于 根据',
    chule: '除了',
    yedou: '也 都',
    zaiyou: '还 再 又',
    tai: '太 非常 真 有点儿',
    chang: '常常 经常 总是 从来 有时候',
    di4: '地',
    teilchen: '啊 嘛 呗',
    yinwei: '因为 所以',
    suiran: '虽然 但是 可是',
    ruguo: '如果 要是',
    zhiyao: '只要 只有',
    budan: '不但 而且',
    yibian: '一边',
    huozhe: '或者',
    buguan: '不管 无论',
    jishi: '即使 就算',
    jiran: '既然 于是 因此',
    chufei: '除非 否则 不然',
    yuqi: '与其 不如 宁可',
    zhi1: '之',
    er: '而',
    yu2: '于',
    suo: '所',
    yi3: '以 以便 以免',
    jiang: '将 则',
    befehl: '请',
  }).flatMap(([id, w]) => w.split(' ').map((z) => [z, id])),
)
export type Tk = { z: string; y: string; c: Role; e: string }
export const toks = (s: string): Tk[] =>
  s.split(' ').map((x) => {
    const [a, y, c] = x.split('='),
      m = /^(.*?)([。，？！]*)$/.exec(a)!
    return { z: m[1], y: (y ?? '').replace(/_/g, '\u00a0'), c: (c in ROLES ? c : 'no') as Role, e: m[2] }
  })
export const rich = (s: string): (string | [Role, string])[] =>
  s
    .split(/(\[\w+\|[^\]]+\])/)
    .filter(Boolean)
    .map((x) => {
      const m = /^\[(\w+)\|([^\]]+)\]$/.exec(x)
      return m ? [(m[1] in ROLES ? m[1] : 'no') as Role, m[2]] : x
    })
