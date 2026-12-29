// Was gelernt wird: Regionen, ihre Schritte und in jedem Schritt die Länder.
// Eine Zeile je Land: Kürzel | Name | Hauptstadt | Merkhilfe | andere richtige Schreibweisen, mit Komma getrennt
// Die Kürzel stehen auch in karte.json und im gespeicherten Lernstand. Neue Einträge kommen dort ans Ende (siehe "order").
const REGIONEN=[
{id:'ueberblick',name:'Überblick',schritte:[
['Die Kontinente',`
c-suedamerika|Südamerika||Ein Dreieck, das nach unten spitz zuläuft. Im Norden hängt es an Panama.
c-nordamerika|Nordamerika||Reicht von Kanada bis hinunter nach Panama. Auch Mittelamerika und die Karibik gehören dazu.
c-europa|Europa||Klein und zerklüftet, im Westen von Asien. Die Grenze ist das Uralgebirge mitten in Russland.
c-afrika|Afrika||Direkt unter Europa, nur das Mittelmeer liegt dazwischen. Der Äquator läuft mitten hindurch.
c-asien|Asien||Der größte Kontinent, von der Türkei bis nach Japan.
c-ozeanien|Ozeanien||Australien, Neuseeland und die vielen Inseln im Pazifik.|Australien
c-antarktis|Antarktis||Der weiße Kontinent ganz unten, rund um den Südpol. Hier gibt es keine Länder.`],
['Die Ozeane',`
o-atlantik|Atlantischer Ozean||Zwischen Amerika auf der einen und Europa und Afrika auf der anderen Seite.|Atlantik
o-pazifik|Pazifischer Ozean||Der größte Ozean. Er liegt zwischen Asien und Amerika und ist deshalb auf beiden Seiten der Karte zu sehen.|Pazifik
o-indik|Indischer Ozean||Zwischen Afrika, Indien und Australien.|Indik
o-arktis|Arktischer Ozean||Ganz oben, rund um den Nordpol. Er heißt auch Nordpolarmeer.|Nordpolarmeer,Arktis
o-suedpolar|Südlicher Ozean||Ganz unten, rund um die Antarktis. Er heißt auch Südpolarmeer.|Südpolarmeer,Antarktischer Ozean,Südozean`],
]},
{id:'suedamerika',name:'Südamerika',schritte:[
['Der Norden',`
COL|Kolumbien|Bogotá|Das Eingangstor: das einzige Land Südamerikas mit Küste am Pazifik und an der Karibik.
VEN|Venezuela|Caracas|Rechts neben Kolumbien, mit langer Küste an der Karibik.
GUY|Guyana|Georgetown|Die Länder rechts von Venezuela stehen im Alphabet: Guyana, dann Suriname.
SUR|Suriname|Paramaribo|Das kleinste Land Südamerikas. Rechts daneben liegt Französisch-Guayana, das zu Frankreich gehört.|Surinam
ECU|Ecuador|Quito|Klein, links am Pazifik. Der Name heißt auf Spanisch Äquator, und genau dort liegt es.|Ekuador
PER|Peru|Lima|Unter Ecuador, lang am Pazifik. Hier steht Machu Picchu.`],
['Der Süden',`
BRA|Brasilien|Brasília|Der Riese. Er nimmt fast die halbe Fläche des Kontinents ein.
BOL|Bolivien|Sucre|Mitten im Kontinent, ohne Küste. Es liegt über Paraguay.
PRY|Paraguay|Asunción|Das kleinere Land ohne Küste, eingeklemmt zwischen Bolivien, Brasilien und Argentinien.
URY|Uruguay|Montevideo|U wie unten und am Ufer: Uruguay liegt an der Küste, Paraguay nicht.
ARG|Argentinien|Buenos Aires|Das große, spitz zulaufende Land unter Brasilien, östlich der Anden.
CHL|Chile|Santiago de Chile|Lang und schmal wie eine Chilischote, links an der Küste.`],
]},
{id:'europa',name:'Europa',schritte:[
['Deutschland und Nachbarn',`
DEU|Deutschland|Berlin|Hier startest du. Neun Länder grenzen daran.
AUT|Österreich|Wien|Direkt unter Bayern, wie eine Bratpfanne mit dem Stiel nach links.
CHE|Schweiz|Bern|Links neben Österreich, ohne Meer, mitten in den Alpen.
LIE|Liechtenstein|Vaduz|Winzig, eingeklemmt zwischen der Schweiz und Österreich.
POL|Polen|Warschau|Das große, fast runde Land rechts von Deutschland, mit Küste an der Ostsee.
CZE|Tschechien|Prag|Schiebt sich von rechts wie eine Nase nach Deutschland hinein.|Tschechische Republik
SVK|Slowakei|Bratislava|Rechts an Tschechien. Früher waren beide ein Land, die Tschechoslowakei.
HUN|Ungarn|Budapest|Unter der Slowakei, rechts von Österreich, ohne Meer.
SVN|Slowenien|Ljubljana|Unter Österreich, mit einem ganz kleinen Stück Küste an der Adria.`],
['Der Westen',`
FRA|Frankreich|Paris|Fast ein Sechseck. Die Franzosen nennen ihr Land deshalb „l’Hexagone“.
BEL|Belgien|Brüssel|Zwischen Frankreich und den Niederlanden.
NLD|Niederlande|Amsterdam|Über Belgien, an der Nordsee.|Holland
LUX|Luxemburg|Luxemburg|Winzig, im Dreieck zwischen Belgien, Frankreich und Deutschland.
MCO|Monaco|Monaco|Ein Punkt an der französischen Mittelmeerküste, kurz vor Italien.
GBR|Vereinigtes Königreich|London|Die große Insel links oben, dazu Nordirland. England, Schottland und Wales gehören dazu.|Großbritannien,England,UK
IRL|Irland|Dublin|Die kleinere Insel links von Großbritannien.`],
['Der Norden',`
ISL|Island|Reykjavík|Die Insel weit draußen im Atlantik, Richtung Grönland.
NOR|Norwegen|Oslo|Links außen in Skandinavien, mit tausenden Fjorden.
SWE|Schweden|Stockholm|In der Mitte Skandinaviens, zwischen Norwegen und Finnland.
FIN|Finnland|Helsinki|Rechts außen, direkt neben Russland.
DNK|Dänemark|Kopenhagen|Sitzt oben auf Deutschland. Auch das große Grönland gehört dazu.
EST|Estland|Tallinn|Von oben nach unten stehen die drei im Alphabet: Estland, Lettland, Litauen.
LVA|Lettland|Riga|Das mittlere der drei Länder im Baltikum.
LTU|Litauen|Vilnius|Das unterste der drei Länder im Baltikum, über Polen.`],
['Der Süden',`
ESP|Spanien|Madrid|Der große Block links unten, unter Frankreich.
PRT|Portugal|Lissabon|Der Streifen links an Spanien, am Atlantik.
AND|Andorra|Andorra la Vella|Winzig, in den Bergen zwischen Spanien und Frankreich.
ITA|Italien|Rom|Der Stiefel.
SMR|San Marino|San Marino|Ein Punkt in Italien, oben an der Adriaseite des Stiefels.
VAT|Vatikanstadt|Vatikanstadt|Der kleinste Staat der Welt, mitten in Rom.|Vatikan,Vatikanstaat
MLT|Malta|Valletta|Die kleine Insel unter Sizilien.
CYP|Zypern|Nikosia|Die Insel ganz rechts im Mittelmeer, unter der Türkei. Sie gehört zur EU.`],
['Der Balkan',`
HRV|Kroatien|Zagreb|Sieht aus wie ein offenes Maul, das nach Bosnien schnappt.
BIH|Bosnien und Herzegowina|Sarajevo|Das Dreieck, das in Kroatiens Maul steckt.|Bosnien,Bosnien-Herzegowina
SRB|Serbien|Belgrad|Rechts neben Bosnien, unter Ungarn, ohne Meer.
MNE|Montenegro|Podgorica|Klein an der Adria, zwischen Bosnien und Albanien.
XKX|Kosovo|Pristina|Die kleine Raute unter Serbien.
ALB|Albanien|Tirana|An der Küste über Griechenland, gegenüber vom Absatz des italienischen Stiefels.
MKD|Nordmazedonien|Skopje|Ohne Meer, direkt über Griechenland, zwischen Albanien und Bulgarien.|Mazedonien
GRC|Griechenland|Athen|Ganz unten am Balkan, mit unzähligen Inseln.`],
['Der Osten',`
BGR|Bulgarien|Sofia|Über Griechenland, am Schwarzen Meer. Von unten nach oben: Bulgarien, dann Rumänien.
ROU|Rumänien|Bukarest|Über Bulgarien, rund wie ein Fisch mit der Schnauze am Schwarzen Meer.
MDA|Moldau|Chișinău|Der schmale Keil zwischen Rumänien und der Ukraine.|Moldawien,Republik Moldau
UKR|Ukraine|Kyjiw|Das große Land über dem Schwarzen Meer, rechts von Polen.
BLR|Belarus|Minsk|Über der Ukraine, rechts von Polen, ohne Meer.|Weißrussland
RUS|Russland|Moskau|Das größte Land der Welt, von der Ostsee bis zum Pazifik.`],
]},
{id:'nordamerika',name:'Nordamerika',schritte:[
['Von Kanada bis Belize',`
CAN|Kanada|Ottawa|Der große Norden, mit vielen Inseln Richtung Nordpol.
USA|USA|Washington, D.C.|Unter Kanada. Auch Alaska ganz links oben gehört dazu.|Vereinigte Staaten,Vereinigte Staaten von Amerika,Amerika
MEX|Mexiko|Mexiko-Stadt|Der Trichter unter den USA.
GTM|Guatemala|Guatemala-Stadt|Direkt unter Mexiko, am Pazifik.
BLZ|Belize|Belmopan|Klein, rechts neben Guatemala an der Karibik.`],
['Mittelamerika',`
SLV|El Salvador|San Salvador|Das kleinste Land in Mittelamerika und das einzige dort ohne Karibikküste.
HND|Honduras|Tegucigalpa|Über El Salvador, mit langer Küste an der Karibik.
NIC|Nicaragua|Managua|Das Dreieck unter Honduras, von Küste zu Küste.
CRI|Costa Rica|San José|Schmal, zwischen Nicaragua und Panama. Der Name heißt „reiche Küste“.
PAN|Panama|Panama-Stadt|Liegt quer wie ein S und verbindet Nord- und Südamerika. Hier verläuft der Kanal.`],
['Die großen Karibikinseln',`
CUB|Kuba|Havanna|Die lange Insel unter Florida.
JAM|Jamaika|Kingston|Die kleinere Insel direkt unter Kuba.
HTI|Haiti|Port-au-Prince|Die linke Seite der Insel rechts von Kuba.
DOM|Dominikanische Republik|Santo Domingo|Die rechte, größere Seite derselben Insel wie Haiti.|Dom Rep,Domrep
BHS|Bahamas|Nassau|Die Inselkette über Kuba, rechts von Florida.|Die Bahamas`],
['Die kleinen Karibikinseln',`
KNA|St. Kitts und Nevis|Basseterre|Links oben am Anfang der Inselkette. Von hier geht es im Bogen nach unten.|Saint Kitts und Nevis,St. Kitts
ATG|Antigua und Barbuda|Saint John’s|Rechts neben St. Kitts und Nevis, zwei Inseln.|Antigua
DMA|Dominica|Roseau|In der Mitte des Bogens. Nicht mit der Dominikanischen Republik verwechseln.
LCA|St. Lucia|Castries|Unter Dominica und über St. Vincent.|Saint Lucia,Santa Lucia
VCT|St. Vincent und die Grenadinen|Kingstown|Unter St. Lucia. Merke: L kommt vor V.|Saint Vincent und die Grenadinen,St. Vincent
BRB|Barbados|Bridgetown|Tanzt aus der Reihe: Es liegt allein weiter rechts im Atlantik.
GRD|Grenada|St. George’s|Die letzte kleine Insel des Bogens, über Trinidad.
TTO|Trinidad und Tobago|Port of Spain|Ganz unten, direkt vor der Küste von Venezuela.|Trinidad`],
]},
{id:'asien',name:'Asien',schritte:[
['Der Nahe Osten',`
TUR|Türkei|Ankara|Die Brücke zwischen Europa und Asien, zwischen Schwarzem Meer und Mittelmeer.
SYR|Syrien|Damaskus|Direkt unter der Türkei.
LBN|Libanon|Beirut|Klein am Mittelmeer, zwischen Syrien und Israel.
ISR|Israel|Jerusalem|Der schmale Keil am Mittelmeer, unter dem Libanon.
g-gaza|Gazastreifen||Der schmale Streifen am Mittelmeer, zwischen Israel und Ägypten.|Gaza,Gaza-Streifen
g-west|Westjordanland||Zwischen Israel und Jordanien, westlich vom Fluss Jordan.|Westbank,West Bank
JOR|Jordanien|Amman|Rechts neben Israel. Der Fluss Jordan bildet einen Teil der Grenze.
IRQ|Irak|Bagdad|Zwischen Syrien und dem Iran. Von links nach rechts im Alphabet: Irak, dann Iran.
IRN|Iran|Teheran|Groß, rechts vom Irak, zwischen dem Kaspischen Meer und dem Persischen Golf.`],
['Die Arabische Halbinsel',`
SAU|Saudi-Arabien|Riad|Füllt den größten Teil der Halbinsel.|Saudi Arabien
YEM|Jemen|Sanaa|Unten links auf der Halbinsel, gegenüber von Afrika.
OMN|Oman|Maskat|Unten rechts auf der Halbinsel, am Arabischen Meer.
ARE|Vereinigte Arabische Emirate|Abu Dhabi|Über dem Oman am Persischen Golf. Hier liegt Dubai.|VAE,Emirate
QAT|Katar|Doha|Der kleine Daumen, der in den Persischen Golf ragt.
BHR|Bahrain|Manama|Die winzige Insel links neben Katar.
KWT|Kuwait|Kuwait-Stadt|Klein, ganz oben am Persischen Golf, unter dem Irak.`],
['Kaukasus und Zentralasien',`
GEO|Georgien|Tiflis|Am Schwarzen Meer, direkt unter Russland.
ARM|Armenien|Eriwan|Unter Georgien, ohne Meer, rechts neben der Türkei.
AZE|Aserbaidschan|Baku|Rechts von Armenien, am Kaspischen Meer.
KAZ|Kasachstan|Astana|Das riesige Land unter Russland, das größte der Welt ohne Zugang zum Ozean.
UZB|Usbekistan|Taschkent|Unter Kasachstan, quer durch die Mitte von Zentralasien.
TKM|Turkmenistan|Aschgabat|Unter Usbekistan am Kaspischen Meer, über dem Iran.
KGZ|Kirgisistan|Bischkek|In den Bergen neben China, über Tadschikistan. K liegt über T.|Kirgistan,Kirgisien
TJK|Tadschikistan|Duschanbe|In den Bergen unter Kirgisistan, über Afghanistan.`],
['Südasien',`
AFG|Afghanistan|Kabul|Zwischen dem Iran und Pakistan, ohne Meer.
PAK|Pakistan|Islamabad|Links neben Indien, bis ans Arabische Meer.
IND|Indien|Neu-Delhi|Das große Dreieck, das in den Indischen Ozean ragt.
NPL|Nepal|Kathmandu|Der Riegel zwischen Indien und China, mit dem Mount Everest.
BTN|Bhutan|Thimphu|Klein, rechts von Nepal im Himalaja.
BGD|Bangladesch|Dhaka|Fast ganz von Indien umschlossen, rechts am Golf von Bengalen.
LKA|Sri Lanka|Sri Jayewardenepura Kotte, oft wird Colombo genannt|Der Tropfen, der unten von Indien fällt.
MDV|Malediven|Malé|Die Inselkette links unter Indien.`],
['Ostasien',`
CHN|China|Peking|Der Riese in Ostasien, mit 14 Nachbarländern.|Volksrepublik China
MNG|Mongolei|Ulaanbaatar|Liegt zwischen Russland und China. Andere Nachbarn hat sie nicht.
PRK|Nordkorea|Pjöngjang|Der obere Teil der Halbinsel, an China.
KOR|Südkorea|Seoul|Der untere Teil der Halbinsel, gegenüber von Japan.
JPN|Japan|Tokio|Der Inselbogen rechts vor Korea.
TWN|Taiwan|Taipeh|Die Insel zwischen Japan und den Philippinen.`],
['Südostasien, Festland',`
MMR|Myanmar|Naypyidaw|Links, neben Indien und Bangladesch, mit einem langen Schwanz nach unten.|Birma,Burma
THA|Thailand|Bangkok|In der Mitte. Sieht aus wie ein Elefantenkopf mit langem Rüssel.
LAO|Laos|Vientiane|Zwischen Thailand und Vietnam, als einziges hier ohne Meer.
KHM|Kambodscha|Phnom Penh|Die rundliche Mitte unter Laos, zwischen Thailand und Vietnam.
VNM|Vietnam|Hanoi|Das lange S ganz rechts an der Küste.`],
['Südostasien, Inseln',`
MYS|Malaysia|Kuala Lumpur|Zwei Teile: einer unter Thailand, einer oben auf der Insel Borneo.
SGP|Singapur|Singapur|Der Punkt an der Spitze der Halbinsel, unter Malaysia.
IDN|Indonesien|Jakarta|Die lange Kette aus tausenden Inseln am Äquator.
BRN|Brunei|Bandar Seri Begawan|Winzig auf Borneo, von Malaysia umschlossen.|Brunei Darussalam
PHL|Philippinen|Manila|Die Inselgruppe über Borneo, rechts gegenüber von Vietnam.
TLS|Timor-Leste|Dili|Die rechte Hälfte der Insel Timor, über Australien.|Osttimor`],
]},
{id:'afrika',name:'Afrika',schritte:[
['Der Norden',`
MAR|Marokko|Rabat|Links oben, gegenüber von Spanien.
g-sahara|Westsahara||An der Atlantikküste, direkt unter Marokko.|West-Sahara
DZA|Algerien|Algier|Das größte Land Afrikas, rechts von Marokko.
TUN|Tunesien|Tunis|Der kleine Keil oben zwischen Algerien und Libyen.
LBY|Libyen|Tripolis|Groß, zwischen Algerien und Ägypten.
EGY|Ägypten|Kairo|Rechts oben, fast ein Quadrat, mit dem Nil.
SDN|Sudan|Khartum|Direkt unter Ägypten, am Roten Meer.`],
['Westafrika, an der Küste',`
CPV|Cabo Verde|Praia|Die Inselgruppe im Atlantik, links vor dem Senegal.|Kap Verde,Kapverden
MRT|Mauretanien|Nouakchott|Groß und voller Wüste, links über dem Senegal.
SEN|Senegal|Dakar|Der westlichste Punkt des Festlands. Das Land sieht aus wie ein Kopf mit offenem Mund.
GMB|Gambia|Banjul|Der schmale Streifen im Mund des Senegal, entlang eines Flusses.
GNB|Guinea-Bissau|Bissau|Klein, unter dem Senegal. Das kleine Guinea liegt über dem großen.
GIN|Guinea|Conakry|Biegt sich wie ein Halbmond um Sierra Leone.
SLE|Sierra Leone|Freetown|Rundlich, zwischen Guinea und Liberia.
LBR|Liberia|Monrovia|Unter Sierra Leone, an der Ecke, wo die Küste nach rechts abbiegt.`],
['Westafrika, bis zum Niger',`
CIV|Elfenbeinküste|Yamoussoukro|Von links nach rechts an der Küste: Elfenbeinküste, Ghana, Togo, Benin, Nigeria.|Côte d’Ivoire,Cote d'Ivoire
GHA|Ghana|Accra|Rechts von der Elfenbeinküste.
TGO|Togo|Lomé|Der schmalste Streifen, zwischen Ghana und Benin.
BEN|Benin|Porto-Novo|Der etwas breitere Streifen zwischen Togo und Nigeria.
NGA|Nigeria|Abuja|Groß, in der Ecke am Golf von Guinea. Es hat die meisten Einwohner Afrikas.
NER|Niger|Niamey|Über Nigeria, in der Wüste. Kürzerer Name, kein Meer.
BFA|Burkina Faso|Ouagadougou|Über Ghana und der Elfenbeinküste, ohne Meer.
MLI|Mali|Bamako|Links von Niger. Sieht aus wie ein schiefer Schmetterling.`],
['Zentralafrika',`
TCD|Tschad|N’Djamena|Rechts von Niger, unter Libyen.
CMR|Kamerun|Yaoundé|Rechts neben Nigeria, an der Küste.
CAF|Zentralafrikanische Republik|Bangui|Der Name sagt es: mitten in Afrika, unter dem Tschad.|Zentralafrika
GNQ|Äquatorialguinea|Ciudad de la Paz|Das kleine Rechteck unter Kamerun, dazu eine Insel.
GAB|Gabun|Libreville|An der Küste unter Kamerun und Äquatorialguinea, direkt am Äquator.
COG|Republik Kongo|Brazzaville|Der kleinere Kongo, links vom großen, neben Gabun.|Kongo,Kongo-Brazzaville,Kongo Republik
COD|Demokratische Republik Kongo|Kinshasa|Der große Kongo in der Mitte, das zweitgrößte Land Afrikas.|DR Kongo,Kongo-Kinshasa,DRK,Demokratische Rep Kongo
STP|São Tomé und Príncipe|São Tomé|Zwei kleine Inseln vor Gabun.|Sao Tome`],
['Das Horn von Afrika',`
SSD|Südsudan|Juba|Direkt unter dem Sudan. Er ist seit 2011 ein eigenes Land.
ETH|Äthiopien|Addis Abeba|Groß, im Inneren des Horns, ohne Meer.
ERI|Eritrea|Asmara|Der schmale Streifen am Roten Meer, über Äthiopien.
DJI|Dschibuti|Dschibuti|Winzig, dort, wo das Rote Meer beginnt, gegenüber vom Jemen.
SOM|Somalia|Mogadischu|Die Spitze des Horns. Das Land sieht aus wie eine 7.`],
['Rund um den Victoriasee',`
KEN|Kenia|Nairobi|Unter Äthiopien, am Indischen Ozean.
UGA|Uganda|Kampala|Links neben Kenia, am Victoriasee.
RWA|Ruanda|Kigali|Zwei kleine Länder übereinander, im Alphabet verkehrt herum: oben Ruanda, unten Burundi.
BDI|Burundi|Gitega|Klein, unter Ruanda.
TZA|Tansania|Dodoma|Unter Kenia, mit dem Kilimandscharo und der Insel Sansibar.`],
['Von Angola bis Mosambik',`
AGO|Angola|Luanda|Das große Land links an der Küste, unter dem Kongo.
ZMB|Sambia|Lusaka|Mitten im Süden, rechts von Angola. Sambia liegt über Simbabwe: a kommt vor i.
ZWE|Simbabwe|Harare|Unter Sambia, rundlich wie eine Teekanne.
MWI|Malawi|Lilongwe|Schmal und lang, an einem ebenso langen See.
MOZ|Mosambik|Maputo|Die lange Küste rechts, gegenüber von Madagaskar. Sieht aus wie ein Y.`],
['Der Süden',`
NAM|Namibia|Windhuk|Links an der Küste, mit einem schmalen Finger nach rechts.
BWA|Botsuana|Gaborone|Zwischen Namibia und Simbabwe, ohne Meer.|Botswana
ZAF|Südafrika|Pretoria|Die Spitze des Kontinents.
LSO|Lesotho|Maseru|Das Loch in Südafrika, komplett umschlossen.
SWZ|Eswatini|Mbabane|Klein, zwischen Südafrika und Mosambik. Früher hieß es Swasiland.|Swasiland`],
['Die Inseln im Indischen Ozean',`
MDG|Madagaskar|Antananarivo|Die riesige Insel vor Mosambik.
COM|Komoren|Moroni|Klein, zwischen Mosambik und der Spitze Madagaskars.
MUS|Mauritius|Port Louis|Die kleine Insel rechts von Madagaskar.
SYC|Seychellen|Victoria|Weit oben im Ozean, über Madagaskar.`],
]},
{id:'ozeanien',name:'Ozeanien',schritte:[
['Australien und die großen Inseln',`
AUS|Australien|Canberra|Ein Land, das fast den ganzen Kontinent füllt.
NZL|Neuseeland|Wellington|Zwei große Inseln rechts unter Australien.
PNG|Papua-Neuguinea|Port Moresby|Die rechte Hälfte der Insel über Australien.|Papua Neuguinea
SLB|Salomonen|Honiara|Die Inselkette rechts neben Papua-Neuguinea.|Salomoninseln
VUT|Vanuatu|Port Vila|Unter den Salomonen, geformt wie ein Y.
FJI|Fidschi|Suva|Rechts von Vanuatu.|Fidji,Fiji,Fidschi-Inseln`],
['Die kleinen Inseln im Pazifik',`
PLW|Palau|Ngerulmud|Ganz links, rechts neben den Philippinen.
FSM|Mikronesien|Palikir|Über Papua-Neuguinea, rechts von Palau.|Föderierte Staaten von Mikronesien
MHL|Marshallinseln|Majuro|Rechts von Mikronesien, die obersten in der Gruppe.|Marshall-Inseln
NRU|Nauru|Yaren|Ein einzelner Punkt unter den Marshallinseln. Es ist der kleinste Inselstaat der Welt.|Naoero
KIR|Kiribati|Tarawa|Rechts neben Nauru, direkt am Äquator.
TUV|Tuvalu|Funafuti|Zwischen Kiribati und Fidschi.
WSM|Samoa|Apia|Rechts oben neben Fidschi.
TON|Tonga|Nukuʻalofa|Unter Samoa, rechts unter Fidschi.`],
]},
];

// Alles einzeln, in der Reihenfolge von oben. Der Lernstand wird nach dieser Reihenfolge gespeichert:
// Ein neues Land gehört deshalb hier zusätzlich ans Ende, nicht dazwischen.
const DINGE={},SCHRITTE=[];
for(const r of REGIONEN){
  r.dinge=[];
  r.schritte=r.schritte.map(([name,text],i)=>{
    const dinge=text.trim().split('\n').map(z=>{
      const [id,name,stadt,hilfe,auch]=z.split('|');
      DINGE[id]={id,name,stadt,hilfe,auch:auch?auch.split(','):[],region:r};
      return DINGE[id];
    });
    const s={id:r.id+'-'+(i+1),name,dinge,region:r};
    dinge.forEach(d=>{d.schritt=s});r.dinge.push(...dinge);SCHRITTE.push(s);
    return s;
  });
}
// Kontinente beginnen mit c-, Ozeane mit o-, Gebiete, die gefragt werden, aber nicht als Land zählen, mit g-
const istLand=d=>d.id.length===3,istGebiet=d=>d.id.startsWith('g-');
const order=Object.keys(DINGE).filter(id=>!id.startsWith('g-')),LAENDER=Object.values(DINGE).filter(istLand);
// Später dazugekommen. PSE wird nicht mehr gefragt, sein Platz bleibt leer, sonst verrutscht jeder gespeicherte Lernstand
order.splice(order.indexOf('ISR')+1,0,'PSE');
order.push('g-gaza','g-west','g-sahara');
