'use strict';

// English word lists. COMMON_WORDS is roughly ordered by frequency:
// the first 200 are the "Top 200" pool, the whole list is "Top 1000".
// EXTRA_WORDS adds real words that only use a few keys, so row and hand
// drills have enough variety. Drills pick from both lists by filtering letters.

const COMMON_WORDS = (`
the be of and a to in he have it that for they with as not on she at by this we you do but
from or which one would all will there say who make when can more if no man out other so what
time up go about than into could state only new year some take come these know see use get like
then first any work now may such give over think most even find day also after way many must
look before great back through long where much should well people down own just because good
each those feel seem how high too place little world very still nation hand old life tell write
become here show house both between need mean call develop under last right move thing general
school never same another begin while number part turn real leave might want point form off child
few small since against ask late home interest large person end open public follow during present
without again hold govern around possible head consider word program problem however lead system
set order eye plan run keep face fact group play stand increase early course change help line
city country power water food money story young week month night side company kind question
area family study book job business issue member lot car student room level mother father
case friend government light hour body name team minute idea kid parent
others office door health art war history party result morning reason research girl guy moment
air teacher force education foot boy age policy music market sense service law bed field
paper report letter decision street rate death hope view model voice table court land
sure try often let put mind start bring happen sit lose pay
meet include continue learn understand watch stop create speak read spend grow
offer remember love wait serve die send expect build stay fall cut reach kill remain suggest
raise pass sell require decide pull break return explain carry walk talk agree hear win support
add produce eat cover catch draw choose cause listen enjoy push avoid receive allow
better best big black blue bright brown clean clear close cold common cool dark dead deep dear
different difficult dry easy empty fair fast fine free fresh full glad green happy hard heavy
hot huge important loud low main major modern natural nice
poor pretty quick quiet ready red rich short simple single slow soft special strong
sweet tall thin tiny true warm weak whole wide wild wrong yellow able actual afraid
always already almost away below beside perhaps quite rather really soon together today
tomorrow yesterday tonight maybe once twice either neither enough instead later inside outside
above across along among behind beyond near toward until upon within though although
unless whether whose whom why yet ago ever anyone anything everyone everything someone
something nothing nobody somewhere anywhere everywhere nowhere himself herself itself myself
yourself ourselves themselves
animal answer apple arm army baby bag ball bank bar base basket bath beach bear beat bell
bird birth bit blood board boat bone border bottle bottom box brain branch bread bridge brother
building bus button cake camera camp capital captain card care cat center chain chair chance
character charge chicken church circle class clock cloth cloud club coast coat coffee coin color
corner cost cotton count cow crowd cup current dance date daughter desk dinner dog dollar dream
dress drink drive driver dust earth edge effect egg energy engine evening event example exercise
farm feeling fight figure film fire fish flag floor flower fly forest fruit future game
garden gas gate glass gold grass ground guard guess guest hair half hall hat heart heat hill hole
horse hotel ice image island jacket joke judge key kitchen knee knife lady lake language lawyer
leg lesson library lift limit lip list machine magazine map mark match meal meat metal middle
milk mirror mountain mouse mouth movie nature neck news noise nose note ocean oil page pain
paint pair park path peace pen pencil phone piano picture piece pig pilot pipe plane plant plate
pocket poem police pool post pot potato pound prize queen race radio rain range rest rice ring
river road rock roof root rope round rule salt sand scale science sea season seat secret seed
shape share sheep sheet shelf ship shirt shoe shop shoulder sign silver sister size skin sky
sleep smile smoke snow soldier son song sound soup space speed spirit sport spring square stage
star station step stick stone store storm stream style sugar summer sun surface switch tail task
taste tax tea test text thank theory throat ticket tie tiger tool tooth top topic touch tour
town toy track trade train travel tree trip truck trust truth tube uncle unit valley value
village visit wall wave weather wedding weight wheel wind window wine winter wire wood worker
yard zone
accept account achieve action active activity address admit adult advice affect afford agency
agent agreement ahead aim alive amount analysis ancient anger angle announce annual
apart apply approach approve argue arrive article artist aspect assume attack attempt attend
attention audience author available average award aware balance band battle beauty
behavior belief benefit bill billion blame block blow brief budget burn buy campaign
cancer candidate career cell century certain chapter check choice citizen civil claim
climb coach collect college comfort commit community compare complete computer concern
condition conference congress contain content control cook copy correct couple cream credit
crime crisis critic culture customer cycle damage deal debate decade defense degree demand
deny depend describe design detail device diet direct direction discover discuss disease
doctor drop economy effort election element employee enemy enter entire environment escape
establish evidence exactly exist expert express factor fail faith fear federal
fill final finger finish firm focus foreign forget former forward frame function fund gain
garage gather gift goal grade growth gun hang hit honor hospital host housing
human hundred hunt ignore imagine impact improve income indeed indicate industry inform
initial injury insist instance item join journey jump justice kick knowledge label lack laugh
launch layer least leader legal length less lie likely link loan local lock loss
manage manner material matter measure media medical memory mention message method
military million minor miss mission mix motion movement murder native network
nor normal notice novel obvious occur officer official operate option organize original
owner pack partner pattern perform period permit phase physical pick plenty pole
popular population position positive potential pressure price print private process
product profit project promise proper protect prove provide purpose quality quarter
react realize recent record reduce reflect region relate release rely
remove repeat replace reply represent request resource respond response rise risk role sample
save scene score search second section security select senior series serious settle several
shake sharp shoot shot sight signal similar sing skill smell society solution sort source
southern speech spot staff standard stare statement status stock strategy stress structure
stuff subject success suffer supply surprise survey sweep swim symbol target teach
technology tend term terrible thought threat throw title total tough tradition
treat trial trouble type typical useful usual various victim violence vote wage wash
waste weapon wear west western wife wish wonder worry worth writer
`).trim().split(/\s+/);

const EXTRA_WORDS = (`
as ask all add ads dad fad fall flask glass half lad sad salad shall has had hall gas jag lag
flag dash lash gash ash alas alfalfa salsa gala gall hash lass sash slash flash glad lads flags
asks falls halls gags hags dads fads sags shag slag adds flasks salads gaff gaffs
we were you your our out put pot top tip toy try type tree wire tire pipe ripe rope pure power
tower quite quiet query pretty property territory report require equity priority proper output
route trip tour write writer yet wet worry utter otter poetry pottery repeat retire rotate tutor
typewriter wiper puppet pepper paper prior prop poet purity terror treaty trot trout true tropic
quote quota quit equip err eye tie toe pie pit pity pew per pert pier riot rip rot row rut rye
wit wipe outer upper uproar weep wept wore wrote typo trio tote tier rower prey pour
troop trooper peer pewter opt wiry witty
can man band black ban cab calm clam sand hand land damn and slam jam ham lamb bank blank flank
snack bald scam mask bask cash van fan nab gab mad bad cad lack back sack hack jack knack slack
small mall ball call clan scan llama banana cabana mamba bang hang fang sang gang zag jazz
slab flab glam nasal canal cabal bands banks hands lands lax max sax fax calls balls
were was as at are after best great street water card cast area base case dress extra fact far
fast gave read rest safe set tax treat war wave west few feed free data date deserve desert
effect face fear garage grade grass award bed bad beef brave cab car care cat crew dear deer
drag draw dread ease east eat edge exact excess fade fat feet garbage regard reward saw scare
sea seat secret see star start state stare swear sweat tea tear test text trade vast verse
wage ward wear web zebra cedar crater debt decrease defeat degrade estate react starve
streets wages waste tread sweater barter cadet abstract craft draft target
you him look only oil pink union million opinion hook holy join kill hill in on no my up hum
pin pull junk lump moon noon mom poll pony puppy yolk ink ion kin link lion loop milk mink monk
nip nil onion pill plum plump pool polo hymn hop hulk hunk jumpy kimono limp lip mill minimum
nylon oh ohm oily phony pop pun yup unholy hip hippo hilly homy imply ploy lymph lumpy pumpkin
mop nun pip poppy puny yummy unpin
saga sagas gad
hullo jolly holly hull lull null pulp pupil polio hoop hippy lily kilo pup yip poly lollipop
hookup lookup uphill joy pulpy
inn kiln pinion minion opium mummy hominy nook oink imp moo noun mono loin homily monopoly
unhook kink junky
city laugh down turn form both worm spent visit socks girl right eight usual
problem visual bicycle emblem rich panel signal title torn
`).trim().split(/\s+/).filter(w => /^[a-z]+$/.test(w));
