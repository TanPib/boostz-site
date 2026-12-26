// Écrit sources.json, la seule source des données de la page « Sources ».
// Depuis la racine du dépôt : node sources/_gen.mjs sources/sources.json
//
// Ajouter un jeu à saisir : une ligne passée à « neuf ».
// Ajouter un jeu à catalogue complet : un bloc dans « jeux » (couleur, emblème dans
// assets/vitrine, puis cartes et scellés en fr, en, ja, ou absent()), et ses
// nouvelles sources dans « sources », déjà nommées dans les mentions légales.
// Un pourcentage ne s'écrit que s'il a été mesuré, avec sa date de relevé.
// « part » ne compte QUE la langue de la colonne. Ce qui vient de l'anglais va dans
// partRepere, une cote commune à toutes les langues dans partCommun : jamais dans part.
// La page montre le total et écrit chaque part sous la barre : leur somme doit faire le
// total mesuré, l'arrondi perdu va à l'anglais.
// Prix français : un prix d'eBay France compte comme du français (TanPib, 26/12/2026). La
// part est celle des produits qui en ont un, au moins 3 annonces en français, mesurée sur
// 150 cartes ou 50 scellés tirés au hasard par jeu. L'appli le montre toujours, comme cote
// ou à côté de la cote européenne quand il en est trop loin.
// Changer ensuite ?v= dans index.html et page.js (cache de 10 minutes).
//
// Le tiret bas du nom empêche GitHub Pages de publier ce fichier.
import { writeFileSync } from 'node:fs';
const P='2026-12-25', N='2026-12-26', F='2026-12-20', J='2026-12-21';
const src=(id,etat,apport,rang)=>({id,etat,...(rang?{rang}:{}),apport});
const L=(etat,nombre,sources,texte,releve=P)=>({etat,...(nombre?{nombre}:{}),...(texte?{texte}:{}),releve,sources});
const M=(etat,part,sources,texte,releve=P,partRepere)=>({etat,...(part!=null?{part}:{}),...(partRepere!=null?{partRepere}:{}),...(texte?{texte}:{}),releve,sources});
const absent=(texte,mot)=>({etat:'absent',...(mot?{mot}:{}),texte});
const nom={fr:'français',en:'anglais',ja:'japonais'};
const annonces=(l,ct=true)=>[src('ebay','partiel',`Annonces en ${nom[l]}, quand il y en a assez`,1),...(ct?[src('cardtrader','partiel',`Annonces en ${nom[l]}, quand il y en a assez`,1)]:[])];
// scellés : même mécanique pour les huit jeux
const sEn=(n,part,date=N,etatL='couvert',txt,img=100)=>({
  liste:L(etatL,n,[src('tcgplayer','couvert','Boosters, displays, decks et coffrets')],txt,date),
  images:M('couvert',img,[src('tcgplayer','couvert','Photo du produit')],null,date),
  prix:M(part>=90?'couvert':'partiel',part,[src('tcgplayer',part>=90?'couvert':'partiel','Prix du marché américain, converti en euros',1)],null,date)
});
const sFr=(n,vrai,ref,tot,etatL='partiel',img=100)=>({
  liste:L(etatL,n,[src('tcgplayer',etatL,'Éditions françaises reconnues à partir du produit anglais')],etatL==='partiel'?"Les éditions françaises que nous savons reconnaître.":null,N),
  images:M('repere',0,[src('tcgplayer','repere','Photo du produit anglais')],"La photo est celle du produit anglais.",N,img),
  prix:M('repere',vrai,[src('ebay','partiel','Annonces françaises, quand il y en a assez',1),src('tcgplayer','repere',"Prix du produit anglais, étiqueté « Réf. anglaise »",2)],
    `Le prix français d'abord, quand il y a assez d'annonces. Sinon le prix anglais, étiqueté « Réf. anglaise ».`,N,tot?tot-vrai:ref)
});
const jeux=[
{id:'pokemon',nom:'Pokémon',couleur:'#F5C93B',embleme:'/assets/vitrine/emb-pokemon.svg',
 cartes:{
  fr:{liste:L('couvert',20233,[src('tcgdex','couvert','Extensions, noms et numéros français')],null,F),
   images:M('partiel',85,[src('tcgdex','partiel','Image de la carte française',1),src('pokemontcg','partiel',"Image de secours, quand la première manque",2)],"Tu peux choisir de voir l'image d'une autre langue quand la française manque : la part monte alors à 97 %.",F),
   prix:{...M('couvert',81,[...annonces('fr'),src('cardmarket','commun','Cote européenne, toutes langues confondues',2),src('tcgplayer','repere','Prix de la carte anglaise, converti en euros',3)],"Si tu as la carte en français, on cherche d'abord un prix français. S'il est trop loin de la cote européenne, on garde la cote européenne et on te montre le prix français à côté.",N),partCommun:16}},
  en:{liste:L('couvert',21439,[src('tcgdex','couvert','Extensions, noms et numéros anglais')],null,F),
   images:M('couvert',92,[src('tcgdex','couvert','Image de la carte anglaise',1),src('pokemontcg','partiel','Image de secours, quand la première manque',2)],null,F),
   prix:M('couvert',null,[src('tcgplayer','couvert','Cote américaine, convertie en euros',1),src('cardmarket','couvert','Cote européenne, toutes langues confondues',2),src('ebay','partiel','Annonces, quand aucune cote n\'existe',3)],null,F)},
  ja:{liste:L('couvert',27520,[src('tcgdex','partiel','Extensions et noms japonais'),src('tcgplayer','partiel','Les cartes que la première source n\'a pas')],null,J),
   images:M('couvert',96,[src('tcgplayer','couvert','Image de la carte japonaise'),src('tcgdex','partiel','Image de la carte japonaise')],null,J),
   prix:M('partiel',null,[src('cardmarket','partiel','Cote européenne de la carte japonaise',1),src('tcgplayer','partiel','Cote américaine de la carte japonaise',2),src('cardtrader','partiel','Annonces en japonais',3),src('ebay','partiel','Annonces en japonais',3)],"Certaines cartes japonaises anciennes n'ont pas de prix.",J)}},
 scelles:{fr:sFr(2243,14,51),en:sEn(3010,64),
  ja:{liste:L('partiel',340,[src('tcgplayer','partiel','Produits japonais')]),images:M('couvert',100,[src('tcgplayer','couvert','Photo du produit japonais')]),prix:M('partiel',61,[src('tcgplayer','partiel','Prix du marché américain, converti en euros',1)])}},
 manque:{cartes:["15 % des cartes françaises n'ont pas encore leur image.","Les cartes du jeu mobile Pokémon Pocket ne sont pas suivies."],scelles:["Les prix sont surtout ceux du produit anglais.","Des coffrets sortis seulement en France peuvent manquer."]}},
{id:'yugioh',nom:'Yu-Gi-Oh!',couleur:'#B189E8',embleme:'/assets/vitrine/emb-yugioh.svg',
 cartes:{
  fr:{liste:L('couvert',14377,[src('ygoprodeck','couvert','Cartes et noms français',1),src('yugipedia','partiel','Noms français qui manquent ailleurs',2)],"Les cartes dont le nom français est connu. Les autres sont affichées sous leur nom anglais.",N),
   images:M('repere',0,[src('ygoprodeck','repere','Image de la carte anglaise')],"L'image est celle de la carte anglaise.",N,100),
   prix:M('couvert',51,[...annonces('fr'),src('tcgplayer','repere',"Prix anglais de l'impression précise",2),src('cardmarket','repere','Cote de la version anglaise',3)],"Si tu as la carte en français, on cherche d'abord un prix français. Sinon, c'est la « Cote de la version anglaise ». Si tu choisis l'édition exacte, le prix est celui de cette édition en anglais.",N,47)},
  en:{liste:L('couvert',14928,[src('ygoprodeck','couvert','Cartes, extensions et raretés')]),
   images:M('couvert',100,[src('ygoprodeck','couvert','Image de la carte')]),
   prix:{...M('commun',null,[...annonces('en'),src('tcgplayer','partiel',"Prix de l'impression précise",2),src('cardmarket','commun','Cote européenne, toutes langues confondues',3)],"La plupart des cartes montrent la cote européenne, la même pour toutes les langues.",N),partCommun:95}},
  ja:absent("Aucune source japonaise pour l'instant.")},
 scelles:{fr:sFr(1052,14,43),en:sEn(1231,57),ja:absent("Aucune source japonaise pour l'instant.")},
 manque:{cartes:["Pas de cartes japonaises.","Pas d'image de la carte française.","Une carte française sur deux n'a encore qu'un prix anglais."],scelles:["Pas de scellés japonais.","Les prix sont surtout ceux du produit anglais."]}},
{id:'onepiece',nom:'One Piece',couleur:'#F2706C',embleme:'/assets/vitrine/emb-onepiece.svg',
 cartes:{fr:absent("Aucune source française pour l'instant."),
  en:{liste:L('couvert',5614,[src('optcg','couvert','Cartes, versions illustrées, decks et promos'),src('tcgplayer','partiel','Les cartes DON!! et des promos qui manquent ailleurs')],"Extensions principales, decks et promos. Les cartes DON!! s'y ajoutent.",N),
   images:M('couvert',97,[src('optcg','couvert','Image de la carte'),src('tcgplayer','partiel','Image des cartes DON!! et de ces promos')],null,N),
   prix:M('couvert',97,[...annonces('en'),src('tcgplayer','couvert','Cote américaine, convertie en euros',2)],"Dans les extensions principales, toutes les cartes ont un prix. Il en manque sur quelques decks et promos.",N)},
  ja:absent("Aucune source japonaise pour l'instant.")},
 scelles:{fr:sFr(153,21,64,86),en:sEn(468,80),ja:absent("Aucune source japonaise pour l'instant.")},
 manque:{cartes:["Pas de cartes françaises ni japonaises."],scelles:["Pas de scellés japonais.","Toutes les éditions françaises ne sont pas reconnues."]}},
{id:'lorcana',nom:'Disney Lorcana',couleur:'#35C6BC',embleme:'/assets/vitrine/emb-lorcana.svg',
 cartes:{
  fr:{liste:L('couvert',3463,[src('lorcanajson','couvert','Chapitres, noms et numéros français')]),
   images:M('couvert',100,[src('lorcanajson','couvert','Image de la carte française')]),
   prix:M('repere',10,[...annonces('fr'),src('tcgplayer','repere','Prix de la carte anglaise, converti en euros',2)],"Si tu as la carte en français, on cherche d'abord un prix français. Sinon, c'est celui de la carte anglaise, et l'appli l'écrit.",N,89)},
  en:{liste:L('couvert',3556,[src('lorcanajson','couvert','Chapitres, noms et numéros anglais')],null,F),
   images:M('couvert',100,[src('lorcanajson','couvert','Image de la carte anglaise')],null,F),
   prix:M('couvert',99,[...annonces('en'),src('tcgplayer','couvert','Cote américaine, convertie en euros',2)],null,F)},
  ja:absent("Le jeu existe au Japon, mais nous n'avons pas de source.")},
 scelles:{fr:sFr(181,10,86,97,'couvert'),en:sEn(192,95),ja:absent("Aucune source japonaise pour l'instant.")},
 manque:{cartes:["Pas de cartes japonaises.","Les prix sont surtout ceux de la carte anglaise."],scelles:["Pas de scellés japonais.","Les prix sont surtout ceux du produit anglais."]}},
{id:'magic',nom:'Magic',couleur:'#C0A183',embleme:'/assets/vitrine/emb-magic.svg',
 cartes:{
  fr:{liste:L('couvert',60402,[src('scryfall','couvert','Extensions, noms et numéros français')],"Les extensions jamais sorties en français restent vides dans cette langue.",F),
   images:M('partiel',null,[src('scryfall','partiel','Image de la carte française')],"Pour les cartes d'avant 2005, l'image est souvent celle de la carte anglaise.",F),
   prix:M('commun',null,[...annonces('fr'),src('cardmarket','commun','Cote européenne, toutes langues confondues',2),src('tcgplayer','repere','Cote américaine, convertie en euros',3)],"Si tu as la carte en français, on cherche d'abord un prix français. Sinon, c'est la cote européenne, commune à toutes les langues. Quelques éditions anciennes affichent la « Cote de la version anglaise ».",N)},
  en:{liste:L('couvert',97477,[src('scryfall','couvert','Extensions, noms et numéros anglais')],null,F),
   images:M('couvert',null,[src('scryfall','couvert','Image de la carte anglaise')],null,F),
   prix:M('couvert',null,[src('tcgplayer','couvert','Cote américaine, convertie en euros',1),src('cardmarket','couvert','Cote européenne, toutes langues confondues',2)],null,F)},
  ja:{liste:L('couvert',63783,[src('scryfall','couvert','Extensions, noms et numéros japonais')],null,F),
   images:M('partiel',null,[src('scryfall','partiel','Image de la carte japonaise')],"Les cartes les plus anciennes peuvent ne pas avoir d'image.",F),
   prix:M('commun',null,[...annonces('ja'),src('cardmarket','commun','Cote européenne, toutes langues confondues',2),src('tcgplayer','repere','Cote américaine, convertie en euros',3)],"Si tu as la carte en japonais, on cherche d'abord un prix japonais. Sinon, c'est la cote européenne, commune à toutes les langues.",N)}},
 scelles:{fr:sFr(2098,0,69,70),en:sEn(3856,73),ja:absent("Aucune source japonaise pour l'instant.")},
 manque:{cartes:["Les images françaises d'avant 2005 sont souvent en anglais."],scelles:["Pas de scellés japonais.","Les prix sont surtout ceux du produit anglais."]}},
{id:'starwarsunlimited',nom:'Star Wars: Unlimited',couleur:'#A9B2C4',embleme:'/assets/vitrine/emb-starwarsunlimited.svg',note:"Liste des cartes arrêtée en décembre 2026",
 cartes:{
  fr:{liste:L('partiel',10795,[src('ffg','partiel','Extensions, noms et numéros français, jusqu\'en décembre 2026')],"La liste est arrêtée en décembre 2026. Les cartes sorties depuis n'y sont pas."),
   images:M('partiel',89,[src('ffg','partiel','Image de la carte française, sinon anglaise')],"Quand l'image française manque, on montre celle de la carte anglaise.",N,11),
   prix:M('repere',0,[...annonces('fr',false),src('tcgplayer','repere','Prix de la carte anglaise, converti en euros',2),src('cardtrader','repere','Les cartes que TCGplayer ne cote pas',3)],"Si tu as la carte en français, on cherche d'abord un prix français. Sinon, c'est celui de la carte anglaise, et l'appli l'écrit.",N,95)},
  en:absent("La liste s'est arrêtée en décembre 2026, sans l'anglais."),
  ja:absent("Le jeu n'a jamais été imprimé en japonais.","N'existe pas")},
 scelles:{fr:sFr(81,3,92,96),en:sEn(121,87),ja:absent("Le jeu n'a jamais été imprimé en japonais.","N'existe pas")},
 manque:{cartes:["Les cartes sorties après décembre 2026.","Pas de cartes anglaises.","Les prix sont surtout ceux de la carte anglaise."],scelles:["Toutes les éditions françaises ne sont pas reconnues."]}},
{id:'dragonball',nom:'Dragon Ball',couleur:'#F58A4E',embleme:'/assets/vitrine/emb-dragonball.svg',note:"Le jeu Masters. Fusion World est un jeu à part",
 cartes:{
  fr:{liste:L('couvert',7433,[src('bandai','couvert','Cartes de Masters, avec leur nom français'),src('tcgplayer','partiel','Deux extensions que Bandai ne liste pas')]),
   images:M('couvert',100,[src('bandai','couvert','Image de la carte française')]),
   prix:M('repere',0,[...annonces('fr',false),src('tcgplayer','repere','Prix de la carte anglaise, converti en euros',2),src('cardtrader','repere','Les cartes que TCGplayer ne cote pas',3)],"Si tu as la carte en français, on cherche d'abord un prix français. Sinon, c'est celui de la carte anglaise, et l'appli l'écrit.",N,91)},
  en:absent("Aucune source anglaise pour l'instant."),
  ja:absent("Le jeu n'a jamais été imprimé en japonais.","N'existe pas")},
 scelles:{fr:sFr(211,0,59),en:sEn(390,49),ja:absent("Le jeu n'a jamais été imprimé en japonais.","N'existe pas")},
 manque:{cartes:["Pas de cartes anglaises.","Les prix sont surtout ceux de la carte anglaise."],scelles:["Les prix sont surtout ceux du produit anglais.","Un scellé anglais sur deux n'a pas de prix."]}},
{id:'wow',nom:'World of Warcraft TCG',couleur:'#58A6DD',embleme:'/assets/vitrine/emb-wow.svg',
 cartes:{fr:absent("Aucune source française pour l'instant."),
  en:{liste:L('partiel',5613,[src('wowwiki','couvert','Extensions, noms et numéros anglais'),src('tcgplayer','partiel','Les cartes absentes du wiki')],"Quelques extensions sont incomplètes.",N),
   images:M('couvert',99,[src('wowwiki','couvert','Image de la carte'),src('tcgplayer','partiel','Les images que le wiki n\'a pas')]),
   prix:M('partiel',49,[...annonces('en',false),src('tcgplayer','partiel','Cote américaine, convertie en euros',2)],"Le jeu n'est plus édité : beaucoup de cartes ne se vendent presque plus.",N)},
  ja:absent("Aucune source japonaise pour l'instant.")},
 scelles:{fr:sFr(42,7,19,null,'partiel',90),en:sEn(63,20,N,'couvert',null,93),ja:absent("Aucune source japonaise pour l'instant.")},
 manque:{cartes:["Pas de cartes françaises ni japonaises.","Une carte sur deux n'a pas de prix."],scelles:["Pas de scellés japonais.","Peu de prix : le jeu n'est plus édité."]}}
];
/* ---------- les jeux ajoutés le 25/12/2026 ----------
   mode « auto » : BoostZ a la liste. mode « saisie » : le membre écrit sa carte.
   Aucune image officielle : la photo du membre, sinon l'emblème BoostZ.
   prix : versions de cartes et produits scellés anglais qui ont un prix de vente
   chez TCGplayer. « large » : 90 % ou plus des versions relevées en ont un.
   ebay : les langues dont les scellés sont lus sur eBay France. */
const PHOTO=()=>M('saisie',null,[src('membre','saisie',"Ta photo, si tu en prends une")],"Aucune image officielle : ta photo, sinon l'emblème du jeu.");
const neuf=({id,nom,couleur,langues,auto,cartes:n,scelles:z,large,ebay=[],parNom,note})=>{
  const cote=n!=null,cartes={},scelles={},pas=()=>absent(`Le jeu n'est pas imprimé dans cette langue.`,"N'existe pas");
  for(const l of ['fr','en','ja']){
    if(!langues.includes(l)){cartes[l]=pas();scelles[l]=pas();continue}
    cartes[l]={liste:auto?l==='en'?L('couvert',auto,[src('tcgplayer','couvert','Noms, numéros et extensions')]):L('repere',null,[src('tcgplayer','repere','La liste des cartes anglaises')],"Pas de liste dans cette langue : on montre celle des cartes anglaises.")
        :L('saisie',null,[src('membre','saisie','Ta carte, écrite par toi')],"Tu écris ta carte. L'appli propose les extensions pendant que tu tapes."),
      images:PHOTO(),
      prix:!cote?M('saisie',null,[src('membre','saisie',"Ton prix, écrit par toi")],"Tu écris ce que ta carte vaut.")
        :l==='en'?M(large?'couvert':'partiel',null,[src('tcgplayer',large?'couvert':'partiel','Cote américaine, convertie en euros')],`${auto?'':parNom?'Trouvé avec le nom exact de la carte. ':'Trouvé avec le numéro imprimé sur la carte. '}${n.toLocaleString('fr-FR').replace(/\u202f/g,' ')} versions de cartes ont un prix.`)
        :M('repere',null,[src('tcgplayer','repere','Prix de la carte anglaise, converti en euros')],"Le prix est celui de la carte anglaise, et l'appli l'écrit.")};
    const liste=l==='en'&&cote;
    scelles[l]={liste:liste?L('couvert',null,[src('tcgplayer','couvert','Boosters, displays, decks et coffrets')],'Tu cherches ton produit par son nom.')
        :L('saisie',null,[src('membre','saisie','Ton produit, écrit par toi')],"Tu choisis l'extension et le type de produit."),
      images:PHOTO(),
      prix:liste?M('partiel',null,[src('tcgplayer','partiel','Prix du marché américain, converti en euros')],`${z} produits ont un prix.`)
        :ebay.includes(l)?M('partiel',null,[src('ebay','partiel',`Le prix du milieu, dès trois annonces en ${nom_[l]}`,1),src('membre','saisie','Sinon ton prix, écrit par toi',2)],"Un prix demandé sur eBay France, quand il y a assez d'annonces.")
        :M('saisie',null,[src('membre','saisie','Ton prix, écrit par toi')],"Tu écris ce que ton produit vaut.")};
  }
  return {id,nom,couleur,embleme:`/assets/vitrine/emb-${id}.svg`,mode:auto?'auto':'saisie',...(note?{note}:{}),cartes,scelles,
    manque:{cartes:[...(auto?[]:["Pas de liste de cartes à parcourir.","Pas d'échange, d'alerte ni de wishlist."]),...(cote?[]:["Pas de prix automatique pour les cartes."]),"Pas d'image officielle."],
      scelles:["Pas de photo des produits.",...(langues.some((l)=>l!=='en'||!cote)?["Certaines langues sont à écrire à la main."]:[])]}};
};
const nom_=nom;
jeux.push(...[
 {id:'grandarchive',nom:'Grand Archive TCG',couleur:'#6FCBA6',langues:['en','ja'],auto:6066,cartes:5635,scelles:101,large:true,note:'Toutes ses cartes, sans image'},
 {id:'riftbound',nom:'Riftbound',couleur:'#BFA2EC',langues:['fr','en'],ebay:['fr']},
 {id:'digimon',nom:'Digimon Card Game',couleur:'#7DB9EE',langues:['en','ja'],cartes:9449,scelles:229,large:true},
 {id:'fusionworld',nom:'Dragon Ball Fusion World',couleur:'#F0935C',langues:['en','ja'],cartes:4355,scelles:139,large:true,ebay:['ja']},
 {id:'gundam',nom:'Gundam Card Game',couleur:'#A9BAD2',langues:['en','ja'],cartes:2182,scelles:99,large:true,ebay:['ja']},
 {id:'finalfantasy',nom:'Final Fantasy TCG',couleur:'#A3AFE8',langues:['fr','en','ja'],cartes:5646,scelles:126,large:true,ebay:['fr','ja']},
 {id:'fleshandblood',nom:'Flesh and Blood',couleur:'#E88A98',langues:['fr','en','ja'],cartes:8953,scelles:202},
 {id:'altered',nom:'Altered',couleur:'#D9A56B',langues:['fr','en'],ebay:['fr']},
 {id:'narutomythos',nom:'Naruto Mythos',couleur:'#F2A15A',langues:['fr','en'],ebay:['fr']},
 {id:'cyberpunk',nom:'Cyberpunk TCG',couleur:'#E3CB4E',langues:['fr','en'],cartes:510,scelles:17},
 {id:'palworld',nom:'Palworld Card Game',couleur:'#72CBD6',langues:['en','ja'],cartes:576,scelles:21,ebay:['ja']},
 {id:'unionarena',nom:'Union Arena',couleur:'#E791B8',langues:['en','ja'],cartes:7333,scelles:218,large:true,ebay:['ja']},
 {id:'weissschwarz',nom:'Weiss Schwarz',couleur:'#B9B9C8',langues:['en','ja'],cartes:21512,scelles:380,ebay:['ja']},
 {id:'vanguard',nom:'Cardfight!! Vanguard',couleur:'#8FAEF0',langues:['en','ja'],cartes:22369,scelles:189},
 {id:'hololive',nom:'hololive OCG',couleur:'#6BC9E0',langues:['en','ja'],cartes:2207,scelles:42,large:true},
 {id:'sorcery',nom:'Sorcery: Contested Realm',court:'Sorcery',couleur:'#C2C07C',langues:['en'],cartes:3057,scelles:18,parNom:true}
].map(neuf));
for(const j of jeux)j.mode??='auto';
const sources=[
{id:'tcgdex',nom:'TCGdex',famille:'catalogue',role:'Les cartes Pokémon et leurs images, dans les trois langues.',mention:'Données de TCGdex sous licence MIT. Illustrations © The Pokémon Company',lien:'https://tcgdex.dev'},
{id:'pokemontcg',nom:'Pokémon TCG',famille:'catalogue',role:"Des images Pokémon de secours, quand TCGdex n'en a pas.",mention:'Illustrations © The Pokémon Company',lien:'https://pokemontcg.io'},
{id:'ygoprodeck',nom:'YGOPRODeck',famille:'catalogue',role:'Les cartes Yu-Gi-Oh! et leurs images.',mention:'Données de YGOPRODeck. Yu-Gi-Oh! © Konami Digital Entertainment',lien:'https://ygoprodeck.com'},
{id:'yugipedia',nom:'Yugipedia',famille:'catalogue',role:"Les noms français Yu-Gi-Oh! que YGOPRODeck n'a pas.",mention:"Textes sous licence CC BY-SA 4.0 : attribution et partage à l'identique",lien:'https://yugipedia.com'},
{id:'optcg',nom:'OPTCG',famille:'catalogue',role:'Les cartes One Piece et leurs images.',mention:"One Piece et le One Piece Card Game sont des marques d'Eiichiro Oda, Bandai, Shonen Jump et Viz Media",lien:'https://optcgapi.com'},
{id:'lorcanajson',nom:'LorcanaJSON, Ravensburger',court:'LorcanaJSON',famille:'catalogue',role:'Les cartes Disney Lorcana et leurs images, en français et en anglais.',mention:'Utilise des marques et des droits d\'auteur liés à Disney Lorcana TCG, dans le cadre de la Community Code Policy de Ravensburger',lien:'https://lorcanajson.org'},
{id:'scryfall',nom:'Scryfall',famille:'catalogue',role:'Les cartes Magic et leurs images, dans les trois langues.',mention:'Données de Scryfall. Contenu de fan non officiel, autorisé par la Fan Content Policy. Non approuvé par Wizards. Une partie des contenus utilisés appartient à Wizards of the Coast. © Wizards of the Coast LLC',lien:'https://scryfall.com'},
{id:'ffg',nom:'Fantasy Flight Games',famille:'catalogue',role:'Les cartes Star Wars: Unlimited, jusqu\'en décembre 2026.',mention:'© & ™ Lucasfilm Ltd.',lien:'https://starwarsunlimited.com'},
{id:'bandai',nom:'Bandai',famille:'catalogue',role:'Les cartes Dragon Ball (Masters), en français.',mention:'© Bird Studio/Shueisha, Toei Animation, Bandai',lien:'https://www.dbs-cardgame.com/europe-fr/'},
{id:'wowwiki',nom:'warcraft.wiki.gg',famille:'catalogue',role:'Les cartes World of Warcraft TCG et leurs images.',mention:"Textes sous licence CC BY-SA 4.0 : attribution et partage à l'identique. Illustrations des cartes © Blizzard Entertainment, hors de cette licence",lien:'https://warcraft.wiki.gg'},
{id:'ebay',nom:'eBay',famille:'prix',nature:'Prix demandés, pas des ventes',role:'Des annonces en cours, dans ta langue.',mention:null,lien:'https://www.ebay.fr'},
{id:'cardtrader',nom:'CardTrader',famille:'prix',nature:'Prix demandés, pas des ventes',role:'Des annonces par langue, et des prix pour Dragon Ball et Star Wars: Unlimited quand TCGplayer n\'en a pas.',mention:"Autorisation écrite d'usage commercial",lien:'https://www.cardtrader.com/fr'},
{id:'cardmarket',nom:'Cardmarket',famille:'prix',nature:'Cote européenne',role:'La cote européenne des cartes Pokémon, Yu-Gi-Oh! et Magic.',mention:'Prix Cardmarket, relayés par TCGdex, Scryfall et YGOPRODeck',lien:'https://www.cardmarket.com/fr'},
{id:'tcgplayer',nom:'TCGplayer (via tcgcsv)',court:'TCGplayer',famille:'prix',nature:'Cote américaine',role:"La cote américaine des cartes, et les produits scellés avec leurs photos. Il complète aussi plusieurs listes de cartes, et donne le prix des cartes que tu écris.",mention:'This product uses TCGplayer data but is not endorsed or certified by TCGplayer',lien:'https://www.tcgplayer.com'},
{id:'frankfurter',nom:'Frankfurter',famille:'conversion',horsSchema:true,role:'Convertit en euros les prix en dollars.',mention:'Taux de référence de la Banque centrale européenne',lien:'https://frankfurter.dev'}
];
// le membre : une source à part, jamais dans la liste des sources externes
sources.push({id:'membre',nom:'Toi',famille:'membre',horsListe:true,nature:'Écrit à la main',role:"Pour les jeux manuels, tu écris ta carte et tu la prends en photo si tu veux. Sans cote, tu écris aussi son prix."});
const data={
 majLe:N,
 // une ligne par mise à jour qui touche aux cotes, la plus récente en tête ; le nombre se
 // recompte en production (prix dont la date de relevé a moins de 7 jours) et garde ses dates
 progres:{"titre": "Des cotes plus précises, jour après jour", "texte": "Des prix sont mis à jour tous les jours, et on affine leur calcul au fil des versions.", "nombre": "+ de 70 000", "legende": "prix mis à jour du 20 au 26 décembre 2026", "etapes": [["2026-12-26", "One Piece et Star Wars", "Des prix plus justes pour One Piece, et un prix pour la plupart des promos Star Wars."], ["2026-12-22", "Pokémon", "Plus de mille cartes sans cote en ont une, dont des japonaises de 1996 à 2001."], ["2026-12-11", "Normale ou brillante", "Chaque version de ta carte peut avoir sa propre cote."], ["2026-10-13", "Cartes abîmées", "Magic et Yu-Gi-Oh! : la valeur suit l'état de ta carte."]]},
 modes:[{id:'auto',nom:'Automatique',texte:'BoostZ a déjà la liste des cartes : tu choisis la tienne.'},{id:'saisie',nom:'Manuel',texte:'BoostZ n\'a pas la liste : tu écris ta carte. On cherche son prix, sauf pour Riftbound, Altered et Naruto Mythos, où tu l\'écris aussi.'}],
 types:[{id:'cartes',nom:'Cartes',unite:'cartes'},{id:'scelles',nom:'Scellés',unite:'produits'}],
 langues:[{id:'fr',nom:'Français',drapeau:'/assets/vitrine/drapeau-fr.svg'},{id:'en',nom:'Anglais',drapeau:'/assets/vitrine/drapeau-en.svg'},{id:'ja',nom:'Japonais',drapeau:'/assets/vitrine/drapeau-ja.svg'}],
 affichages:[{id:'liste',nom:'Liste',phrase:'de la liste',role:'Les noms, numéros et extensions que tu peux chercher et ajouter.'},{id:'images',nom:'Images',phrase:'des images',role:'La photo ou l\'illustration affichée dans l\'appli.'},{id:'prix',nom:'Prix',phrase:'des prix',role:'La valeur estimée. Les sources sont consultées dans l\'ordre, et la première qui répond donne le prix.'}],
 etats:[{id:'couvert',nom:'Couvert',texte:'Presque tout y est : 90 % ou plus. Sans chiffre, la part exacte n\'est pas connue.'},{id:'partiel',nom:'Partiel',texte:'Une partie seulement.'},{id:'repere',nom:'Version anglaise',texte:'Quand ta langue manque, on montre l\'image ou le prix de la version anglaise, et c\'est écrit.'},{id:'commun',nom:'Toutes langues',texte:'La cote européenne, commune à toutes les langues de la carte.'},{id:'saisie',nom:'À saisir',texte:'C\'est toi qui l\'écris, ou qui prends la photo.'},{id:'absent',nom:'Pas encore',texte:'Rien pour l\'instant.'}],
 sources,jeux};
// l'étiquette que l'appli écrit à côté du prix, d'après la langue de la carte et celle de la cote
const C={fr:'FR',en:'EN',ja:'JA'};
for(const j of jeux.slice(0,8))for(const l of ['fr','en','ja']){
  const c=j.cartes[l];if(c.prix)for(const s of c.prix.sources){
    const autre=l==='en'?'Cote EN':`Cote EN (carte ${C[l]})`;
    if(s.id==='cardmarket')s.etiquette=j.id==='yugioh'&&l==='fr'?'Cote de la version anglaise':j.id==='pokemon'&&l==='ja'?`Cote ${C.ja}`:'Cote toutes langues';
    else if(s.rang===1&&(s.id==='ebay'||s.id==='cardtrader'))s.etiquette=`Cote ${C[l]}`;
    else if(j.id==='pokemon'&&l==='ja')s.etiquette=`Cote ${C.ja}`;
    else if(j.id==='pokemon'&&l==='en'&&s.id==='ebay')s.etiquette='Cote toutes langues';
    else if(j.id==='yugioh'||j.id==='onepiece')continue; // non vérifié : rien d'affiché
    else s.etiquette=autre;}
  const z=j.scelles[l];if(z.prix&&l==='fr')for(const s of z.prix.sources)s.etiquette=s.id==='ebay'?'Annonces eBay FR':'Réf. anglaise';
}
// contrôles
const ids=new Set(sources.map(s=>s.id)); const lus=new Set();
for(const j of jeux)for(const t of ['cartes','scelles'])for(const l of ['fr','en','ja']){const c=j[t][l];if(!c)throw j.id+t+l;for(const a of ['liste','images','prix'])if(c[a])for(const s of c[a].sources){if(!ids.has(s.id))throw s.id;lus.add(s.id)}}
for(const s of sources)if(!s.horsSchema&&!lus.has(s.id))throw 'inutile '+s.id;
const txt=JSON.stringify(data,null,1); writeFileSync(process.argv[2],txt);
for(const w of [/\bAPI\b/,/MCD/,/base de donn/i,/partenaire/i,/avocat/i,/quota/i])if(w.test(txt))console.log('MOT',w,txt.match(new RegExp('.{40}'+w.source+'.{20}','i'))?.[0]);
console.log('ok',txt.length);
