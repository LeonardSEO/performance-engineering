// Task prose selects skills. Attached code can resolve an ambiguous symptom,
// but cannot activate a request or veto a platform explicitly selected in prose.
const symptom =
  /\b(?:slow(?:er|est|ly|down|downs|ing)?|sluggish|lag(?:gy|s|ging)?|freez(?:e|es|ing)|frozen|unresponsive|stutter\w*|hangs?|jank\w*|stall\w*|bottleneck\w*|latenc\w*|time[ -]?outs?|times? out|too high|too (?:long|large|big|much)|tak(?:e|es|ing) (?:so |too |a )?long|takes? forever|traag\w*|trag(?:e|er)|langza\w*|stroef|hapert?|haper\w*|loopt vast|loopt steeds vast|blijft (?:hangen|laden|draaien)|reageert (?:niet|laat)|vertraging\w*|sneller|versnel\w*|te lang|duurt (?:deze |dit |de )?(?:\w+ )?(?:veel |te |zo )?lang|loopt achter|schokt|schokkerig|bevriest|te groot|te zwaar|te veel geheugen)\b/i;
const duration =
  /\b(?:takes?|wait(?:ing)?|loads? in|costs?|duurt|loopt al|wacht\w*|pas na|kost|laadt in|binnen|moet ik)\s+(?:about |over |ruim )?\d+(?:[.,]\d+)?\s*(?:ms|s|seconds?|seconden?|sec|minutes?|minuten?)\b/i;
const optimization =
  /\b(?:\d+\s*(?:x|×|keer)\s*(?:faster|speedup|sneller)|performance|optimi[sz]\w*|optimalis\w*|prestatie(?:s|problemen)?|profiling|profileren|profileer|profiler|speed (?:[\w-]+ ){0,4}up|improve (?:the )?speed|make .{0,60}faster|speed regression|snelheid|laadtijd\w*|versnellen|reduce (?:cpu|memory|(?:the number of )?(?:queries|requests)|load time|(?:react )?re-?renders?)|verlaag (?:cpu|geheugen|laadtijd))\b/i;
const metric =
  /\b(?:p(?:50|75|90|95|99)(?:\.\d+)?|fps|lcp|ttfb|tti|core web vitals|pagespeed|lighthouse|layout shifts?|lay-?outverschuiving\w*|long (?:animation frames?|tasks?)|frame drops?|drop(?:s|ped|ping)? frames?|bundle size|bundelgrootte|cold starts?|n\+1|query plan|execution plan|explain analyze|pg_stat_statements|queryplan\w*|index scan|table scan|lock contention|pool (?:exhaustion|saturation)|memory (?:leaks?|growth|pressure)|heap (?:growth|snapshots?|dump)|out of memory|detached dom|retained (?:objects|memory)|geheugenlek\w*|geheugengroei|geheugen(?:gebruik)? (?:blijft groeien|groeit|stijgt|neemt toe)|geheugendruk|waterfalls?|verzoekwaterval|layout thrashing|overfetching|render[ -]blocking|scheduler\.yield|garbage collection)\b/i;
const technique =
  /\b(?:prefetch\w*|lazy[ -]?(?:load\w*|laden)|responsive images?|afbeeldingscompressie|bfcache|back.?forward cache|etag|cache-control|brotli|srcset|font-display|code[ -]splitting|cache (?:miss\w*|hits?|stampede|invalidation)|cachestampede|http cach\w*|virtua(?:li[sz]\w*|liseer\w*) (?:a |the |de )?(?:list\w*|table\w*|rows?|lijst\w*|tabel\w*)|optimistic (?:ui|update\w*|save|feedback|toggle|preference)|optimistisch\w* (?:opslaan|wijzig\w*)|out of order|omgekeerde volgorde|respond immediately|immediate feedback|directe feedback|improve cach(?:ing|e)|duplicate requests?|dubbele (?:aanvragen|verzoeken|aanroepen)|independent(?:ly)? (?:ready|load\w*)|while optional|optionele .{0,32}(?:laden|wacht\w*)|paralleliz\w* requests|dedup\w* requests)\b/i;
const testing =
  /\b(?:benchmarks?|benchmarking|benchmarken|load[ -]?test\w*|belastingtest\w*|belastingstest\w*|stresstest\w*|stress test\w*|k6|autocannon|wrk|(?:performance|latency|regression|bundle|prestatie|laadtijd)[ -]?budget\w*|regression guard|regressietest voor prestaties|compare .{0,50}before and after|voor- en nameting\w*|percentiles?|percentielen|synthetic (?:test|run|comparison)\w*)\b/i;
const docs =
  /\b(?:readme|documentation|spelling|typo|punctuation|licen[cs]e|documentatie|spelfout\w*|interpunctie|translate|vertaal|vertaling|glossary|changelog|release notes|woordenlijst|correct the grammar)\b/i;
const unrelated =
  /\b(?:pitch deck|performance review (?:of |for )?(?:an? |the |our )?(?:employee|staff|team member)|employee performance|sales performance|performance art|performance review (?:deck|presentation)|performance of .{0,24}(?:agencies|staff|employees)|musical performance|sportprestaties|functioneringsgesprek|prestaties van medewerkers|slow motion video|slow burn|slow cooker|(?:animation|animatie).{0,32}(?:move slower|langzamer bewegen)|npm cache|pip cache|yarn cache|git cache|package[ -]manager cache|clear (?:the |my )?(?:browser )?cache|cache (?:legen|wissen)|lighthouse (?:logo|on the coast|keeper|tower)|vuurtoren|python classmethod)\b/i;

function task(prompt) {
  // Desktop clients can put attachment names in front of the actual request.
  if (/^\s*#{1,4} (?:Files pasted by the user|Attached files)\b/i.test(prompt)) {
    const marker = /^#{1,4} (?:My request(?: for Codex)?|Mijn verzoek):?\s*/im.exec(prompt);
    if (marker) prompt = prompt.slice(marker.index + marker[0].length);
  }
  const sections = prompt.split(
    /^(?:FILE\s+\S+|diff --git\s|\*\*\* Begin Patch|The complete fixture source follows|#{1,4} (?:Files pasted|Attached files))/im,
    1
  );
  const source = prompt.slice(sections[0].length);
  const clean = sections[0]
    .replace(
      /\b(?:does not|doesn['’]t|not) (?:respond(?:ing)?|reacting)\b|\breageert niet(?: meer)?\b/gi,
      'unresponsive'
    )
    .replace(/\b(?:optimaliseer|versnel|verbeter) geen\b[^.!?;\n,]*/gi, ' ')
    .replace(/\x60{3}[\s\S]*?(?:\x60{3}|$)/g, '\n')
    .replace(/^>[^\n]*/gm, '');
  const excluded = [];
  const text = clean
    .replace(
      /\b(?:do not\b|don['’]t|never\b|avoid\b|exclude\b|except\b|without\b|ignore\b|no (?:changes? to|performance (?:work|fixes|changes|optimization\w*))|stop (?:showing|suggesting|recommending)\b|not (?:the )?|niet (?:de |aan |in )?|geen |zonder |behalve |blijf weg van |negeer )(?:(?!\b(?:but|instead|maar|wel)\b)[^.!?;\n,])*/gi,
      (part) => {
        if (
          /^(?:not |niet )?(?:responding|reageren)|^niet (?:meer )?(?:reageert|reageren|responsief)|^not responsive/i.test(
            part
          )
        )
          return 'unresponsive';
        // Keep the symptom in “reageert niet” at the end of a clause.
        if (part.trim().toLowerCase() === 'niet') return part;
        excluded.push(part);
        return ' ';
      }
    )
    .replace(/[ \t]+/g, ' ')
    .split(/(?<=[.!?;\n])\s+/)
    .filter((clause) => !unrelated.test(clause))
    .join(' ');
  return { text, source, excluded: excluded.join(' ') };
}

const native =
  /\b(?:react[ -]?native|expo(?: go)?|hermes|turbo.?module|native startup|js.?thread|ui.?thread|flatlist|flashlist)\b/i;
const web =
  /\b(?:react dom|next\.?js|web(?:site|app)?|browser|dom|css|html|lcp|cls|inp|bfcache|pagespeed|lighthouse|nuxt|angular|vue|svelte)\b/i;
const database =
  /\b(?:database\w*|sql|postgres\w*|mysql|query|queries|queryplan\w*|n\+1|orm|ef core|prisma|index(?:es)?|indexen|join\w*|locking|locks?|deadlock\w*|explain analyze|pg_stat_statements|table scan)\b/i;
const server =
  /\b(?:api\w*|endpoint\w*|connection pool|backend|redis|service|server(?:less)?(?! order\b)|ttfb|node\.?js|azure functions?|dotnet|microservice\w*|cold start\w*|throughput|pool wait|thread starvation|wachtrij\w*)\b|\.net\b/i;
const memory =
  /\b(?:memory|heap|leak\w*|oom|ram usage|garbage collection|gc pauses?|retained objects|detached (?:nodes|dom)|geheugen\w*|allocati\w*)\b/i;
const data =
  /\b(?:waterfall\w*|prefetch\w*|dedup\w*|out.of.order|stale|verouderd\w*|tenant\w*|request\w*|data load|fetch\w*|overfetch\w*|polling|verzoek\w*|omgekeerde volgorde|two tabs|two writers|account switch\w*|switch accounts|personalized|data ophalen|paginering|pagination|dubbele (?:aanroepen|aanvragen)|rate limit\w*|backpressure|retry storm|429)\b/i;
const feedback =
  /\b(?:optimistic\w*|optimistisch\w*|toggle\w*|button\w*|click\w*|taps?|sav(?:e|ing)\w*|progress|feedback|rollback|opslaan|opgeslagen|voortgang|knop\w*|klikken|autosave|upload\w*|acknowledg\w*|respond immediately|direct reageren|pending save)\b/i;
const asset =
  /\b(?:lcp|images?|hero|fonts?|bundle\w*|bundel\w*|stylesheet\w*|third.party|compress\w*|resource\w*|afbeelding\w*|foto\w*|img|lazy[ -]?(?:load\w*|laden)|srcset|brotli|font-display|code[ -]splitting|unused (?:javascript|js|css)|ongebruikte (?:javascript|js|css)|lettertype\w*|render[ -]blocking|cdn|preload\w*|jpeg|avif|webp|woff2?)\b/i;
const delivery =
  /\b(?:http cach\w*|cache-control|etag|if-none-match|last-modified|immutable|revalidation|304)\b/i;
const readiness =
  /\b(?:skeleton\w*|shell|full.page|cold navigation|progressive|loading screen|page chrome|laadscherm\w*|bfcache|back.?forward cache|while optional|optional (?:reports?|panels?|sections?)|optionele|blijft laden|onvolledig\w*|blank (?:page|screen)|wit scherm|lege pagina|primary content|hoofdinhoud|secties|direct navigation)\b/i;
const render =
  /\b(?:main.thread|layout|lay-?outverschuiving\w*|paint\w*|animati\w*|motion|scroll\w*|jank\w*|dom|long (?:task\w*|animation frames?)|rendering|scheduler\.yield|virtuali\w*|typing|typen|invoer|toetsenbord|input delay|inp|cls|fps|frames?|framerate|frametime|canvas|grafiek\w*|freez\w*|frozen|loopt vast|bevriest|stutter\w*|change detection|reflow|schokt|schokkerig)\b/i;
const react =
  /\b(?:react|next\.?js|hydration|hydratie|suspense|server component\w*|re-?renders?|memoization|usememo|react profiler)\b/i;

export function routePrompt(prompt, stack = 'unknown') {
  if (typeof prompt !== 'string' || prompt.length > 256 * 1024) return [];
  const { text, source, excluded } = task(prompt);
  const opening = text.trim().split(/\n\s*\n/, 1)[0];
  if (
    !opening ||
    (docs.test(opening) &&
      !/\b(?:implement\w*|runtime|profiler|fix (?:the )?(?:app|page|api))\b/i.test(opening))
  )
    return [];
  const technical = metric.test(text) || technique.test(text) || testing.test(text);
  const ambiguous =
    /\b(?:cls|inp)\b/i.test(text) &&
    !/\b(?:python|variable|argument|classmethod|parameter|variabele|class method)\b/i.test(text) &&
    (/\b(?:INP|CLS)\b/.test(text) || webContext(text));
  const startup =
    /\b(?:startup|opstart\w*)\b/i.test(text) &&
    (native.test(text) || /\b(?:app|application|time|tijd|launch|bundle|starttijd)\b/i.test(text));
  const profile =
    /\bprofile (?:the |this |our |a )?(?:react|next|app|api|cpu|memory|render|server|page|database|scroll|heap|query)\b/i.test(
      text
    ) && !/\b(?:profile page|profile picture)\b/i.test(text);
  const timed =
    duration.test(text) &&
    /\b(?:app|dashboard|load\w*|api|page|pagina|query|server|scherm|website|laden|laad\w*|open\w*|opslaan|request\w*|response|imports?|click\w*|knop|search|zoek\w*|resultaten)\b/i.test(
      text
    );
  if (
    !(technical || symptom.test(text) || optimization.test(text) || ambiguous || startup || profile || timed)
  )
    return [];

  const scores = new Map();
  const hit = (ok, name, score) => {
    if (ok) scores.set(name, score);
  };
  const isNative = native.test(text) && !/\b(?:react native web|expo web)\b/i.test(text);
  const useNative =
    isNative ||
    (!native.test(excluded) &&
      !web.test(text) &&
      !react.test(text) &&
      !asset.test(text) &&
      !server.test(text) &&
      !database.test(text) &&
      !testing.test(text) &&
      (typeof stack === 'function' ? stack() : stack) === 'native');
  const db = database.test(text);
  const hasData = data.test(text);
  const hasFeedback = feedback.test(text);
  const hasMemory = memory.test(text);
  const api =
    server.test(text) &&
    !(
      /\b(?:two tabs|optimistic|out of order)\b/i.test(text) &&
      !/\b(?:endpoint|api|backend|ttfb|throughput)\b/i.test(text)
    );
  const caches = /\bcach(?:e\w*|ing)\b/i.test(text) && !delivery.test(text);
  hit(testing.test(text), 'performance-testing', 100);
  hit(hasMemory, 'memory-performance', 95);
  hit(useNative, 'react-native-performance', 90);
  hit(
    db &&
      (!api ||
        ((!hasData || /\bn\+1\b/i.test(text)) && !caches) ||
        /\b(?:query plan|index|sql|postgres\w*|explain)\b/i.test(text)),
    'database-performance',
    82
  );
  hit(api || (db && /\b(?:n\+1|pool|stampede)\b/i.test(text)), 'backend-performance', 75);
  const longTasks = /\blong tasks?\b/i.test(text);
  hit(hasFeedback && !longTasks, 'doherty-threshold', 70);
  hit(hasData || caches, 'data-performance', 60);
  hit(readiness.test(text), 'progressive-page-rendering', 65);
  if (!useNative) {
    hit(react.test(text), 'react-performance', 80);
    hit(asset.test(text) || delivery.test(text), 'asset-performance', 72);
    const feedbackOnly =
      !longTasks &&
      hasFeedback &&
      !/\b(?:paint|inp|frames?|framerate|frametime|rendering|main.thread|layout|animation\w*)\b/i.test(text);
    const memoryOnly = hasMemory && !/\b(?:scroll\w*|frames?|framerate|frametime)\b/i.test(text);
    hit(render.test(text) && !feedbackOnly && !memoryOnly, 'rendering-performance', 55);
  }
  // An attachment may clarify a broad web diagnosis. Isolated API names and
  // framework imports never compete with an explicit request.
  if (!scores.size && !useNative && /\b(?:page|web|dashboard|pagina|site)\b/i.test(text)) {
    hit(!asset.test(excluded) && /<(?:img|picture|video)\b/i.test(source), 'asset-performance', 25);
    hit(
      !readiness.test(excluded) && /Promise\.all\s*\([\s\S]{0,512}optional|aria-busy=/i.test(source),
      'progressive-page-rendering',
      20
    );
  }
  if (!scores.size) return ['performance-engineering'];
  return [...scores]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 2)
    .map(([domain]) => domain);
}

function webContext(text) {
  return /\b(?:page|website|web|browser|layout|paint|metric|interaction|score|pagina|interactie|verbeter|reduce)\b/i.test(
    text
  );
}
